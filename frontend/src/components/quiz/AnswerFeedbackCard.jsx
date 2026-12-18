import { BookOpen, CheckCircle2, HelpCircle, MinusCircle, XCircle } from 'lucide-react';
import { formatDifficulty, formatQuestionType } from '../../utils/formatters';
import { Badge, difficultyBadgeVariant } from '../common/Badge';

export function AnswerFeedbackCard({ item, index }) {
  const isFull = item.is_correct || item.points_earned >= 0.99;
  const isPartial = !isFull && item.points_earned > 0;

  const statusMeta = isFull
    ? {
        badge: 'emerald',
        label: 'Correct',
        border: 'border-emerald-200',
        Icon: CheckCircle2,
        iconColor: 'text-emerald-600',
      }
    : isPartial
    ? {
        badge: 'amber',
        label: 'Partial Credit',
        border: 'border-amber-200',
        Icon: MinusCircle,
        iconColor: 'text-amber-600',
      }
    : {
        badge: 'red',
        label: 'Incorrect',
        border: 'border-red-200',
        Icon: XCircle,
        iconColor: 'text-red-600',
      };

  const StatusIcon = statusMeta.Icon;

  return (
    <div className={`surface-card p-5 sm:p-6 border ${statusMeta.border} space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold">
            Q{index + 1}
          </span>
          <Badge variant="indigo">{formatQuestionType(item.question_type)}</Badge>
          <Badge variant={difficultyBadgeVariant(item.difficulty)}>
            {formatDifficulty(item.difficulty)}
          </Badge>
          <Badge variant={statusMeta.badge}>
            <StatusIcon className="w-3.5 h-3.5" />
            {statusMeta.label}
          </Badge>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs font-bold">
          {item.similarity_score !== null && item.similarity_score !== undefined && (
            <span className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
              Semantic Match: {Math.round(item.similarity_score * 100)}%
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
            {Number(item.points_earned).toFixed(item.points_earned % 1 === 0 ? 0 : 1)} / 1 pt
          </span>
        </div>
      </div>

      <p className="text-base font-semibold text-slate-900 leading-relaxed">{item.prompt}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className={`p-3.5 rounded-xl border ${
            isFull
              ? 'bg-emerald-50/60 border-emerald-200'
              : isPartial
              ? 'bg-amber-50/60 border-amber-200'
              : 'bg-red-50/60 border-red-200'
          }`}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Your Answer
          </span>
          <p className="text-sm font-medium text-slate-900">
            {item.user_answer ? item.user_answer : <span className="italic text-slate-400">No answer submitted</span>}
          </p>
        </div>

        <div className="p-3.5 rounded-xl border bg-emerald-50/40 border-emerald-200">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block mb-1">
            Reference Answer
          </span>
          <p className="text-sm font-semibold text-emerald-950">{item.correct_answer}</p>
        </div>
      </div>

      {(item.feedback || item.explanation) && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-sm">
          {item.feedback && (
            <p className="text-slate-700 flex items-start gap-2">
              <StatusIcon className={`w-4 h-4 shrink-0 mt-0.5 ${statusMeta.iconColor}`} />
              <span>
                <strong className="font-semibold text-slate-900">Evaluation:</strong> {item.feedback}
              </span>
            </p>
          )}
          {item.explanation && (
            <p className="text-slate-600 flex items-start gap-2">
              <HelpCircle className="w-4 h-4 shrink-0 mt-0.5 text-indigo-500" />
              <span>
                <strong className="font-semibold text-slate-800">Explanation:</strong> {item.explanation}
              </span>
            </p>
          )}
        </div>
      )}

      {item.source_excerpt && (
        <div className="text-xs text-slate-500 bg-indigo-50/40 border border-indigo-100 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
          <BookOpen className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold text-indigo-900">Source excerpt: </span>
            &ldquo;{item.source_excerpt}&rdquo;
          </p>
        </div>
      )}
    </div>
  );
}
