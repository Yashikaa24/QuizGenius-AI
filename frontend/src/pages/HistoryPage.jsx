import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock3, PlayCircle, Search } from 'lucide-react';
import { quizzesApi } from '../api/quizzesApi';
import { extractApiErrorMessage } from '../api/client';
import { formatDateTime, formatDifficulty, formatDurationHuman } from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Badge, difficultyBadgeVariant } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { PageLoader } from '../components/common/Spinner';

export function HistoryPage() {
  const navigate = useNavigate();

  const [attempts, setAttempts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');

  const fetchHistory = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const list = await quizzesApi.listHistory();
      setAttempts(list);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load quiz history.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false;
      if (q) {
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchDoc = item.document_filename.toLowerCase().includes(q);
        if (!matchTitle && !matchDoc) return false;
      }
      return true;
    });
  }, [attempts, search, statusFilter, difficultyFilter]);

  if (isLoading) {
    return <PageLoader message="Loading your quiz history..." />;
  }

  return (
    <div className="space-y-6">
      {error && (
        <Alert
          variant="error"
          title="Could not load history"
          action={
            <Button variant="secondary" size="sm" onClick={fetchHistory}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Filter Bar */}
      <div className="surface-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by quiz title or PDF filename..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border-slate-200 bg-slate-50/70 text-sm py-2 px-3"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="in_progress">In Progress</option>
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="rounded-xl border-slate-200 bg-slate-50/70 text-sm py-2 px-3"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <Button size="sm" onClick={() => navigate('/quiz/new')}>
            <PlayCircle className="w-4 h-4" />
            New Quiz
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Clock3}
          title={attempts.length === 0 ? 'No quiz attempts yet' : 'No matching quiz attempts'}
          description={
            attempts.length === 0
              ? 'Launch a quiz from your generated question sets to build your study history.'
              : 'Try clearing or adjusting your search filters.'
          }
          action={
            attempts.length === 0 ? (
              <Button onClick={() => navigate('/quiz/new')}>Start a Quiz</Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setDifficultyFilter('all');
                }}
              >
                Reset Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Quiz & Source PDF</th>
                  <th className="py-3.5 px-4">Difficulty</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Score</th>
                  <th className="py-3.5 px-4">Duration</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const completed = item.status === 'completed';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.document_filename}</p>
                      </td>
                      <td className="py-4 px-4">
                        <Badge variant={difficultyBadgeVariant(item.difficulty)}>
                          {formatDifficulty(item.difficulty)}
                        </Badge>
                      </td>
                      <td className="py-4 px-4">
                        <Badge variant={completed ? 'emerald' : 'indigo'}>
                          {completed ? 'Completed' : 'In Progress'}
                        </Badge>
                      </td>
                      <td className="py-4 px-4 font-mono">
                        {completed ? (
                          <div>
                            <span className="font-bold text-slate-900">
                              {Number(item.accuracy_pct).toFixed(1)}%
                            </span>
                            <span className="text-xs text-slate-500 ml-1.5">
                              ({item.score}/{item.max_score})
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs text-slate-600">
                        {completed
                          ? formatDurationHuman(item.time_taken_seconds)
                          : item.time_limit_seconds > 0
                          ? `${Math.round(item.time_limit_seconds / 60)}m limit`
                          : 'Untimed'}
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-500">
                        {formatDateTime(item.completed_at || item.started_at)}
                      </td>
                      <td className="py-4 px-5 text-right">
                        <Button
                          size="sm"
                          variant={completed ? 'secondary' : 'primary'}
                          onClick={() =>
                            navigate(completed ? `/results/${item.id}` : `/quiz/${item.id}`)
                          }
                        >
                          {completed ? 'View Results' : 'Resume'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
