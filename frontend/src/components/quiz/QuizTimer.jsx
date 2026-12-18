import { Clock, Infinity as InfinityIcon } from 'lucide-react';
import { formatTimer } from '../../utils/formatters';

export function QuizTimer({
  isTimed,
  remainingSeconds,
  elapsedSeconds,
  progressPct,
  isUrgent,
  isCritical,
}) {
  const pillStyle = !isTimed
    ? 'bg-slate-100 text-slate-700 border-slate-200'
    : isCritical
    ? 'bg-red-50 text-red-700 border-red-300 animate-pulse'
    : isUrgent
    ? 'bg-amber-50 text-amber-700 border-amber-300'
    : 'bg-indigo-50 text-indigo-700 border-indigo-200';

  const barColor = isCritical
    ? 'bg-red-500'
    : isUrgent
    ? 'bg-amber-500'
    : 'bg-indigo-600';

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-sm font-bold tabular-nums ${pillStyle}`}
      >
        {isTimed ? (
          <>
            <Clock className="w-4 h-4 shrink-0" />
            <span>{formatTimer(remainingSeconds)}</span>
            <span className="text-[11px] font-sans font-semibold opacity-75">left</span>
          </>
        ) : (
          <>
            <InfinityIcon className="w-4 h-4 shrink-0" />
            <span>{formatTimer(elapsedSeconds)}</span>
            <span className="text-[11px] font-sans font-semibold opacity-75">elapsed</span>
          </>
        )}
      </div>

      {isTimed && (
        <div className="w-36 h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 rounded-full ${barColor}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </div>
  );
}
