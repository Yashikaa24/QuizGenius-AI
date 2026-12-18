"""Secure PDF validation and text extraction powered by PyMuPDF."""

from dataclasses import dataclass
from pathlib import Path
import re
from uuid import uuid4

import fitz  # PyMuPDF


class PdfValidationError(ValueError):
    """Raised when an uploaded file fails PDF validation or text extraction."""


@dataclass
class ExtractedPdfResult:
    original_filename: str
    stored_filename: str
    file_size_bytes: int
    page_count: int
    word_count: int
    extracted_text: str


def clean_extracted_pdf_text(raw_text: str) -> str:
    """Normalize PDF line wraps, hyphenated words, bullets, and extra whitespace."""
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    # Rejoin words hyphenated across line breaks (e.g., "infor-\nmation" -> "information")
    text = re.sub(r"([A-Za-z])-\s*\n\s*([A-Za-z])", r"\1\2", text)
    # Remove isolated page number lines
    text = re.sub(r"(?m)^\s*(?:page\s*)?\d{1,4}\s*$", "", text, flags=re.IGNORECASE)
    # Collapse single line breaks inside paragraphs while keeping paragraph breaks
    text = re.sub(r"(?<!\n)\n(?!\n)", " ", text)
    text = re.sub(r"\n{2,}", "\n\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    return text.strip()


def validate_and_extract_pdf(
    file_bytes: bytes,
    original_filename: str,
    max_size_bytes: int,
    upload_dir: Path,
) -> ExtractedPdfResult:
    """Validate PDF bytes, extract readable text via PyMuPDF, and persist safely."""
    safe_name = Path(original_filename or "").name.strip()
    if not safe_name or not safe_name.lower().endswith(".pdf"):
        raise PdfValidationError("Please upload a valid .pdf file.")

    file_size = len(file_bytes)
    if file_size == 0:
        raise PdfValidationError("The uploaded PDF file is empty.")

    if file_size > max_size_bytes:
        max_mb = max_size_bytes // (1024 * 1024)
        raise PdfValidationError(
            f"PDF exceeds the {max_mb} MB size limit. Please upload a smaller file."
        )

    if b"%PDF-" not in file_bytes[:1024]:
        raise PdfValidationError(
            "Invalid PDF signature. The file does not appear to be a real PDF."
        )

    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise PdfValidationError(
            "Could not open this PDF. It may be corrupted or malformed."
        ) from exc

    try:
        if doc.needs_pass:
            raise PdfValidationError(
                "Password-protected PDFs are not supported. Please upload an unlocked PDF."
            )

        page_count = doc.page_count
        if page_count == 0:
            raise PdfValidationError("This PDF contains zero pages.")

        page_texts: list[str] = []
        for page in doc:
            page_text = page.get_text("text") or ""
            if page_text.strip():
                page_texts.append(page_text)
    finally:
        doc.close()

    combined_raw = "\n\n".join(page_texts)
    cleaned_text = clean_extracted_pdf_text(combined_raw)
    words = cleaned_text.split()

    if len(cleaned_text) < 120 or len(words) < 25:
        raise PdfValidationError(
            "Not enough readable text was found in this PDF. "
            "Scanned image-only PDFs without embedded text cannot be processed yet."
        )

    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid4().hex}.pdf"
    target_path = upload_dir / stored_filename
    target_path.write_bytes(file_bytes)

    return ExtractedPdfResult(
        original_filename=safe_name,
        stored_filename=stored_filename,
        file_size_bytes=file_size,
        page_count=page_count,
        word_count=len(words),
        extracted_text=cleaned_text,
    )
