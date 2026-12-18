"""Pydantic schemas for real SQLite-backed student performance analytics."""

from pydantic import BaseModel

from app.schemas.quiz import QuizAttemptSummary


class AccuracyTrendPoint(BaseModel):
    attempt_id: int
    title: str
    accuracy_pct: float
    score: float
    max_score: float
    completed_at: str


class DifficultyStatsItem(BaseModel):
    difficulty: str
    attempts: int
    avg_accuracy: float


class QuestionTypeStatsItem(BaseModel):
    question_type: str
    answered: int
    correct_count: int
    avg_score_pct: float


class DocumentMasteryItem(BaseModel):
    document_id: int
    filename: str
    attempts: int
    avg_accuracy: float
    last_practiced_at: str


class AnalyticsOverviewResponse(BaseModel):
    total_documents: int
    total_question_sets: int
    total_questions_generated: int
    total_quizzes_taken: int
    average_accuracy: float
    best_accuracy: float
    total_time_spent_seconds: int
    accuracy_trend: list[AccuracyTrendPoint]
    difficulty_breakdown: list[DifficultyStatsItem]
    question_type_breakdown: list[QuestionTypeStatsItem]
    document_mastery: list[DocumentMasteryItem]
    recent_attempts: list[QuizAttemptSummary]
