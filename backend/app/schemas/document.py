"""Pydantic schemas for PDF document upload and management."""

from pydantic import BaseModel


class KeywordItem(BaseModel):
    term: str
    score: float


class EntityItem(BaseModel):
    text: str
    label: str


class DocumentSummaryResponse(BaseModel):
    id: int
    original_filename: str
    file_size_bytes: int
    page_count: int
    word_count: int
    top_keywords: list[KeywordItem]
    entities: list[EntityItem]
    question_set_count: int = 0
    created_at: str


class DocumentDetailResponse(DocumentSummaryResponse):
    text_preview: str
