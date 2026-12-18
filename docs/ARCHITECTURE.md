# QuizGenius AI — System Architecture & Folder Guide

## 1. High-Level Architecture

QuizGenius AI follows a strict **3-tier decoupled architecture**:

```text
+-------------------------------------------------------------------+
|                   FRONTEND (React.js + Tailwind)                  |
|  Landing | Auth | Dashboard | PDFs | AI Gen | Quiz | Analytics    |
|  Lucide Icons  |  Framer Motion  |  Recharts  |  Axios API Client |
+---------------------------------+---------------------------------+
                                  |  HTTPS / REST JSON + Multipart PDF
                                  |  Authorization: Bearer <JWT>
+---------------------------------v---------------------------------+
|                   BACKEND API (Python + FastAPI)                  |
|  Routes: /auth  /documents  /questions  /quizzes  /analytics      |
|  Pydantic Validation  |  JWT Security  |  PDF Magic-Byte Checks   |
+----------------+---------------------------------+----------------+
                 |                                 |
+----------------v----------------+   +------------v----------------+
|         NLP & AI PIPELINE       |   |       DATA & STORAGE        |
|  1. PyMuPDF (Text Extraction)   |   |  SQLite (quizgenius.db)     |
|  2. NLTK + spaCy (Clean & NER)  |   |  - users                    |
|  3. TF-IDF (Keyword Ranking)    |   |  - documents                |
|  4. Hugging Face Transformers   |   |  - question_sets            |
|     (Question Generation)       |   |  - questions                |
|  5. Sentence Transformers +     |   |  - quiz_attempts            |
|     Cosine Similarity (Grading) |   |  - quiz_answers             |
+---------------------------------+   |  Local Disk: /uploads/*.pdf |
                                      +-----------------------------+
```

---

## 2. How the Core NLP Pipeline Works (Step-by-Step)

1. **PDF Ingestion & Validation (`pdf_service.py`)**
   - Verifies file extension, MIME type, PDF magic header (`%PDF-`), and size limit.
   - Uses **PyMuPDF (`fitz`)** to extract text page-by-page, recording page count and rejecting empty/scanned-only PDFs with a helpful error.
2. **Preprocessing & Concept Extraction (`nlp_preprocessor.py`)**
   - **NLTK**: Splits text into clean sentences and removes boilerplate noise/stopwords.
   - **spaCy**: Extracts Named Entities (`PERSON`, `ORG`, `DATE`, `GPE`, `EVENT`, scientific/concept noun chunks) and POS tags.
   - **TF-IDF (`scikit-learn`)**: Scores sentences and candidate terms by importance across the document so questions focus on high-value concepts rather than filler text.
3. **Difficulty-Aware Question Generation (`question_generator.py`)**
   - Uses a **Hugging Face Transformers** sequence-to-sequence model (e.g., `google/flan-t5-base` or `valhalla/t5-base-qg-hl`, configurable on backend) paired with NLP context selection:
     - **Easy**: Direct definition/fact recall from high-clarity sentences.
     - **Medium**: Conceptual comprehension & relationship questions.
     - **Hard**: Multi-clause synthesis, reasoning, or application questions.
   - **Supported Formats**:
     - **Multiple-Choice (MCQ)**: Question + 1 verified answer + 3 plausible distractors ranked via **Cosine Similarity / Sentence Transformers** (related enough to be realistic, distinct enough not to be duplicates).
     - **Fill-in-the-Blank**: Masks the top TF-IDF / spaCy key entity or noun phrase in an informative sentence.
     - **Short-Answer**: Open-ended question paired with a reference model answer extracted/synthesized from the source context.
4. **Automated Answer Evaluation (`answer_evaluator.py`)**
   - **MCQ**: Exact option match against the stored correct answer.
   - **Fill-in-the-Blank**: Case-insensitive normalized string match + minor typo/lemmatized tolerance.
   - **Short-Answer**: Encodes the student's response and the reference answer using **Sentence Transformers** (`all-MiniLM-L6-v2`) and computes **Cosine Similarity** (`0.0` to `1.0`) to award full, partial, or zero credit with clear feedback.
5. **Real Persistence & Analytics (`analytics_service.py`)**
   - Every uploaded document, generated question set, quiz attempt, and per-question response is stored in **SQLite**.
   - Dashboard charts and analytics are calculated strictly from real SQLite records—never hardcoded or mocked.

---

## 3. SQLite Database Schema Overview

- `users`: `id`, `full_name`, `email`, `password_hash`, `role` (`student` / `teacher`), `created_at`
- `documents`: `id`, `user_id`, `original_filename`, `stored_filename`, `file_size_bytes`, `page_count`, `extracted_text`, `word_count`, `top_keywords_json`, `entities_json`, `created_at`
- `question_sets`: `id`, `user_id`, `document_id`, `title`, `difficulty`, `created_at`
- `questions`: `id`, `question_set_id`, `question_type` (`mcq`, `short_answer`, `fill_blank`), `difficulty`, `prompt`, `options_json`, `correct_answer`, `explanation`, `source_excerpt`
- `quiz_attempts`: `id`, `user_id`, `question_set_id`, `title`, `time_limit_seconds`, `time_taken_seconds`, `total_questions`, `score`, `max_score`, `accuracy_pct`, `status`, `started_at`, `completed_at`
- `quiz_answers`: `id`, `attempt_id`, `question_id`, `user_answer`, `is_correct`, `points_earned`, `similarity_score`, `feedback`

---

## 4. Complete Folder & File Purpose Guide

### Root Level
- `docs/ARCHITECTURE.md` — System architecture, NLP data flow, and folder guide.
- `docs/DESIGN_SYSTEM.md` — Colors, typography, spacing, components, motion, and chart tokens.
- `.gitignore` — Prevents committing `.env`, `node_modules/`, `.venv/`, SQLite DBs, and user PDF uploads.

### Backend (`backend/`)
- `backend/requirements.txt` — Python dependencies (FastAPI, Uvicorn, PyMuPDF, NLTK, spaCy, Transformers, Sentence-Transformers, scikit-learn, PyJWT, Passlib).
- `backend/.env.example` — Template for backend-only secrets (`SECRET_KEY`, `DATABASE_URL`, `HF_MODEL_NAME`). Never exposed to frontend.
- `backend/app/main.py` — FastAPI entry point, CORS configuration, startup DB initialization, router registration.
- `backend/app/core/config.py` — Loads environment variables, file size limits, upload/data directory paths.
- `backend/app/core/security.py` — Password hashing (`bcrypt`) and JWT token signing/verification dependency (`get_current_user`).
- `backend/app/db/database.py` — SQLite connection helper and table creation script.
- `backend/app/schemas/` — Pydantic schemas (`auth.py`, `document.py`, `question.py`, `quiz.py`, `analytics.py`) for strict request/response validation.
- `backend/app/api/routes/` — Modular REST endpoints:
  - `auth.py` — `/api/auth/register`, `/api/auth/login`, `/api/auth/me`
  - `documents.py` — `/api/documents/upload`, `/api/documents`, `/api/documents/{id}`
  - `questions.py` — `/api/questions/generate`, `/api/questions/sets`, `/api/questions/sets/{id}`
  - `quizzes.py` — `/api/quizzes/start`, `/api/quizzes/{attempt_id}/submit`, `/api/quizzes/history`
  - `analytics.py` — `/api/analytics/summary`, `/api/analytics/performance`
  - `users.py` — `/api/users/profile`, `/api/users/password`
- `backend/app/services/` — Core business & AI/NLP logic:
  - `pdf_service.py` — PyMuPDF validation & text extraction.
  - `nlp_preprocessor.py` — NLTK, spaCy NER, and TF-IDF keyword/sentence scoring.
  - `question_generator.py` — Hugging Face Transformers QG + MCQ/Fill-Blank/Short-Answer builders.
  - `answer_evaluator.py` — Exact + Sentence Transformer Cosine Similarity grading.
  - `analytics_service.py` — Real SQLite performance & accuracy aggregations.
- `backend/data/` — Stores `quizgenius.db` SQLite database.
- `backend/uploads/` — Stores validated uploaded PDFs safely on disk.
- `backend/tests/` — Automated pytest tests for API routes, PDF extraction, and NLP grading.

### Frontend (`frontend/`)
- `frontend/package.json` — React, Vite, Tailwind CSS, Lucide React, Framer Motion, Recharts, Axios, React Router DOM.
- `frontend/tailwind.config.js` — Custom theme colors, fonts, shadows, and animations matching `DESIGN_SYSTEM.md`.
- `frontend/index.html` — Root HTML document and Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`).
- `frontend/src/main.jsx` — React DOM entry point.
- `frontend/src/App.jsx` — Route definitions (public landing/auth routes + protected dashboard routes).
- `frontend/src/styles/index.css` — Tailwind directives and reusable utility classes/tokens.
- `frontend/src/api/client.js` — Centralized Axios instance attaching JWT tokens and normalizing API errors.
- `frontend/src/api/` — Modular API wrappers (`authApi.js`, `documentsApi.js`, `questionsApi.js`, `quizzesApi.js`, `analyticsApi.js`).
- `frontend/src/context/AuthContext.jsx` — Manages authenticated user session, login, logout, and loading state.
- `frontend/src/hooks/` — Custom hooks (`useQuizTimer.js`, `useToast.js`).
- `frontend/src/components/common/` — Reusable UI primitives (`Button.jsx`, `Card.jsx`, `Badge.jsx`, `Modal.jsx`, `Spinner.jsx`, `Alert.jsx`, `EmptyState.jsx`).
- `frontend/src/components/layout/` — `AppLayout.jsx`, `Sidebar.jsx`, `Topbar.jsx`, `ProtectedRoute.jsx`.
- `frontend/src/components/pdf/` — `PdfDropzone.jsx`, `DocumentCard.jsx`, `KeywordChips.jsx`.
- `frontend/src/components/quiz/` — `QuestionCard.jsx`, `QuizTimer.jsx`, `QuestionProgress.jsx`, `AnswerFeedbackCard.jsx`.
- `frontend/src/components/charts/` — Recharts wrappers (`AccuracyTrendChart.jsx`, `TopicMasteryChart.jsx`, `DifficultyBreakdownChart.jsx`).
- `frontend/src/pages/` — The 10 main application pages:
  - `LandingPage.jsx`
  - `LoginPage.jsx` & `RegisterPage.jsx`
  - `DashboardPage.jsx`
  - `DocumentsPage.jsx`
  - `GenerateQuestionsPage.jsx`
  - `QuizConfigPage.jsx`
  - `TakeQuizPage.jsx`
  - `ResultsAnalyticsPage.jsx`
  - `HistoryPage.jsx`
  - `ProfileSettingsPage.jsx`
- `frontend/src/utils/` — Formatters (`formatDate.js`, `formatDuration.js`, `validators.js`).
