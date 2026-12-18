"""Automated grading for MCQ, Fill-in-the-Blank, and Short-Answer responses."""

from dataclasses import dataclass
from difflib import SequenceMatcher
import re

from sklearn.metrics.pairwise import cosine_similarity

from app.services.question_generator import get_embedding_model


@dataclass
class EvaluationResult:
    is_correct: bool
    points_earned: float
    similarity_score: float | None
    feedback: str


def _normalize_text(text: str) -> str:
    """Normalize whitespace, casing, and outer punctuation for fair comparison."""
    cleaned = text.strip().lower()
    cleaned = re.sub(r"[^\w\s\-]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def evaluate_mcq(user_answer: str, correct_answer: str) -> EvaluationResult:
    """Grade a multiple-choice answer using exact normalized matching."""
    if not user_answer.strip():
        return EvaluationResult(
            is_correct=False,
            points_earned=0.0,
            similarity_score=None,
            feedback="No option selected.",
        )

    is_match = _normalize_text(user_answer) == _normalize_text(correct_answer)
    if is_match:
        return EvaluationResult(
            is_correct=True,
            points_earned=1.0,
            similarity_score=1.0,
            feedback="Correct answer!",
        )

    return EvaluationResult(
        is_correct=False,
        points_earned=0.0,
        similarity_score=0.0,
        feedback=f"Incorrect. The correct option is '{correct_answer}'.",
    )


def evaluate_fill_blank(user_answer: str, correct_answer: str) -> EvaluationResult:
    """Grade a fill-in-the-blank answer with normalization and minor-typo tolerance."""
    if not user_answer.strip():
        return EvaluationResult(
            is_correct=False,
            points_earned=0.0,
            similarity_score=0.0,
            feedback="No answer provided.",
        )

    norm_user = _normalize_text(user_answer)
    norm_correct = _normalize_text(correct_answer)

    if norm_user == norm_correct:
        return EvaluationResult(
            is_correct=True,
            points_earned=1.0,
            similarity_score=1.0,
            feedback="Exact match!",
        )

    # Strip leading English articles (e.g., "a", "an", "the") for fairness
    strip_articles = lambda s: re.sub(r"^(?:a|an|the)\s+", "", s).strip()
    if strip_articles(norm_user) == strip_articles(norm_correct):
        return EvaluationResult(
            is_correct=True,
            points_earned=1.0,
            similarity_score=0.98,
            feedback="Correct!",
        )

    char_ratio = SequenceMatcher(None, norm_user, norm_correct).ratio()
    if len(norm_correct) >= 5 and char_ratio >= 0.88:
        return EvaluationResult(
            is_correct=True,
            points_earned=1.0,
            similarity_score=round(char_ratio, 4),
            feedback=f"Accepted (minor spelling variation of '{correct_answer}').",
        )

    return EvaluationResult(
        is_correct=False,
        points_earned=0.0,
        similarity_score=round(char_ratio, 4),
        feedback=f"Incorrect. Expected '{correct_answer}'.",
    )


def evaluate_short_answer(user_answer: str, correct_answer: str) -> EvaluationResult:
    """Grade an open-ended short answer using Sentence Transformers cosine similarity."""
    if not user_answer.strip():
        return EvaluationResult(
            is_correct=False,
            points_earned=0.0,
            similarity_score=0.0,
            feedback="No answer provided.",
        )

    if _normalize_text(user_answer) == _normalize_text(correct_answer):
        return EvaluationResult(
            is_correct=True,
            points_earned=1.0,
            similarity_score=1.0,
            feedback="Excellent! Matches the reference answer.",
        )

    embedder = get_embedding_model()
    vectors = embedder.encode([user_answer.strip(), correct_answer.strip()], convert_to_numpy=True)
    raw_sim = float(cosine_similarity(vectors[0:1], vectors[1:2])[0][0])
    similarity = round(max(0.0, min(1.0, raw_sim)), 4)
    pct = round(similarity * 100)

    if similarity >= 0.72:
        return EvaluationResult(
            is_correct=True,
            points_earned=1.0,
            similarity_score=similarity,
            feedback=f"Strong answer! {pct}% semantic match with the reference answer.",
        )

    if similarity >= 0.48:
        return EvaluationResult(
            is_correct=False,
            points_earned=0.5,
            similarity_score=similarity,
            feedback=f"Partially correct ({pct}% semantic match). Compare with the reference answer for full marks.",
        )

    return EvaluationResult(
        is_correct=False,
        points_earned=0.0,
        similarity_score=similarity,
        feedback=f"Low semantic match ({pct}%). Review the reference answer and source excerpt.",
    )


def evaluate_answer(
    question_type: str,
    user_answer: str,
    correct_answer: str,
) -> EvaluationResult:
    """Dispatch evaluation according to question type."""
    if question_type == "mcq":
        return evaluate_mcq(user_answer, correct_answer)
    if question_type == "fill_blank":
        return evaluate_fill_blank(user_answer, correct_answer)
    if question_type == "short_answer":
        return evaluate_short_answer(user_answer, correct_answer)
    raise ValueError(f"Unsupported question type: {question_type}")
