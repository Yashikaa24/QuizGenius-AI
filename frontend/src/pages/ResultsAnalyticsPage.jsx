import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  PlayCircle,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi';
import { quizzesApi } from '../api/quizzesApi';
import { extractApiErrorMessage } from '../api/client';
import {
  formatDateTime,
  formatDifficulty,
  formatDurationHuman,
} from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Badge, difficultyBadgeVariant } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { PageLoader } from '../components/common/Spinner';
import { AccuracyTrendChart } from '../components/charts/AccuracyTrendChart';
import {
  DifficultyBreakdownChart,
  QuestionTypeBreakdownChart,
} from '../components/charts/DifficultyBreakdownChart';
import { TopicMasteryChart } from '../components/charts/TopicMasteryChart';
import { AnswerFeedbackCard } from '../components/quiz/AnswerFeedbackCard';

function AttemptResultsView({ attemptId }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState(() => location.state?.initialResults || null);
  const [isLoading, setIsLoading] = useState(() => !location.state?.initialResults);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    const initial = location.state?.initialResults;
    if (initial && String(initial.id) === String(attemptId) && initial.status === 'completed') {
      setAttempt(initial);
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);
    setError('');
    quizzesApi
      .getAttempt(attemptId)
      .then((res) => {
        if (!active) return;
        if (res.status === 'in_progress') {
          navigate(`/quiz/${attemptId}`, { replace: true, state: { initialAttempt: res } });
          return;
        }
        setAttempt(res);
      })
      .catch((err) => {
        if (active) setError(extractApiErrorMessage(err, 'Failed to load quiz results.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attemptId, location.state, navigate]);

  const filteredResults = useMemo(() => {
    const items = attempt?.results || [];
    if (filter === 'correct') return items.filter((r) => r.is_correct || r.points_earned >= 0.99);
    if (filter === 'review') return items.filter((r) => !r.is_correct && r.points_earned < 0.99);
    return items;
  }, [attempt, filter]);

  if (isLoading) {
    return <PageLoader message="Loading graded quiz results..." />;
  }

  if (error || !attempt) {
    return (
      <Alert
        variant="error"
        title="Unable to load results"
        action={
          <Button variant="secondary" size="sm" onClick={() => navigate('/history')}>
            Back to History
          </Button>
        }
      >
        {error || 'Quiz attempt not found.'}
      </Alert>
    );
  }

  const accuracy = Number(attempt.accuracy_pct || 0);
  const toneClass =
    accuracy >= 75
      ? 'text-emerald-600 bg-emerald-50 border-emerald-200'
      : accuracy >= 50
      ? 'text-amber-600 bg-amber-50 border-amber-200'
      : 'text-red-600 bg-red-50 border-red-200';

  const correctCount = (attempt.results || []).filter(
    (r) => r.is_correct || r.points_earned >= 0.99
  ).length;
  const reviewCount = (attempt.results || []).length - correctCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/history">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4" />
            Back to History
          </Button>
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/analytics">
            <Button variant="secondary" size="sm">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Overall Analytics
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => navigate(`/quiz/new?setId=${attempt.question_set_id}`)}
          >
            <RotateCcw className="w-4 h-4" />
            Retake Set
          </Button>
        </div>
      </div>

      {/* Results Hero Summary */}
      <div className="surface-card p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={difficultyBadgeVariant(attempt.difficulty)}>
                {formatDifficulty(attempt.difficulty)}
              </Badge>
              <Badge variant="emerald">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Completed
              </Badge>
              <span className="text-xs text-slate-500">
                {formatDateTime(attempt.completed_at || attempt.started_at)}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {attempt.title}
            </h2>
            <p className="text-sm text-slate-600">
              Source PDF: <span className="font-semibold text-slate-800">{attempt.document_filename}</span>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
            <div className={`p-4 rounded-2xl border text-center ${toneClass}`}>
              <span className="text-[11px] font-bold uppercase tracking-wider block opacity-80">
                Accuracy
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums mt-1 block">
                {accuracy.toFixed(1)}%
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Score
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1 block">
                {attempt.score}/{attempt.max_score}
              </span>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Time
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1 block">
                {formatDurationHuman(attempt.time_taken_seconds)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">
          Question-by-Question Breakdown
        </h3>
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 gap-1">
          {[
            { id: 'all', label: `All (${(attempt.results || []).length})` },
            { id: 'correct', label: `Correct (${correctCount})` },
            { id: 'review', label: `Needs Review (${reviewCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filter === tab.id
                  ? 'brand-gradient text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredResults.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No questions in this filter"
          description="Switch filter tabs above to inspect the rest of your answers."
        />
      ) : (
        <div className="space-y-4">
          {filteredResults.map((item, idx) => (
            <AnswerFeedbackCard key={item.question_id} item={item} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}

function OverallAnalyticsView() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await analyticsApi.getOverview();
      setOverview(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load analytics data.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (isLoading) {
    return <PageLoader message="Calculating SQLite analytics..." />;
  }

  if (error) {
    return (
      <Alert
        variant="error"
        title="Could not load analytics"
        action={
          <Button variant="secondary" size="sm" onClick={loadAnalytics}>
            Retry
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  const hasQuizzes = (overview?.total_quizzes_taken || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {[
          {
            label: 'Total Quizzes Taken',
            value: overview?.total_quizzes_taken ?? 0,
            sub: `${overview?.total_question_sets ?? 0} question sets created`,
            Icon: Layers,
            tone: 'bg-indigo-50 text-indigo-600 border-indigo-100',
          },
          {
            label: 'Average Accuracy',
            value: `${Number(overview?.average_accuracy ?? 0).toFixed(1)}%`,
            sub: 'Across completed attempts',
            Icon: TrendingUp,
            tone: 'bg-violet-50 text-violet-600 border-violet-100',
          },
          {
            label: 'Best Quiz Accuracy',
            value: `${Number(overview?.best_accuracy ?? 0).toFixed(1)}%`,
            sub: 'Personal peak score',
            Icon: Award,
            tone: 'bg-emerald-50 text-emerald-600 border-emerald-100',
          },
          {
            label: 'Total Practice Time',
            value: formatDurationHuman(overview?.total_time_spent_seconds ?? 0),
            sub: `${overview?.total_questions_generated ?? 0} AI questions generated`,
            Icon: Clock,
            tone: 'bg-amber-50 text-amber-600 border-amber-100',
          },
        ].map(({ label, value, sub, Icon, tone }) => (
          <div key={label} className="surface-card p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <p className="text-3xl font-extrabold text-slate-900 tabular-nums mt-2">{value}</p>
              <p className="text-xs text-slate-500 mt-1.5">{sub}</p>
            </div>
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${tone}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {!hasQuizzes ? (
        <EmptyState
          icon={BarChart3}
          title="No completed quiz analytics yet"
          description="Complete at least one quiz to unlock your real-time accuracy trend, document mastery breakdown, and question-type insights."
          action={
            <Button onClick={() => navigate('/quiz/new')}>
              <PlayCircle className="w-4 h-4" />
              Take Your First Quiz
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Accuracy Progression</CardTitle>
                <CardDescription>Accuracy percentage across your completed quiz attempts</CardDescription>
              </CardHeader>
              <CardContent>
                <AccuracyTrendChart data={overview.accuracy_trend} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Mastery by PDF Document</CardTitle>
                <CardDescription>Average accuracy grouped by source study document</CardDescription>
              </CardHeader>
              <CardContent>
                <TopicMasteryChart data={overview.document_mastery} />
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Accuracy by Difficulty</CardTitle>
                <CardDescription>Compare performance across Easy, Medium, and Hard quizzes</CardDescription>
              </CardHeader>
              <CardContent>
                <DifficultyBreakdownChart data={overview.difficulty_breakdown} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Score by Question Format</CardTitle>
                <CardDescription>Multiple Choice vs Fill-in-the-Blank vs Short Answer</CardDescription>
              </CardHeader>
              <CardContent>
                <QuestionTypeBreakdownChart data={overview.question_type_breakdown} />
              </CardContent>
            </Card>
          </div>

          {/* Document Mastery Table */}
          {(overview.document_mastery || []).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  Document Mastery Breakdown
                </CardTitle>
                <CardDescription>Detailed summary per uploaded PDF</CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Document</th>
                      <th className="py-3 px-4">Attempts</th>
                      <th className="py-3 px-4">Avg Accuracy</th>
                      <th className="py-3 pl-4 text-right">Last Practiced</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.document_mastery.map((item) => (
                      <tr key={item.document_id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-semibold text-slate-900">{item.filename}</td>
                        <td className="py-3 px-4 font-mono text-slate-700">{item.attempts}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full font-mono text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {Number(item.avg_accuracy).toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 pl-4 text-right text-xs text-slate-500">
                          {formatDateTime(item.last_practiced_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

export function ResultsAnalyticsPage() {
  const { attemptId } = useParams();
  if (attemptId) {
    return <AttemptResultsView attemptId={attemptId} />;
  }
  return <OverallAnalyticsView />;
}
