"""Automated tests for Stage 3: real PDF upload, NLP preprocessing, and AI question generation."""

from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
import fitz
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas


def _register_and_headers(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Learner",
            "email": email,
            "password": "StudyPass123",
            "role": "student",
        },
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _build_real_study_pdf_bytes() -> bytes:
    """Create a real multi-page educational PDF using ReportLab for end-to-end testing."""
    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=letter)

    page_1_lines = [
        "Introduction to Machine Learning and Natural Language Processing",
        "",
        "Machine Learning is a subfield of artificial intelligence developed by computer scientists",
        "such as Arthur Samuel and Tom Mitchell. Supervised learning trains predictive models using",
        "labeled datasets containing input features and target outputs.",
        "",
        "Gradient descent is an optimization algorithm that minimizes a loss function by updating",
        "model weights iteratively. Overfitting occurs when a neural network memorizes training",
        "noise instead of generalizing to unseen validation data.",
        "",
        "Natural Language Processing enables computers to analyze, understand, and generate human",
        "language. Tokenization splits raw text into individual sentences or words before further",
        "linguistic processing.",
    ]

    y = 740
    for line in page_1_lines:
        pdf.drawString(50, y, line)
        y -= 20
    pdf.showPage()

    page_2_lines = [
        "Transformers and Semantic Embeddings",
        "",
        "The Transformer architecture was introduced by Vaswani and colleagues at Google Brain in 2017.",
        "Unlike recurrent neural networks, Transformers rely on self-attention mechanisms to capture",
        "long-range dependencies across words in parallel.",
        "",
        "TF-IDF stands for Term Frequency-Inverse Document Frequency, which measures how important",
        "a keyword is to a document relative to a collection of documents. Cosine similarity computes",
        "the cosine of the angle between two embedding vectors to measure semantic similarity.",
        "",
        "PyMuPDF is a high-performance Python library used to extract text and metadata from PDF files.",
        "SQLite is a lightweight embedded relational database engine widely used in local applications.",
    ]

    y = 740
    for line in page_2_lines:
        pdf.drawString(50, y, line)
        y -= 20
    pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def _build_blank_pdf_bytes() -> bytes:
    """Create a valid PDF file that has zero extractable text (like an un-OCR'd scan)."""
    doc = fitz.open()
    doc.new_page()
    data = doc.tobytes()
    doc.close()
    return data


def _build_encrypted_pdf_bytes() -> bytes:
    """Create a password-protected PDF file."""
    raw = _build_real_study_pdf_bytes()
    doc = fitz.open(stream=raw, filetype="pdf")
    encrypted = doc.tobytes(
        encryption=fitz.PDF_ENCRYPT_AES_256,
        user_pw="secret123",
        owner_pw="owner123",
    )
    doc.close()
    return encrypted


def test_pdf_upload_validation_errors(client: TestClient) -> None:
    headers = _register_and_headers(client, "validator@example.com")

    # 1. Wrong file extension
    res_txt = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("notes.txt", b"Plain text notes", "text/plain")},
    )
    assert res_txt.status_code == 400
    assert "valid .pdf" in res_txt.json()["detail"].lower()

    # 2. Fake PDF signature
    res_fake = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("fake.pdf", b"NOT_A_REAL_PDF_CONTENT", "application/pdf")},
    )
    assert res_fake.status_code == 400
    assert "signature" in res_fake.json()["detail"].lower()

    # 3. Empty PDF file
    res_empty = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert res_empty.status_code == 400

    # 4. Blank / scanned PDF with no extractable text
    res_blank = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("scan.pdf", _build_blank_pdf_bytes(), "application/pdf")},
    )
    assert res_blank.status_code == 400
    assert "readable text" in res_blank.json()["detail"].lower()

    # 5. Password-protected PDF
    res_locked = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("locked.pdf", _build_encrypted_pdf_bytes(), "application/pdf")},
    )
    assert res_locked.status_code == 400
    assert "password-protected" in res_locked.json()["detail"].lower()


def test_real_pdf_upload_nlp_extraction_and_question_generation(
    client: TestClient,
    test_db_path: Path,
) -> None:
    headers = _register_and_headers(client, "nlpstudent@example.com")
    other_headers = _register_and_headers(client, "otheruser@example.com")

    pdf_bytes = _build_real_study_pdf_bytes()
    upload_res = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("ml_nlp_notes.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_res.status_code == 201, upload_res.text
    doc_data = upload_res.json()

    assert doc_data["original_filename"] == "ml_nlp_notes.pdf"
    assert doc_data["page_count"] == 2
    assert doc_data["word_count"] >= 100
    assert len(doc_data["top_keywords"]) >= 5
    assert len(doc_data["entities"]) >= 1
    assert "Machine Learning" in doc_data["text_preview"]

    doc_id = doc_data["id"]

    # Ownership check: another user cannot read this document
    forbidden_res = client.get(f"/api/documents/{doc_id}", headers=other_headers)
    assert forbidden_res.status_code == 404

    # Generate mixed MCQ, Short-Answer, and Fill-in-the-Blank questions
    gen_res = client.post(
        "/api/questions/generate",
        headers=headers,
        json={
            "document_id": doc_id,
            "title": "ML & NLP Practice Quiz",
            "difficulty": "medium",
            "question_types": ["mcq", "short_answer", "fill_blank"],
            "num_questions": 6,
        },
    )
    assert gen_res.status_code == 201, gen_res.text
    qset = gen_res.json()

    assert qset["title"] == "ML & NLP Practice Quiz"
    assert qset["difficulty"] == "medium"
    assert qset["question_count"] == 6
    assert set(qset["question_types"]) == {"mcq", "short_answer", "fill_blank"}

    for q in qset["questions"]:
        assert len(q["prompt"].strip()) >= 12
        assert len(q["correct_answer"].strip()) >= 2
        assert len(q["source_excerpt"].strip()) >= 15
        if q["question_type"] == "mcq":
            assert len(q["options"]) == 4
            assert len(set(o.lower() for o in q["options"])) == 4
            assert q["correct_answer"] in q["options"]
        elif q["question_type"] == "fill_blank":
            assert "______" in q["prompt"]
            assert q["options"] == []
        elif q["question_type"] == "short_answer":
            assert q["options"] == []

    # Verify history listing and detail endpoints
    sets_res = client.get("/api/questions/sets", headers=headers)
    assert sets_res.status_code == 200
    assert len(sets_res.json()) == 1
    assert sets_res.json()[0]["id"] == qset["id"]

    detail_res = client.get(f"/api/questions/sets/{qset['id']}", headers=headers)
    assert detail_res.status_code == 200
    assert len(detail_res.json()["questions"]) == 6

    # Verify deleting the document cleans up SQLite + stored file
    del_res = client.delete(f"/api/documents/{doc_id}", headers=headers)
    assert del_res.status_code == 200
    assert client.get("/api/documents", headers=headers).json() == []
    assert client.get("/api/questions/sets", headers=headers).json() == []
