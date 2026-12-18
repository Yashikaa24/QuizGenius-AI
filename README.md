# QuizGenius AI 🚀

An AI-powered quiz generation and learning platform that helps students create quizzes from PDF documents, practice questions, and track their learning performance.

## 🌟 Features

- **PDF Upload:** Upload PDF documents for question generation.
- **AI Question Generation:** Generate questions from uploaded study material.
- **Quiz System:** Attempt quizzes with a timer.
- **Instant Evaluation:** Get feedback on submitted answers.
- **User Authentication:** Register and log in securely.
- **Performance Analytics:** Track quiz scores and learning progress.
- **Quiz History:** Review previous quiz attempts.
- **Dashboard:** Access learning activities from one place.

## 🛠️ Tech Stack

### Frontend
- React.js
- Vite
- Tailwind CSS
- Framer Motion

### Backend
- Python
- FastAPI
- SQLite

### Other Tools
- Git & GitHub
- REST API

## 📁 Project Structure

```text
QuizGenius-AI/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── styles/
│   ├── package.json
│   └── vite.config.js
│
└── docs/
```

## ⚙️ Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/Yashikaa24/QuizGenius-AI.git
cd QuizGenius-AI
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate virtual environment:

**Windows PowerShell**
```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your environment file by copying `.env.example` to `.env` and configure the required values.

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend API documentation:

http://127.0.0.1:8000/docs

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

http://localhost:5173/

## 📊 Project Goals

QuizGenius AI aims to make learning easier by converting study materials into interactive quizzes and providing useful performance insights.

## 🔮 Future Improvements

- Advanced AI-based question generation.
- More question types.
- Improved personalized learning recommendations.
- Cloud deployment.

## 👩‍💻 Developer

**Yashika Singh**

B.Tech CSE (AI & ML)

## 📄 License

This project is developed for educational purposes.
