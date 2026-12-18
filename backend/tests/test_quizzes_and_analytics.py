"""Automated tests for Stage 4: timed quizzes, evaluation, duplicate/timeout guards, and real analytics."""

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sqlite3

from fastapi.testclient import TestClient

from app.services.answer_evaluator import evaluate_answer


def _setup_user_and_question_set(
    client: TestClient,
    test_db_path: Path,
    email: str = "quizzer@example.com",
) -> tuple[dict[str, str], int, int, list[dict]]:
    """Register a user, create a real document & mixed question set in SQLite for deterministic grading tests."""
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Quiz Student",
            "email": email,
            "password": "QuizPass123",
            "role": "student",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    user_id = reg.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    conn = sqlite3.connect(str(test_db_path))
    doc_cur = conn.execute(
        """
        INSERT INTO documents (
            user_id, original_filename, stored_filename, file_size_bytes,
            page_count, word_count, extracted_text, top_keywords_json, entities_json
        )
        VALUES (?, 'transformer_notes.pdf', 'abc123.pdf', 2048, 2, 180, 'Sample text', '[]', '[]')
        """,
        (user_id,),
    )
    doc_id = int(doc_cur.lastrowid)

    qset_cur = conn.execute(
        """
        INSERT INTO question_sets (user_id, document_id, title, difficulty)
        VALUES (?, ?, 'Transformers Core Quiz', 'medium')
        """,
        (user_id, doc_id),
    )
    set_id = int(qset_cur.lastrowid)

    sample_questions = [
        (
            set_id,
            "mcq",
            "medium",
            "Who introduced the Transformer architecture in 2017?",
            json.dumps(["Vaswani", "Newton", "Turing", "Dijkstra"]),
            "Vaswani",
            "Introduced by Vaswani et al. at Google Brain in 2017.",
            "The Transformer architecture was introduced by Vaswani and colleagues in 2017.",
        ),
        (
            set_id,
            "fill_blank",
            "medium",
            "Fill in the blank: ______ measures how important a keyword is across documents.",
            json.dumps([]),
            "TF-IDF",
            "TF-IDF stands for Term Frequency-Inverse Document Frequency.",
            "TF-IDF measures how important a keyword is to a document.",
        ),
        (
            set_id,
            "short_answer",
            "medium",
            "Why do Transformers use self-attention mechanisms?",
            json.dumps([]),
            "Transformers use self-attention mechanisms to capture long-range dependencies across words in parallel.",
            "Self-attention connects distant tokens directly without sequential recurrence.",
            "Transformers rely on self-attention mechanisms to capture long-range dependencies across words in parallel.",
        ),
    ]

    for row in sample_questions:
        conn.execute(
            """
            INSERT INTO questions (
                question_set_id, question_type, difficulty, prompt,
                options_json, correct_answer, explanation, source_excerpt
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            row,
        )
    conn.commit()

    conn.row_factory = sqlite3.Row
    inserted_qs = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM questions WHERE question_set_id = ? ORDER BY id ASC",
            (set_id,),
        ).fetchall()
    ]
    conn.close()
    return headers, doc_id, set_id, inserted_qs


def test_answer_evaluator_exact_typo_and_semantic_similarity() -> None:
    # MCQ exact match vs wrong
    assert evaluate_answer("mcq", "Vaswani", "Vaswani").points_earned == 1.0
    assert evaluate_answer("mcq", "Turing", "Vaswani").points_earned == 0.0

    # Fill-in-the-blank case-insensitive & minor typo tolerance
    assert evaluate_answer("fill_blank", "tf-idf", "TF-IDF").points_earned == 1.0
    assert evaluate_answer("fill_blank", "gradient decent", "gradient descent").points_earned == 1.0
    assert evaluate_answer("fill_blank", "completely wrong", "TF-IDF").points_earned == 0.0

    # Short-answer Sentence Transformers Cosine Similarity grading
    ref = "Transformers use self-attention mechanisms to capture long-range dependencies across words in parallel."
    strong = evaluate_answer(
        "short_answer",
        "Self-attention allows Transformers to model long-range word relationships in parallel.",
        ref,
    )
    assert strong.is_correct is True
    assert strong.points_earned == 1.0
    assert strong.similarity_score is not None and strong.similarity_score >= 0.72

    unrelated = evaluate_answer(
        "short_answer",
        "Bananas are yellow tropical fruits grown near the equator.",
        ref,
    )
    assert unrelated.is_correct is False
    assert unrelated.points_earned == 0.0
    assert unrelated.similarity_score is not None and unrelated.similarity_score < 0.48


def test_empty_analytics_for_new_user_with_no_dummy_data(client: TestClient) -> None:
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Fresh User",
            "email": "fresh@example.com",
            "password": "FreshUser123",
            "role": "student",
        },
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    res = client.get("/api/analytics/overview", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total_documents"] == 0
    assert data["total_question_sets"] == 0
    assert data["total_questions_generated"] == 0
    assert data["total_quizzes_taken"] == 0
    assert data["average_accuracy"] == 0.0
    assert data["best_accuracy"] == 0.0
    assert data["total_time_spent_seconds"] == 0
    assert data["accuracy_trend"] == []
    assert data["difficulty_breakdown"] == []
    assert data["question_type_breakdown"] == []
    assert data["document_mastery"] == []
    assert data["recent_attempts"] == []


def test_quiz_lifecycle_scoring_duplicate_block_and_real_analytics(
    client: TestClient,
    test_db_path: Path,
) -> None:
    headers, doc_id, set_id, qs = _setup_user_and_question_set(client, test_db_path)
    other_headers, _, _, _ = _setup_user_and_question_set(
        client, test_db_path, email="other@example.com"
    )

    # 1. Start quiz and confirm answers are NOT leaked
    start_res = client.post(
        "/api/quizzes/start",
        headers=headers,
        json={"question_set_id": set_id, "time_limit_minutes": 10},
    )
    assert start_res.status_code == 201
    start_data = start_res.json()
    attempt_id = start_data["attempt_id"]
    assert start_data["total_questions"] == 3
    assert start_data["time_limit_seconds"] == 600
    for q in start_data["questions"]:
        assert "correct_answer" not in q
        assert "explanation" not in q

    # Resuming in-progress attempt also hides answers and blocks other users
    assert client.get(f"/api/quizzes/{attempt_id}", headers=other_headers).status_code == 404
    resume_res = client.get(f"/api/quizzes/{attempt_id}", headers=headers)
    assert resume_res.status_code == 200
    assert resume_res.json()["status"] == "in_progress"
    assert resume_res.json()["results"] == []
    assert len(resume_res.json()["questions"]) == 3

    # 2. Invalid submissions: duplicate question_id & foreign question_id
    dup_q_res = client.post(
        f"/api/quizzes/{attempt_id}/submit",
        headers=headers,
        json={
            "answers": [
                {"question_id": qs[0]["id"], "user_answer": "Vaswani"},
                {"question_id": qs[0]["id"], "user_answer": "Turing"},
            ]
        },
    )
    assert dup_q_res.status_code == 422

    foreign_q_res = client.post(
        f"/api/quizzes/{attempt_id}/submit",
        headers=headers,
        json={"answers": [{"question_id": 999999, "user_answer": "Vaswani"}]},
    )
    assert foreign_q_res.status_code == 400

    # 3. Valid submission (2 correct, 1 wrong -> 2.0 / 3.0 = 66.7%)
    submit_res = client.post(
        f"/api/quizzes/{attempt_id}/submit",
        headers=headers,
        json={
            "answers": [
                {"question_id": qs[0]["id"], "user_answer": "Vaswani"},
                {"question_id": qs[1]["id"], "user_answer": "wrong term"},
                {
                    "question_id": qs[2]["id"],
                    "user_answer": "They use self-attention to capture long-range dependencies across words in parallel.",
                },
            ],
            "client_time_taken_seconds": 45,
        },
    )
    assert submit_res.status_code == 200, submit_res.text
    result = submit_res.json()
    assert result["status"] == "completed"
    assert result["score"] == 2.0
    assert result["max_score"] == 3.0
    assert result["accuracy_pct"] == 66.7
    assert len(result["results"]) == 3
    assert result["results"][0]["is_correct"] is True
    assert result["results"][1]["is_correct"] is False
    assert result["results"][2]["is_correct"] is True

    # 4. Prevent duplicate quiz submission
    resubmit_res = client.post(
        f"/api/quizzes/{attempt_id}/submit",
        headers=headers,
        json={"answers": []},
    )
    assert resubmit_res.status_code == 409

    # 5. History & Real SQLite Analytics
    history_res = client.get("/api/quizzes/history", headers=headers)
    assert history_res.status_code == 200
    assert len(history_res.json()) == 1
    assert history_res.json()[0]["accuracy_pct"] == 66.7

    analytics_res = client.get("/api/analytics/overview", headers=headers)
    assert analytics_res.status_code == 200
    analytics = analytics_res.json()
    assert analytics["total_documents"] == 1
    assert analytics["total_question_sets"] == 1
    assert analytics["total_questions_generated"] == 3
    assert analytics["total_quizzes_taken"] == 1
    assert analytics["average_accuracy"] == 66.7
    assert analytics["best_accuracy"] == 66.7
    assert len(analytics["accuracy_trend"]) == 1
    assert analytics["difficulty_breakdown"][0]["difficulty"] == "medium"
    assert len(analytics["question_type_breakdown"]) == 3
    assert analytics["document_mastery"][0]["document_id"] == doc_id
    assert analytics["document_mastery"][0]["avg_accuracy"] == 66.7


def test_timer_expiry_rejects_late_submission(
    client: TestClient,
    test_db_path: Path,
) -> None:
    headers, _, set_id, qs = _setup_user_and_question_set(
        client, test_db_path, email="timer@example.com"
    )

    start_res = client.post(
        "/api/quizzes/start",
        headers=headers,
        json={"question_set_id": set_id, "time_limit_minutes": 1},
    )
    assert start_res.status_code == 201
    attempt_id = start_res.json()["attempt_id"]

    # Simulate an attempt that started 90 seconds ago (past 60s limit + 5s grace window)
    expired_start = (datetime.now(timezone.utc) - timedelta(seconds=90)).strftime(
        "%Y-%m-%d %H:%M:%S"
    )
    conn = sqlite3.connect(str(test_db_path))
    conn.execute(
        "UPDATE quiz_attempts SET started_at = ? WHERE id = ?",
        (expired_start, attempt_id),
    )
    conn.commit()
    conn.close()

    late_submit = client.post(
        f"/api/quizzes/{attempt_id}/submit",
        headers=headers,
        json={"answers": [{"question_id": qs[0]["id"], "user_answer": "Vaswani"}]},
    )
    assert late_submit.status_code == 400
    assert "expired" in late_submit.json()["detail"].lower()
