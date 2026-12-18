"""PDF upload, NLP keyword/entity inspection, and document management routes."""

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.database import get_db
from app.schemas.document import DocumentDetailResponse, DocumentSummaryResponse
from app.services.nlp_preprocessor import preprocess_document_text
from app.services.pdf_service import PdfValidationError, validate_and_extract_pdf

router = APIRouter(prefix="/api/documents", tags=["Documents"])


def _row_to_summary(row: sqlite3.Row) -> DocumentSummaryResponse:
    return DocumentSummaryResponse(
        id=row["id"],
        original_filename=row["original_filename"],
        file_size_bytes=row["file_size_bytes"],
        page_count=row["page_count"],
        word_count=row["word_count"],
        top_keywords=json.loads(row["top_keywords_json"] or "[]"),
        entities=json.loads(row["entities_json"] or "[]"),
        question_set_count=row["question_set_count"] if "question_set_count" in row.keys() else 0,
        created_at=row["created_at"],
    )


@router.post(
    "/upload",
    response_model=DocumentDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a PDF study material, extract text, and run NLP analysis",
)
async def upload_document(
    file: UploadFile = File(...),
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> DocumentDetailResponse:
    """Validate an uploaded PDF, extract clean text with PyMuPDF, and extract keywords/entities."""
    settings = get_settings()
    file_bytes = await file.read()

    try:
        extracted = validate_and_extract_pdf(
            file_bytes=file_bytes,
            original_filename=file.filename or "",
            max_size_bytes=settings.max_pdf_size_bytes,
            upload_dir=settings.UPLOAD_DIR,
        )
    except PdfValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    try:
        preprocessed = preprocess_document_text(extracted.extracted_text)
    except Exception as exc:
        stored_path = settings.UPLOAD_DIR / extracted.stored_filename
        if stored_path.exists():
            stored_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"NLP preprocessing failed: {exc}",
        ) from exc

    cursor = db.execute(
        """
        INSERT INTO documents (
            user_id,
            original_filename,
            stored_filename,
            file_size_bytes,
            page_count,
            word_count,
            extracted_text,
            top_keywords_json,
            entities_json
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            current_user["id"],
            extracted.original_filename,
            extracted.stored_filename,
            extracted.file_size_bytes,
            extracted.page_count,
            extracted.word_count,
            extracted.extracted_text,
            json.dumps(preprocessed.top_keywords),
            json.dumps(preprocessed.entities),
        ),
    )
    db.commit()

    row = db.execute(
        """
        SELECT d.*, 0 AS question_set_count
        FROM documents d
        WHERE d.id = ?
        """,
        (cursor.lastrowid,),
    ).fetchone()

    summary = _row_to_summary(row)
    preview = extracted.extracted_text[:1200]
    if len(extracted.extracted_text) > 1200:
        preview += "..."

    return DocumentDetailResponse(**summary.model_dump(), text_preview=preview)


@router.get(
    "",
    response_model=list[DocumentSummaryResponse],
    summary="List uploaded PDF documents for the current user",
)
def list_documents(
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> list[DocumentSummaryResponse]:
    """Return all PDF documents owned by the logged-in user."""
    rows = db.execute(
        """
        SELECT d.*,
               (SELECT COUNT(*) FROM question_sets qs WHERE qs.document_id = d.id) AS question_set_count
        FROM documents d
        WHERE d.user_id = ?
        ORDER BY d.id DESC
        """,
        (current_user["id"],),
    ).fetchall()
    return [_row_to_summary(row) for row in rows]


@router.get(
    "/{document_id}",
    response_model=DocumentDetailResponse,
    summary="Get document metadata, extracted keywords/entities, and text preview",
)
def get_document(
    document_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> DocumentDetailResponse:
    """Fetch a single document owned by the current user."""
    row = db.execute(
        """
        SELECT d.*,
               (SELECT COUNT(*) FROM question_sets qs WHERE qs.document_id = d.id) AS question_set_count
        FROM documents d
        WHERE d.id = ? AND d.user_id = ?
        """,
        (document_id, current_user["id"]),
    ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    summary = _row_to_summary(row)
    full_text = row["extracted_text"] or ""
    preview = full_text[:1500] + ("..." if len(full_text) > 1500 else "")
    return DocumentDetailResponse(**summary.model_dump(), text_preview=preview)


@router.delete(
    "/{document_id}",
    summary="Delete a document and its stored PDF file",
)
def delete_document(
    document_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
) -> dict[str, str]:
    """Delete a user's document record (cascades question sets) and remove the PDF file."""
    row = db.execute(
        "SELECT id, stored_filename FROM documents WHERE id = ? AND user_id = ?",
        (document_id, current_user["id"]),
    ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    stored_path = get_settings().UPLOAD_DIR / row["stored_filename"]
    db.execute("DELETE FROM documents WHERE id = ? AND user_id = ?", (document_id, current_user["id"]))
    db.commit()

    if stored_path.exists():
        stored_path.unlink(missing_ok=True)

    return {"message": "Document deleted successfully."}
