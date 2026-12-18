"""AI question generation and saved question-set history routes."""

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.question import (
    GenerateQuestionsRequest,
    GeneratedQuestionResponse,
    QuestionSetDetailResponse,
    QuestionSetSummaryResponse,
)
from app.services.question_generator import (
    QuestionGenerationError,
    generate_questions_from_text,
)

router = APIRouter(prefix="/api/questions", tags=["AI Questions"])


def _fetch_question_set_detail(
    db: sqlite3.Connection,
    set_id: int,
    user_id: int,
) -> QuestionSetDetailResponse | None:
    set_row = db.execute(
        """
        SELECT qs.*, d.original_filename AS document_filename
        FROM question_sets qs
        JOIN documents d ON d.id = qs.document_id
        WHERE qs.id = ? AND qs.user_id = ?
        """,
        (set_id, user_id),
    ).fetchone()

    if set_row is None:
        return None

    q_rows = db.execute(
        """
        SELECT *
        FROM questions
        WHERE question_set_id = ?
        ORDER BY id ASC
        """,
        (set_id,),
    ).fetchall()

    questions = [
        GeneratedQuestionResponse(
            id=q["id"],
            question_set_id=q["question_set_id"],
            question_type=q["question_type"],
            difficulty=q["difficulty"],
            prompt=q["prompt"],
            options=json.loads(q["options_json"] or "[]"),
            correct_answer=q["correct_answer"],
            explanation=q["explanation"],
            source_excerpt=q["source_excerpt"],
            created_at=q["created_at"],
        )
        for q in q_rows
    ]

    types_present: list[str] = []
    for q in questions:
        if q.question_type not in types_present:
            types_present.append(q.question_type)

    return QuestionSetDetailResponse(
        id=set_row["id"],
        document_id=set_row["document_id"],
        document_filename=set_row["document_filename"],
        title=set_row["title"],
        difficulty=set_row["difficulty"],
        question_count=len(questions),
        question_types=types_present,  # type: ignore[arg-type]
        created_at=set_row["created_at"],
        questions=questions,
    )


@router.post(
    "/generate",
    response_model=QuestionSetDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate AI questions from an uploaded PDF and save them in SQLite",
)
def generate_questions(
    payload: GenerateQuestionsRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> QuestionSetDetailResponse:
    """Run NLP + Hugging Face Transformers question generation on a user's document."""
    doc_row = db.execute(
        """
        SELECT id, original_filename, extracted_text
        FROM documents
        WHERE id = ? AND user_id = ?
        """,
        (payload.document_id, current_user["id"]),
    ).fetchone()

    if doc_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    try:
        generated_items = generate_questions_from_text(
            document_text=doc_row["extracted_text"],
            difficulty=payload.difficulty,
            question_types=list(payload.question_types),
            num_questions=payload.num_questions,
        )
    except QuestionGenerationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"AI question generation failed: {exc}",
        ) from exc

    set_title = (payload.title or "").strip() or (
        f"{doc_row['original_filename'].rsplit('.', 1)[0]} ({payload.difficulty.title()})"
    )

    cursor = db.execute(
        """
        INSERT INTO question_sets (user_id, document_id, title, difficulty)
        VALUES (?, ?, ?, ?)
        """,
        (current_user["id"], doc_row["id"], set_title, payload.difficulty),
    )
    set_id = int(cursor.lastrowid)

    for item in generated_items:
        db.execute(
            """
            INSERT INTO questions (
                question_set_id,
                question_type,
                difficulty,
                prompt,
                options_json,
                correct_answer,
                explanation,
                source_excerpt
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                set_id,
                item.question_type,
                item.difficulty,
                item.prompt,
                json.dumps(item.options),
                item.correct_answer,
                item.explanation,
                item.source_excerpt,
            ),
        )
    db.commit()

    detail = _fetch_question_set_detail(db, set_id, current_user["id"])
    assert detail is not None
    return detail


@router.get(
    "/sets",
    response_model=list[QuestionSetSummaryResponse],
    summary="List all generated question sets for the current user",
)
def list_question_sets(
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> list[QuestionSetSummaryResponse]:
    """Return question set summaries with counts and question types."""
    set_rows = db.execute(
        """
        SELECT qs.*, d.original_filename AS document_filename
        FROM question_sets qs
        JOIN documents d ON d.id = qs.document_id
        WHERE qs.user_id = ?
        ORDER BY qs.id DESC
        """,
        (current_user["id"],),
    ).fetchall()

    results: list[QuestionSetSummaryResponse] = []
    for row in set_rows:
        type_rows = db.execute(
            "SELECT question_type FROM questions WHERE question_set_id = ? ORDER BY id ASC",
            (row["id"],),
        ).fetchall()
        types_present: list[str] = []
        for t in type_rows:
            if t["question_type"] not in types_present:
                types_present.append(t["question_type"])

        results.append(
            QuestionSetSummaryResponse(
                id=row["id"],
                document_id=row["document_id"],
                document_filename=row["document_filename"],
                title=row["title"],
                difficulty=row["difficulty"],
                question_count=len(type_rows),
                question_types=types_present,  # type: ignore[arg-type]
                created_at=row["created_at"],
            )
        )
    return results


@router.get(
    "/sets/{set_id}",
    response_model=QuestionSetDetailResponse,
    summary="Get a saved question set and all its generated questions",
)
def get_question_set(
    set_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> QuestionSetDetailResponse:
    """Fetch a saved question set owned by the current user."""
    detail = _fetch_question_set_detail(db, set_id, current_user["id"])
    if detail is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question set not found.",
        )
    return detail


@router.delete(
    "/sets/{set_id}",
    summary="Delete a saved question set",
)
def delete_question_set(
    set_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> dict[str, str]:
    """Delete a saved question set owned by the current user."""
    row = db.execute(
        "SELECT id FROM question_sets WHERE id = ? AND user_id = ?",
        (set_id, current_user["id"]),
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question set not found.",
        )

    db.execute("DELETE FROM question_sets WHERE id = ? AND user_id = ?", (set_id, current_user["id"]))
    db.commit()
    return {"message": "Question set deleted successfully."}
