import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Clock,
  FileText,
  Layers,
  PlayCircle,
  Sparkles,
  TrendingUp,
  UploadCloud,
} from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi';
import { documentsApi } from '../api/documentsApi';
import { questionsApi } from '../api/questionsApi';
import { extractApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDifficulty, formatDurationHuman } from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Badge, difficultyBadgeVariant } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { SkeletonBlock } from '../components/common/Spinner';
import { AccuracyTrendChart } from '../components/charts/AccuracyTrendChart';

const CONTAINER_VARIANTS = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.22 } },
};

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [questionSets, setQuestionSets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [overviewRes, docsRes, setsRes] = await Promise.all([
        analyticsApi.getOverview(),
        documentsApi.list(),
        questionsApi.listSets(),
      ]);
      setOverview(overviewRes);
      setDocuments(docsRes);
      setQuestionSets(setsRes);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load dashboard metrics.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonBlock key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SkeletonBlock className="lg:col-span-7 h-80 rounded-2xl" />
          <SkeletonBlock className="lg:col-span-5 h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Uploaded PDFs',
      value: overview?.total_documents ?? documents.length,
      sub: 'Indexed for NLP extraction',
      Icon: FileText,
      tone: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      label: 'Question Sets',
      value: overview?.total_question_sets ?? questionSets.length,
      sub: `${overview?.total_questions_generated ?? 0} total AI questions`,
      Icon: Layers,
      tone: 'bg-violet-50 text-violet-600 border-violet-100',
    },
    {
      label: 'Quizzes Completed',
      value: overview?.total_quizzes_taken ?? 0,
      sub: `${formatDurationHuman(overview?.total_time_spent_seconds ?? 0)} study time`,
      Icon: Clock,
      tone: 'bg-amber-50 text-amber-600 border-amber-100',
    },
    {
      label: 'Average Accuracy',
      value: `${Number(overview?.average_accuracy ?? 0).toFixed(1)}%`,
      sub: `Best score: ${Number(overview?.best_accuracy ?? 0).toFixed(1)}%`,
      Icon: Award,
      tone: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
  ];

  const recentAttempts = overview?.recent_attempts || [];

  return (
    <motion.div
      variants={CONTAINER_VARIANTS}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {error && (
        <Alert
          variant="error"
          title="Could not load full dashboard data"
          action={
            <Button variant="secondary" size="sm" onClick={loadDashboard}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Welcome Banner */}
      <motion.div
        variants={ITEM_VARIANTS}
        className="surface-card p-6 sm:p-7 relative overflow-hidden"
      >
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full ai-glow blur-2xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Welcome back, {user?.full_name}
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Ready to sharpen your mastery?
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Upload study PDFs, generate difficulty-calibrated questions with Transformers, and track real performance across topics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link to="/documents">
              <Button variant="secondary">
                <UploadCloud className="w-4 h-4 text-indigo-600" />
                Upload PDF
              </Button>
            </Link>
            <Link to={questionSets.length > 0 ? '/quiz/new' : '/generate'}>
              <Button>
                {questionSets.length > 0 ? (
                  <>
                    <PlayCircle className="w-4 h-4" />
                    Start Quiz
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Questions
                  </>
                )}
              </Button>
            </Link>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {kpis.map(({ label, value, sub, Icon, tone }) => (
          <motion.div key={label} variants={ITEM_VARIANTS} className="surface-card-hover p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
                <p className="text-3xl font-extrabold text-slate-900 tabular-nums mt-2">{value}</p>
                <p className="text-xs text-slate-500 mt-1.5">{sub}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${tone}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Charts + Quick Start Sets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <motion.div variants={ITEM_VARIANTS} className="lg:col-span-7">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-600" />
                  Accuracy Trend
                </CardTitle>
                <CardDescription>Real quiz accuracy over your completed attempts</CardDescription>
              </div>
              <Link to="/analytics">
                <Button variant="ghost" size="sm">
                  Full Analytics
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <AccuracyTrendChart data={overview?.accuracy_trend || []} height={260} />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={ITEM_VARIANTS} className="lg:col-span-5">
          <Card className="h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  Ready Question Sets
                </CardTitle>
                <CardDescription>Launch a timed quiz from your generated sets</CardDescription>
              </div>
              <Link to="/generate">
                <Button variant="ghost" size="sm">
                  New Set
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="flex-1">
              {questionSets.length === 0 ? (
                <div className="h-full min-h-[210px] flex flex-col items-center justify-center text-center p-4 rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
                  <BookOpen className="w-8 h-8 text-indigo-400 mb-2" />
                  <p className="text-sm font-semibold text-slate-800">No question sets yet</p>
                  <p className="text-xs text-slate-500 mt-1 mb-3">
                    Upload a PDF and generate your first AI quiz set.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => navigate(documents.length > 0 ? '/generate' : '/documents')}
                  >
                    {documents.length > 0 ? 'Generate Questions' : 'Upload First PDF'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {questionSets.slice(0, 4).map((qs) => (
                    <div
                      key={qs.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{qs.title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge variant={difficultyBadgeVariant(qs.difficulty)}>
                            {formatDifficulty(qs.difficulty)}
                          </Badge>
                          <span className="text-xs text-slate-500 font-mono">
                            {qs.question_count} Qs
                          </span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/quiz/new?setId=${qs.id}`)}
                      >
                        <PlayCircle className="w-3.5 h-3.5 text-indigo-600" />
                        Quiz
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Recent Attempts & Recent Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <motion.div variants={ITEM_VARIANTS} className="lg:col-span-7">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-indigo-600" />
                  Recent Quiz Attempts
                </CardTitle>
                <CardDescription>Click any attempt to inspect graded answers or resume</CardDescription>
              </div>
              <Link to="/history">
                <Button variant="ghost" size="sm">
                  View All
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {recentAttempts.length === 0 ? (
                <EmptyState
                  icon={PlayCircle}
                  title="No quiz attempts recorded yet"
                  description="Start a quiz from any generated question set to see real scores and semantic feedback here."
                  className="border-none shadow-none py-8"
                  action={
                    <Button size="sm" onClick={() => navigate('/quiz/new')}>
                      Configure a Quiz
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {recentAttempts.slice(0, 5).map((attempt) => {
                    const completed = attempt.status === 'completed';
                    return (
                      <button
                        key={attempt.id}
                        type="button"
                        onClick={() =>
                          navigate(completed ? `/results/${attempt.id}` : `/quiz/${attempt.id}`)
                        }
                        className="w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-white hover:border-indigo-200 hover:shadow-2xs transition-all"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{attempt.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {attempt.document_filename} • {formatDate(attempt.started_at)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {completed ? (
                            <span
                              className={`px-2.5 py-1 rounded-full font-mono text-xs font-bold border ${
                                attempt.accuracy_pct >= 75
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : attempt.accuracy_pct >= 50
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-red-50 text-red-700 border-red-200'
                              }`}
                            >
                              {Number(attempt.accuracy_pct).toFixed(1)}%
                            </span>
                          ) : (
                            <Badge variant="indigo">In Progress</Badge>
                          )}
                          <ArrowRight className="w-4 h-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={ITEM_VARIANTS} className="lg:col-span-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  Recent PDFs
                </CardTitle>
                <CardDescription>Your uploaded study materials</CardDescription>
              </div>
              <Link to="/documents">
                <Button variant="ghost" size="sm">
                  Manage PDFs
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <EmptyState
                  icon={UploadCloud}
                  title="No PDFs uploaded yet"
                  description="Upload your first PDF lecture note or study guide to extract keywords."
                  className="border-none shadow-none py-8"
                  action={
                    <Button size="sm" onClick={() => navigate('/documents')}>
                      Upload PDF
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {documents.slice(0, 4).map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {doc.original_filename}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono">
                          {doc.page_count}p • {Number(doc.word_count || 0).toLocaleString()} words
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/generate?documentId=${doc.id}`)}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                        Generate
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
