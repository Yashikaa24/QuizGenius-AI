"""Pydantic schemas for AI question generation and saved question sets."""

from typing import Literal
from pydantic import BaseModel, Field, field_validator

DifficultyLevel = Literal["easy", "medium", "hard"]
QuestionType = Literal["mcq", "short_answer", "fill_blank"]


class GenerateQuestionsRequest(BaseModel):
    document_id: int = Field(..., ge=1)
    title: str | None = Field(default=None, max_length=120)
    difficulty: DifficultyLevel = "medium"
    question_types: list[QuestionType] = Field(
        default_factory=lambda: ["mcq", "short_answer", "fill_blank"],
        min_length=1,
    )
    num_questions: int = Field(default=6, ge=1, le=25)

    @field_validator("question_types")
    @classmethod
    def deduplicate_types(cls, values: list[QuestionType]) -> list[QuestionType]:
        seen: list[QuestionType] = []
        for item in values:
            if item not in seen:
                seen.append(item)
        return seen


class GeneratedQuestionResponse(BaseModel):
    id: int
    question_set_id: int
    question_type: QuestionType
    difficulty: DifficultyLevel
    prompt: str
    options: list[str]
    correct_answer: str
    explanation: str
    source_excerpt: str
    created_at: str


class QuestionSetSummaryResponse(BaseModel):
    id: int
    document_id: int
    document_filename: str
    title: str
    difficulty: DifficultyLevel
    question_count: int
    question_types: list[QuestionType]
    created_at: str


class QuestionSetDetailResponse(QuestionSetSummaryResponse):
    questions: list[GeneratedQuestionResponse]
