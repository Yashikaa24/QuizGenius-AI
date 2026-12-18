"""Timed quiz lifecycle routes: start, submit/grade, detail, and history."""

from datetime import datetime, timezone
import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.quiz import (
    GradedAnswerDetail,
    QuizAttemptDetailResponse,
    QuizAttemptSummary,
    QuizQuestionForAttempt,
    QuizStartResponse,
    StartQuizRequest,
    SubmitQuizRequest,
)
from app.services.answer_evaluator import evaluate_answer

router = APIRouter(prefix="/api/quizzes", tags=["Quizzes"])

TIMER_GRACE_SECONDS = 5


def _parse_utc_timestamp(ts_str: str) -> datetime:
    """Parse SQLite datetime('now') or ISO timestamp as timezone-aware UTC."""
    normalized = ts_str.strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _fetch_attempt_summary_row(
    db: sqlite3.Connection,
    attempt_id: int,
    user_id: int,
) -> sqlite3.Row | None:
    return db.execute(
        """
        SELECT qa.*,
               qs.difficulty,
               qs.document_id,
               d.original_filename AS document_filename
        FROM quiz_attempts qa
        JOIN question_sets qs ON qs.id = qa.question_set_id
        JOIN documents d ON d.id = qs.document_id
        WHERE qa.id = ? AND qa.user_id = ?
        """,
        (attempt_id, user_id),
    ).fetchone()


def _row_to_attempt_summary(row: sqlite3.Row) -> QuizAttemptSummary:
    return QuizAttemptSummary(
        id=row["id"],
        question_set_id=row["question_set_id"],
        document_id=row["document_id"],
        document_filename=row["document_filename"],
        title=row["title"],
        difficulty=row["difficulty"],
        time_limit_seconds=row["time_limit_seconds"],
        time_taken_seconds=row["time_taken_seconds"],
        total_questions=row["total_questions"],
        score=row["score"],
        max_score=row["max_score"],
        accuracy_pct=row["accuracy_pct"],
        status=row["status"],
        started_at=row["started_at"],
        completed_at=row["completed_at"],
    )


def _build_completed_detail(
    db: sqlite3.Connection,
    row: sqlite3.Row,
) -> QuizAttemptDetailResponse:
    answer_rows = db.execute(
        """
        SELECT ans.*,
               q.question_type,
               q.difficulty,
               q.prompt,
               q.options_json,
               q.correct_answer,
               q.explanation,
               q.source_excerpt
        FROM quiz_answers ans
        JOIN questions q ON q.id = ans.question_id
        WHERE ans.attempt_id = ?
        ORDER BY q.id ASC
        """,
        (row["id"],),
    ).fetchall()

    results = [
        GradedAnswerDetail(
            question_id=r["question_id"],
            question_type=r["question_type"],
            difficulty=r["difficulty"],
            prompt=r["prompt"],
            options=json.loads(r["options_json"] or "[]"),
            user_answer=r["user_answer"],
            correct_answer=r["correct_answer"],
            is_correct=bool(r["is_correct"]),
            points_earned=r["points_earned"],
            similarity_score=r["similarity_score"],
            feedback=r["feedback"],
            explanation=r["explanation"],
            source_excerpt=r["source_excerpt"],
        )
        for r in answer_rows
    ]

    summary = _row_to_attempt_summary(row)
    return QuizAttemptDetailResponse(**summary.model_dump(), results=results)


@router.post(
    "/start",
    response_model=QuizStartResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Start a timed or untimed quiz attempt from a saved question set",
)
def start_quiz(
    payload: StartQuizRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> QuizStartResponse:
    """Create an in-progress quiz attempt and return questions without leaking answers."""
    set_row = db.execute(
        """
        SELECT id, title, difficulty
        FROM question_sets
        WHERE id = ? AND user_id = ?
        """,
        (payload.question_set_id, current_user["id"]),
    ).fetchone()

    if set_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question set not found.",
        )

    q_rows = db.execute(
        """
        SELECT id, question_type, difficulty, prompt, options_json
        FROM questions
        WHERE question_set_id = ?
        ORDER BY id ASC
        """,
        (set_row["id"],),
    ).fetchall()

    if not q_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot start a quiz from an empty question set.",
        )

    quiz_title = (payload.title or "").strip() or set_row["title"]
    time_limit_seconds = payload.time_limit_minutes * 60
    total_questions = len(q_rows)
    started_at_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

    cursor = db.execute(
        """
        INSERT INTO quiz_attempts (
            user_id,
            question_set_id,
            title,
            time_limit_seconds,
            total_questions,
            max_score,
            status,
            started_at
        )
        VALUES (?, ?, ?, ?, ?, ?, 'in_progress', ?)
        """,
        (
            current_user["id"],
            set_row["id"],
            quiz_title,
            time_limit_seconds,
            total_questions,
            float(total_questions),
            started_at_iso,
        ),
    )
    db.commit()
    attempt_id = int(cursor.lastrowid)

    questions = [
        QuizQuestionForAttempt(
            id=q["id"],
            question_type=q["question_type"],
            difficulty=q["difficulty"],
            prompt=q["prompt"],
            options=json.loads(q["options_json"] or "[]"),
        )
        for q in q_rows
    ]

    return QuizStartResponse(
        attempt_id=attempt_id,
        question_set_id=set_row["id"],
        title=quiz_title,
        difficulty=set_row["difficulty"],
        time_limit_seconds=time_limit_seconds,
        total_questions=total_questions,
        status="in_progress",
        started_at=started_at_iso,
        questions=questions,
    )


@router.post(
    "/{attempt_id}/submit",
    response_model=QuizAttemptDetailResponse,
    summary="Submit quiz answers for automated evaluation and save results in SQLite",
)
def submit_quiz(
    attempt_id: int,
    payload: SubmitQuizRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> QuizAttemptDetailResponse:
    """Validate submission, enforce timer & single-submit rules, grade answers, and persist scores."""
    attempt = _fetch_attempt_summary_row(db, attempt_id, current_user["id"])
    if attempt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz attempt not found.",
        )

    if attempt["status"] == "completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This quiz attempt has already been submitted.",
        )

    now_utc = datetime.now(timezone.utc)
    started_utc = _parse_utc_timestamp(attempt["started_at"])
    server_elapsed = max(0, int((now_utc - started_utc).total_seconds()))
    time_limit = int(attempt["time_limit_seconds"])

    if time_limit > 0 and server_elapsed > time_limit + TIMER_GRACE_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quiz time limit has expired. Submission rejected.",
        )

    q_rows = db.execute(
        """
        SELECT id, question_type, difficulty, prompt, options_json, correct_answer, explanation, source_excerpt
        FROM questions
        WHERE question_set_id = ?
        ORDER BY id ASC
        """,
        (attempt["question_set_id"],),
    ).fetchall()

    questions_by_id = {int(q["id"]): q for q in q_rows}
    submitted_map: dict[int, str] = {}

    for item in payload.answers:
        if item.question_id not in questions_by_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Question id={item.question_id} does not belong to this quiz.",
            )
        submitted_map[item.question_id] = item.user_answer

    total_score = 0.0
    max_score = float(len(q_rows))

    for q in q_rows:
        q_id = int(q["id"])
        user_ans = submitted_map.get(q_id, "")
        eval_res = evaluate_answer(
            question_type=q["question_type"],
            user_answer=user_ans,
            correct_answer=q["correct_answer"],
        )
        total_score += eval_res.points_earned

        db.execute(
            """
            INSERT INTO quiz_answers (
                attempt_id,
                question_id,
                user_answer,
                is_correct,
                points_earned,
                similarity_score,
                feedback
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                attempt_id,
                q_id,
                user_ans.strip(),
                1 if eval_res.is_correct else 0,
                eval_res.points_earned,
                eval_res.similarity_score,
                eval_res.feedback,
            ),
        )

    rounded_score = round(total_score, 2)
    accuracy_pct = round((rounded_score / max_score) * 100.0, 1) if max_score > 0 else 0.0

    # Use server elapsed time, clamped to time_limit when timed; accept client timing only if plausible
    recorded_time = server_elapsed
    if payload.client_time_taken_seconds is not None:
        recorded_time = min(payload.client_time_taken_seconds, max(server_elapsed, 1))
    if time_limit > 0:
        recorded_time = min(recorded_time, time_limit)

    completed_at_iso = now_utc.strftime("%Y-%m-%d %H:%M:%S")
    db.execute(
        """
        UPDATE quiz_attempts
        SET time_taken_seconds = ?,
            score = ?,
            max_score = ?,
            accuracy_pct = ?,
            status = 'completed',
            completed_at = ?
        WHERE id = ? AND user_id = ?
        """,
        (
            recorded_time,
            rounded_score,
            max_score,
            accuracy_pct,
            completed_at_iso,
            attempt_id,
            current_user["id"],
        ),
    )
    db.commit()

    updated_row = _fetch_attempt_summary_row(db, attempt_id, current_user["id"])
    assert updated_row is not None
    return _build_completed_detail(db, updated_row)


@router.get(
    "/history",
    response_model=list[QuizAttemptSummary],
    summary="List all quiz attempts for the current user",
)
def list_quiz_history(
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> list[QuizAttemptSummary]:
    """Return the user's quiz attempt history ordered newest first."""
    rows = db.execute(
        """
        SELECT qa.*,
               qs.difficulty,
               qs.document_id,
               d.original_filename AS document_filename
        FROM quiz_attempts qa
        JOIN question_sets qs ON qs.id = qa.question_set_id
        JOIN documents d ON d.id = qs.document_id
        WHERE qa.user_id = ?
        ORDER BY qa.id DESC
        """,
        (current_user["id"],),
    ).fetchall()
    return [_row_to_attempt_summary(r) for r in rows]


@router.get(
    "/{attempt_id}",
    response_model=QuizAttemptDetailResponse,
    summary="Get full results for a completed attempt or resume an active attempt",
)
def get_quiz_attempt(
    attempt_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> QuizAttemptDetailResponse:
    """Fetch quiz details; hides correct answers while status is still in_progress."""
    row = _fetch_attempt_summary_row(db, attempt_id, current_user["id"])
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz attempt not found.",
        )

    if row["status"] == "completed":
        return _build_completed_detail(db, row)

    q_rows = db.execute(
        """
        SELECT id, question_type, difficulty, prompt, options_json
        FROM questions
        WHERE question_set_id = ?
        ORDER BY id ASC
        """,
        (row["question_set_id"],),
    ).fetchall()

    questions = [
        QuizQuestionForAttempt(
            id=q["id"],
            question_type=q["question_type"],
            difficulty=q["difficulty"],
            prompt=q["prompt"],
            options=json.loads(q["options_json"] or "[]"),
        )
        for q in q_rows
    ]
    summary = _row_to_attempt_summary(row)
    return QuizAttemptDetailResponse(**summary.model_dump(), questions=questions)
