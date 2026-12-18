import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Send } from 'lucide-react';
import { quizzesApi } from '../api/quizzesApi';
import { extractApiErrorMessage } from '../api/client';
import { useQuizTimer } from '../hooks/useQuizTimer';
import { useToast } from '../hooks/useToast';
import { formatDifficulty } from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Badge, difficultyBadgeVariant } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { PageLoader } from '../components/common/Spinner';
import { QuestionCard } from '../components/quiz/QuestionCard';
import { QuestionProgress } from '../components/quiz/QuestionProgress';
import { QuizTimer } from '../components/quiz/QuizTimer';

export function TakeQuizPage() {
  const { attemptId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const draftKey = `quizgenius_draft_${attemptId}`;

  const [attempt, setAttempt] = useState(() => location.state?.initialAttempt || null);
  const [isLoading, setIsLoading] = useState(() => !location.state?.initialAttempt);
  const [loadError, setLoadError] = useState('');

  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState(() => {
    try {
      const saved = sessionStorage.getItem(draftKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittingRef = useRef(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(answers));
    } catch {
      // ignore storage quota issues
    }
  }, [answers, draftKey]);

  useEffect(() => {
    let active = true;
    const existing = location.state?.initialAttempt;
    if (existing && String(existing.attempt_id ?? existing.id) === String(attemptId)) {
      if (existing.status === 'completed') {
        navigate(`/results/${attemptId}`, { replace: true });
        return undefined;
      }
      setAttempt(existing);
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);
    setLoadError('');
    quizzesApi
      .getAttempt(attemptId)
      .then((res) => {
        if (!active) return;
        if (res.status === 'completed') {
          navigate(`/results/${attemptId}`, { replace: true, state: { initialResults: res } });
          return;
        }
        setAttempt(res);
      })
      .catch((err) => {
        if (active) setLoadError(extractApiErrorMessage(err, 'Unable to load quiz attempt.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attemptId, location.state, navigate]);

  const executeSubmit = useCallback(
    async (elapsedOverride, isAutoExpire = false) => {
      if (submittingRef.current || !attempt) return;
      submittingRef.current = true;
      setIsSubmitting(true);
      setConfirmOpen(false);
      setSubmitError('');

      const questions = attempt.questions || [];
      const payloadAnswers = questions.map((q) => ({
        question_id: q.id,
        user_answer: answersRef.current[q.id] || '',
      }));

      try {
        const graded = await quizzesApi.submit(attemptId, {
          answers: payloadAnswers,
          client_time_taken_seconds: elapsedOverride,
        });
        try {
          sessionStorage.removeItem(draftKey);
        } catch {
          // ignore
        }
        if (isAutoExpire) {
          toast.info('Time expired', 'Your quiz was automatically submitted and graded.');
        } else {
          toast.success('Quiz submitted!', `Final accuracy: ${Number(graded.accuracy_pct).toFixed(1)}%`);
        }
        navigate(`/results/${attemptId}`, {
          replace: true,
          state: { initialResults: graded },
        });
      } catch (err) {
        submittingRef.current = false;
        const msg = extractApiErrorMessage(err, 'Failed to submit quiz.');
        setSubmitError(msg);
        toast.error('Submission failed', msg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [attempt, attemptId, draftKey, navigate, toast]
  );

  const timer = useQuizTimer({
    timeLimitSeconds: attempt?.time_limit_seconds || 0,
    startedAt: attempt?.started_at,
    active: Boolean(attempt && attempt.status === 'in_progress' && !isLoading),
    onExpire: () => {
      executeSubmit(attempt?.time_limit_seconds || 0, true);
    },
  });

  if (isLoading) {
    return <PageLoader message="Preparing your quiz..." />;
  }

  if (loadError || !attempt) {
    return (
      <Alert
        variant="error"
        title="Could not open quiz"
        action={
          <Button variant="secondary" size="sm" onClick={() => navigate('/quiz/new')}>
            Back to Quiz Setup
          </Button>
        }
      >
        {loadError || 'Quiz attempt not found.'}
      </Alert>
    );
  }

  const questions = attempt.questions || [];
  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => (answers[q.id] || '').trim().length > 0).length;
  const unansweredCount = questions.length - answeredCount;

  const goToQuestion = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= questions.length || nextIdx === currentIndex) return;
    setDirection(nextIdx > currentIndex ? 1 : -1);
    setCurrentIndex(nextIdx);
  };

  const handleSubmitClick = () => {
    if (unansweredCount > 0) {
      setConfirmOpen(true);
    } else {
      executeSubmit(timer.elapsedSeconds, false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Sticky Quiz Header */}
      <div className="surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={difficultyBadgeVariant(attempt.difficulty)}>
              {formatDifficulty(attempt.difficulty)}
            </Badge>
            <span className="text-xs font-mono text-slate-500">
              Attempt #{attempt.attempt_id ?? attempt.id}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate mt-1">
            {attempt.title}
          </h2>
        </div>

        <QuizTimer
          isTimed={timer.isTimed}
          remainingSeconds={timer.remainingSeconds}
          elapsedSeconds={timer.elapsedSeconds}
          progressPct={timer.progressPct}
          isUrgent={timer.isUrgent}
          isCritical={timer.isCritical}
        />
      </div>

      {submitError && (
        <Alert variant="error" title="Submission issue">
          {submitError}
        </Alert>
      )}

      <QuestionProgress
        questions={questions}
        currentIndex={currentIndex}
        answers={answers}
        onSelectIndex={goToQuestion}
      />

      {/* Animated Question Card */}
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={currentQuestion?.id}
          custom={direction}
          initial={{ opacity: 0, x: direction > 0 ? 22 : -22 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction > 0 ? -22 : 22 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          <QuestionCard
            question={currentQuestion}
            questionNumber={currentIndex + 1}
            value={answers[currentQuestion?.id] || ''}
            onChange={(val) =>
              setAnswers((prev) => ({
                ...prev,
                [currentQuestion.id]: val,
              }))
            }
          />
        </motion.div>
      </AnimatePresence>

      {/* Navigation & Submit Footer */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          disabled={currentIndex === 0 || isSubmitting}
          onClick={() => goToQuestion(currentIndex - 1)}
        >
          <ArrowLeft className="w-4 h-4" />
          Previous
        </Button>

        <div className="flex items-center gap-2.5">
          {currentIndex < questions.length - 1 ? (
            <Button
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => goToQuestion(currentIndex + 1)}
            >
              Next Question
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : null}

          <Button
            onClick={handleSubmitClick}
            isLoading={isSubmitting}
          >
            <Send className="w-4 h-4" />
            Submit Quiz
          </Button>
        </div>
      </div>

      {/* Confirm Unanswered Modal */}
      <Modal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Submit Quiz with Unanswered Questions?"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep Answering
            </Button>
            <Button
              onClick={() => executeSubmit(timer.elapsedSeconds, false)}
              isLoading={isSubmitting}
            >
              <CheckCircle2 className="w-4 h-4" />
              Submit Anyway
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            You have <strong className="text-slate-900">{unansweredCount}</strong> unanswered{' '}
            {unansweredCount === 1 ? 'question' : 'questions'} out of {questions.length}. Unanswered
            questions receive 0 points. Do you want to submit now?
          </p>
        </div>
      </Modal>
    </div>
  );
}
