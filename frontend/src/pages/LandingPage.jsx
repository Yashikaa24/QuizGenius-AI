import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Clock,
  FileText,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';

const FEATURES = [
  {
    icon: UploadCloud,
    title: 'Smart PDF Ingestion',
    description:
      'Upload lecture notes or textbooks. PyMuPDF extracts clean text while NLTK, spaCy NER, and TF-IDF rank key concepts automatically.',
  },
  {
    icon: BrainCircuit,
    title: 'Difficulty-Aware AI Questions',
    description:
      'Generate Easy, Medium, or Hard MCQs, Fill-in-the-Blank, and Short-Answer questions grounded directly in your uploaded study PDFs.',
  },
  {
    icon: Clock,
    title: 'Timed Smart Quiz Runner',
    description:
      'Practice under configurable countdown timers or untimed mode with instant question navigation, auto-submission, and resume support.',
  },
  {
    icon: BarChart3,
    title: 'Semantic Grading & Analytics',
    description:
      'Short answers are evaluated via Sentence Transformers cosine similarity with partial credit, explanations, and live SQLite mastery charts.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [health, setHealth] = useState({ checked: false, ok: false });

  useEffect(() => {
    let active = true;
    authApi
      .checkHealth()
      .then((res) => {
        if (active) setHealth({ checked: true, ok: res?.status === 'ok' });
      })
      .catch(() => {
        if (active) setHealth({ checked: true, ok: false });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen surface-wash flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl brand-gradient flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              QuizGenius <span className="text-indigo-600">AI</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {health.checked && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  health.ok
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    health.ok ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {health.ok ? 'FastAPI + SQLite Online' : 'Backend Offline'}
              </span>
            )}

            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm">
                  Open Dashboard
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    Get Started
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                NLP-Powered Study & Assessment Platform
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.1]">
                Turn any study PDF into{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  adaptive quizzes
                </span>{' '}
                in seconds.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                QuizGenius AI extracts key concepts using PyMuPDF, spaCy, and TF-IDF, generates
                multiple-choice, fill-in-the-blank, and short-answer questions via Hugging Face
                Transformers, and grades written answers semantically.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                  <Button size="lg">
                    {isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link to={isAuthenticated ? '/documents' : '/login'}>
                  <Button variant="secondary" size="lg">
                    {isAuthenticated ? 'Upload a PDF' : 'Sign In to Workspace'}
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Real SQLite persistence
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-500" />
                  JWT authenticated workspace
                </span>
                <span className="flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-violet-500" />
                  Source-grounded explanations
                </span>
              </div>
            </motion.div>

            {/* Pipeline Preview Card */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <div className="surface-card p-6 sm:p-7 space-y-5 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    End-to-End NLP Workflow
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Live Backend
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      step: '01',
                      title: 'PDF Text & Concept Extraction',
                      detail: 'PyMuPDF + NLTK + spaCy NER + TF-IDF ranking',
                    },
                    {
                      step: '02',
                      title: 'Transformer Question Generation',
                      detail: 'Easy, Medium & Hard MCQs, Blanks & Short Answers',
                    },
                    {
                      step: '03',
                      title: 'Timed Quiz & Semantic Grading',
                      detail: 'Sentence-Transformers cosine similarity scoring',
                    },
                    {
                      step: '04',
                      title: 'Mastery & Accuracy Analytics',
                      detail: 'Track score trends by document and difficulty',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-50/90 border border-slate-100"
                    >
                      <span className="w-8 h-8 rounded-lg brand-gradient text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {item.step}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map(({ icon: Icon, title, description }, index) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.05 * index }}
                className="surface-card-hover p-6 space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
