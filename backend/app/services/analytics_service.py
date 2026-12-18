"""Real SQLite aggregations for student dashboard and performance analytics."""

import sqlite3

from app.schemas.analytics import (
    AccuracyTrendPoint,
    AnalyticsOverviewResponse,
    DifficultyStatsItem,
    DocumentMasteryItem,
    QuestionTypeStatsItem,
)
from app.schemas.quiz import QuizAttemptSummary


def build_user_analytics(db: sqlite3.Connection, user_id: int) -> AnalyticsOverviewResponse:
    """Compute genuine performance analytics strictly from SQLite records for user_id."""
    total_documents = int(
        db.execute(
            "SELECT COUNT(*) FROM documents WHERE user_id = ?",
            (user_id,),
        ).fetchone()[0]
    )

    total_question_sets = int(
        db.execute(
            "SELECT COUNT(*) FROM question_sets WHERE user_id = ?",
            (user_id,),
        ).fetchone()[0]
    )

    total_questions_generated = int(
        db.execute(
            """
            SELECT COUNT(*)
            FROM questions q
            JOIN question_sets qs ON qs.id = q.question_set_id
            WHERE qs.user_id = ?
            """,
            (user_id,),
        ).fetchone()[0]
    )

    kpi_row = db.execute(
        """
        SELECT COUNT(*) AS completed_count,
               COALESCE(AVG(accuracy_pct), 0.0) AS avg_acc,
               COALESCE(MAX(accuracy_pct), 0.0) AS best_acc,
               COALESCE(SUM(time_taken_seconds), 0) AS total_time
        FROM quiz_attempts
        WHERE user_id = ? AND status = 'completed'
        """,
        (user_id,),
    ).fetchone()

    total_quizzes_taken = int(kpi_row["completed_count"])
    average_accuracy = round(float(kpi_row["avg_acc"]), 1) if total_quizzes_taken > 0 else 0.0
    best_accuracy = round(float(kpi_row["best_acc"]), 1) if total_quizzes_taken > 0 else 0.0
    total_time_spent_seconds = int(kpi_row["total_time"])

    trend_rows = db.execute(
        """
        SELECT id, title, accuracy_pct, score, max_score, completed_at
        FROM quiz_attempts
        WHERE user_id = ? AND status = 'completed' AND completed_at IS NOT NULL
        ORDER BY id ASC
        LIMIT 30
        """,
        (user_id,),
    ).fetchall()

    accuracy_trend = [
        AccuracyTrendPoint(
            attempt_id=r["id"],
            title=r["title"],
            accuracy_pct=r["accuracy_pct"],
            score=r["score"],
            max_score=r["max_score"],
            completed_at=r["completed_at"],
        )
        for r in trend_rows
    ]

    diff_rows = db.execute(
        """
        SELECT qs.difficulty AS difficulty,
               COUNT(*) AS attempts,
               ROUND(AVG(qa.accuracy_pct), 1) AS avg_accuracy
        FROM quiz_attempts qa
        JOIN question_sets qs ON qs.id = qa.question_set_id
        WHERE qa.user_id = ? AND qa.status = 'completed'
        GROUP BY qs.difficulty
        ORDER BY CASE qs.difficulty WHEN 'easy' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END
        """,
        (user_id,),
    ).fetchall()

    difficulty_breakdown = [
        DifficultyStatsItem(
            difficulty=r["difficulty"],
            attempts=int(r["attempts"]),
            avg_accuracy=float(r["avg_accuracy"] or 0.0),
        )
        for r in diff_rows
    ]

    qtype_rows = db.execute(
        """
        SELECT q.question_type AS question_type,
               COUNT(*) AS answered,
               SUM(ans.is_correct) AS correct_count,
               ROUND(AVG(ans.points_earned) * 100.0, 1) AS avg_score_pct
        FROM quiz_answers ans
        JOIN quiz_attempts qa ON qa.id = ans.attempt_id
        JOIN questions q ON q.id = ans.question_id
        WHERE qa.user_id = ? AND qa.status = 'completed'
        GROUP BY q.question_type
        ORDER BY q.question_type ASC
        """,
        (user_id,),
    ).fetchall()

    question_type_breakdown = [
        QuestionTypeStatsItem(
            question_type=r["question_type"],
            answered=int(r["answered"]),
            correct_count=int(r["correct_count"] or 0),
            avg_score_pct=float(r["avg_score_pct"] or 0.0),
        )
        for r in qtype_rows
    ]

    doc_rows = db.execute(
        """
        SELECT d.id AS document_id,
               d.original_filename AS filename,
               COUNT(*) AS attempts,
               ROUND(AVG(qa.accuracy_pct), 1) AS avg_accuracy,
               MAX(qa.completed_at) AS last_practiced_at
        FROM quiz_attempts qa
        JOIN question_sets qs ON qs.id = qa.question_set_id
        JOIN documents d ON d.id = qs.document_id
        WHERE qa.user_id = ? AND qa.status = 'completed' AND qa.completed_at IS NOT NULL
        GROUP BY d.id, d.original_filename
        ORDER BY avg_accuracy DESC, attempts DESC
        """,
        (user_id,),
    ).fetchall()

    document_mastery = [
        DocumentMasteryItem(
            document_id=int(r["document_id"]),
            filename=r["filename"],
            attempts=int(r["attempts"]),
            avg_accuracy=float(r["avg_accuracy"] or 0.0),
            last_practiced_at=r["last_practiced_at"],
        )
        for r in doc_rows
    ]

    recent_rows = db.execute(
        """
        SELECT qa.*,
               qs.difficulty,
               qs.document_id,
               d.original_filename AS document_filename
        FROM quiz_attempts qa
        JOIN question_sets qs ON qs.id = qa.question_set_id
        JOIN documents d ON d.id = qs.document_id
        WHERE qa.user_id = ? AND qa.status = 'completed'
        ORDER BY qa.id DESC
        LIMIT 5
        """,
        (user_id,),
    ).fetchall()

    recent_attempts = [
        QuizAttemptSummary(
            id=r["id"],
            question_set_id=r["question_set_id"],
            document_id=r["document_id"],
            document_filename=r["document_filename"],
            title=r["title"],
            difficulty=r["difficulty"],
            time_limit_seconds=r["time_limit_seconds"],
            time_taken_seconds=r["time_taken_seconds"],
            total_questions=r["total_questions"],
            score=r["score"],
            max_score=r["max_score"],
            accuracy_pct=r["accuracy_pct"],
            status=r["status"],
            started_at=r["started_at"],
            completed_at=r["completed_at"],
        )
        for r in recent_rows
    ]

    return AnalyticsOverviewResponse(
        total_documents=total_documents,
        total_question_sets=total_question_sets,
        total_questions_generated=total_questions_generated,
        total_quizzes_taken=total_quizzes_taken,
        average_accuracy=average_accuracy,
        best_accuracy=best_accuracy,
        total_time_spent_seconds=total_time_spent_seconds,
        accuracy_trend=accuracy_trend,
        difficulty_breakdown=difficulty_breakdown,
        question_type_breakdown=question_type_breakdown,
        document_mastery=document_mastery,
        recent_attempts=recent_attempts,
    )
