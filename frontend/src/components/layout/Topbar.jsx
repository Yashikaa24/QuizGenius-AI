import { Link, useLocation } from 'react-router-dom';
import { Menu, Sparkles, UploadCloud } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const ROUTE_TITLES = [
  { prefix: '/dashboard', title: 'Dashboard', subtitle: 'Your AI study & quiz overview' },
  { prefix: '/documents', title: 'PDF Library', subtitle: 'Upload study materials & inspect NLP keywords' },
  { prefix: '/generate', title: 'AI Question Generator', subtitle: 'Create difficulty-aware questions from PDFs' },
  { prefix: '/quiz/new', title: 'Configure Quiz', subtitle: 'Set time limits and launch a quiz' },
  { prefix: '/quiz/', title: 'Active Quiz', subtitle: 'Stay focused — your answers are saved on submit' },
  { prefix: '/results/', title: 'Quiz Results', subtitle: 'Automated grading & semantic similarity feedback' },
  { prefix: '/analytics', title: 'Performance Analytics', subtitle: 'Real SQLite accuracy trends & mastery metrics' },
  { prefix: '/history', title: 'Quiz History', subtitle: 'Review past attempts or resume active sessions' },
  { prefix: '/profile', title: 'Profile & Settings', subtitle: 'Manage your account details and password' },
];

export function Topbar({ onOpenMobileNav }) {
  const { user } = useAuth();
  const location = useLocation();

  const meta = ROUTE_TITLES.find((item) => location.pathname.startsWith(item.prefix)) || {
    title: 'QuizGenius AI',
    subtitle: 'Smart Quiz & NLP Platform',
  };

  const initials = (user?.full_name || 'QG')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
            {meta.title}
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 truncate">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <Link
          to="/documents"
          className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/40 transition-all"
        >
          <UploadCloud className="w-4 h-4 text-indigo-600" />
          Upload PDF
        </Link>
        <Link
          to="/generate"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold brand-gradient text-white shadow-xs hover:shadow-sm transition-all"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden xs:inline">Generate Quiz</span>
          <span className="xs:hidden">Generate</span>
        </Link>
        <Link
          to="/profile"
          className="ml-1 w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center justify-center text-xs font-bold hover:bg-indigo-200 transition-colors"
          title={user?.full_name || 'Account settings'}
        >
          {initials}
        </Link>
      </div>
    </header>
  );
}
