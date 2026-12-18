"""Pydantic schemas for quiz configuration, active attempts, submission, and history."""

from typing import Literal
from pydantic import BaseModel, Field, field_validator

from app.schemas.question import DifficultyLevel, QuestionType


class StartQuizRequest(BaseModel):
    question_set_id: int = Field(..., ge=1)
    title: str | None = Field(default=None, max_length=120)
    time_limit_minutes: int = Field(default=10, ge=0, le=180)


class QuizQuestionForAttempt(BaseModel):
    """Question payload shown during an active quiz (excludes correct_answer & explanation)."""

    id: int
    question_type: QuestionType
    difficulty: DifficultyLevel
    prompt: str
    options: list[str]


class QuizStartResponse(BaseModel):
    attempt_id: int
    question_set_id: int
    title: str
    difficulty: DifficultyLevel
    time_limit_seconds: int
    total_questions: int
    status: Literal["in_progress", "completed"]
    started_at: str
    questions: list[QuizQuestionForAttempt]


class SubmittedAnswerItem(BaseModel):
    question_id: int = Field(..., ge=1)
    user_answer: str = Field(default="", max_length=4000)


class SubmitQuizRequest(BaseModel):
    answers: list[SubmittedAnswerItem] = Field(default_factory=list)
    client_time_taken_seconds: int | None = Field(default=None, ge=0, le=86400)

    @field_validator("answers")
    @classmethod
    def reject_duplicate_question_ids(
        cls, values: list[SubmittedAnswerItem]
    ) -> list[SubmittedAnswerItem]:
        seen: set[int] = set()
        for item in values:
            if item.question_id in seen:
                raise ValueError(
                    f"Duplicate answer submitted for question_id={item.question_id}."
                )
            seen.add(item.question_id)
        return values


class GradedAnswerDetail(BaseModel):
    question_id: int
    question_type: QuestionType
    difficulty: DifficultyLevel
    prompt: str
    options: list[str]
    user_answer: str
    correct_answer: str
    is_correct: bool
    points_earned: float
    similarity_score: float | None
    feedback: str
    explanation: str
    source_excerpt: str


class QuizAttemptSummary(BaseModel):
    id: int
    question_set_id: int
    document_id: int
    document_filename: str
    title: str
    difficulty: DifficultyLevel
    time_limit_seconds: int
    time_taken_seconds: int
    total_questions: int
    score: float
    max_score: float
    accuracy_pct: float
    status: Literal["in_progress", "completed"]
    started_at: str
    completed_at: str | None


class QuizAttemptDetailResponse(QuizAttemptSummary):
    questions: list[QuizQuestionForAttempt] = Field(default_factory=list)
    results: list[GradedAnswerDetail] = Field(default_factory=list)
