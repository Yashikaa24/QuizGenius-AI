import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, Infinity as InfinityIcon, Layers, PlayCircle, Sparkles } from 'lucide-react';
import { questionsApi } from '../api/questionsApi';
import { quizzesApi } from '../api/quizzesApi';
import { extractApiErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import { formatDifficulty, formatQuestionType } from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Badge, difficultyBadgeVariant } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { PageLoader } from '../components/common/Spinner';

const TIME_PRESETS = [
  { minutes: 5, label: '5 min', sub: 'Quick sprint' },
  { minutes: 10, label: '10 min', sub: 'Standard pace' },
  { minutes: 15, label: '15 min', sub: 'Deep focus' },
  { minutes: 30, label: '30 min', sub: 'Extended exam' },
  { minutes: 0, label: 'Untimed', sub: 'No countdown' },
];

export function QuizConfigPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [questionSets, setQuestionSets] = useState([]);
  const [selectedSetId, setSelectedSetId] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);

  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState('');

  const loadSets = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const sets = await questionsApi.listSets();
      setQuestionSets(sets);
      const paramSetId = searchParams.get('setId');
      if (paramSetId && sets.some((s) => String(s.id) === paramSetId)) {
        setSelectedSetId(paramSetId);
      } else if (sets.length > 0) {
        setSelectedSetId(String(sets[0].id));
      }
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load question sets.'));
    } finally {
      setIsLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadSets();
  }, [loadSets]);

  const selectedSet = questionSets.find((s) => String(s.id) === selectedSetId);

  const handleStartQuiz = async (e) => {
    e.preventDefault();
    if (!selectedSetId) return;

    setIsStarting(true);
    setError('');
    try {
      const started = await quizzesApi.start({
        question_set_id: Number(selectedSetId),
        title: customTitle.trim() || null,
        time_limit_minutes: Number(timeLimitMinutes),
      });
      toast.info('Quiz started!', timeLimitMinutes > 0 ? `${timeLimitMinutes} minute timer active.` : 'Untimed mode active.');
      navigate(`/quiz/${started.attempt_id}`, {
        state: { initialAttempt: started },
      });
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Could not start quiz attempt.');
      setError(msg);
      toast.error('Start failed', msg);
    } finally {
      setIsStarting(false);
    }
  };

  if (isLoading) {
    return <PageLoader message="Loading your generated question sets..." />;
  }

  if (questionSets.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No question sets available yet"
        description="Generate a question set from one of your uploaded PDFs before configuring a quiz."
        action={
          <Button onClick={() => navigate('/generate')}>
            <Sparkles className="w-4 h-4" />
            Generate Question Set
          </Button>
        }
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <PlayCircle className="w-5 h-5 text-indigo-600" />
            Configure Your Smart Quiz
          </CardTitle>
          <CardDescription>
            Select a saved question set and set your countdown timer before starting
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleStartQuiz} className="space-y-6">
            {error && (
              <Alert variant="error" title="Could not launch quiz">
                {error}
              </Alert>
            )}

            <div>
              <label htmlFor="quiz-set" className="block text-sm font-semibold text-slate-800 mb-2">
                Select Question Set
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {questionSets.map((qs) => {
                  const active = String(qs.id) === selectedSetId;
                  return (
                    <button
                      key={qs.id}
                      type="button"
                      onClick={() => setSelectedSetId(String(qs.id))}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-indigo-50/90 border-indigo-500 ring-2 ring-indigo-500/15'
                          : 'bg-white border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <Badge variant={difficultyBadgeVariant(qs.difficulty)}>
                          {formatDifficulty(qs.difficulty)}
                        </Badge>
                        <span className="font-mono text-xs font-bold text-slate-600">
                          {qs.question_count} Qs
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 line-clamp-1">{qs.title}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{qs.document_filename}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedSet && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-700">Included formats:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedSet.question_types || []).map((qt) => (
                      <Badge key={qt} variant="indigo">
                        {formatQuestionType(qt)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  Max Score: {selectedSet.question_count} pts
                </span>
              </div>
            )}

            <div>
              <label htmlFor="quiz-title" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Attempt Title <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="quiz-title"
                type="text"
                maxLength={120}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={selectedSet ? selectedSet.title : 'Custom quiz title'}
                className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
              />
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-800 mb-2">
                Timer Configuration
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {TIME_PRESETS.map((preset) => {
                  const selected = Number(timeLimitMinutes) === preset.minutes;
                  return (
                    <button
                      key={preset.minutes}
                      type="button"
                      onClick={() => setTimeLimitMinutes(preset.minutes)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        selected
                          ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/15'
                          : 'bg-white border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 text-sm font-bold text-slate-900">
                        {preset.minutes === 0 ? (
                          <InfinityIcon className="w-4 h-4 text-indigo-600" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        )}
                        <span>{preset.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{preset.sub}</p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-3">
                <label htmlFor="custom-mins" className="text-xs font-medium text-slate-600">
                  Or custom minutes (0–180):
                </label>
                <input
                  id="custom-mins"
                  type="number"
                  min={0}
                  max={180}
                  value={timeLimitMinutes}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(180, Number(e.target.value) || 0));
                    setTimeLimitMinutes(val);
                  }}
                  className="w-24 rounded-xl border-slate-200 text-sm font-mono py-1.5 px-3"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <Button variant="secondary" onClick={() => navigate('/generate')}>
                Back to Generator
              </Button>
              <Button type="submit" size="lg" isLoading={isStarting}>
                <PlayCircle className="w-4 h-4" />
                Start Quiz Now
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
