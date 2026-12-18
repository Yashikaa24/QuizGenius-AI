export function QuestionProgress({
  questions = [],
  currentIndex = 0,
  answers = {},
  onSelectIndex,
}) {
  const answeredCount = questions.filter((q) => (answers[q.id] || '').trim().length > 0).length;
  const pct = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="surface-card p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-slate-600">
          Question <span className="text-slate-900 font-mono">{currentIndex + 1}</span> of{' '}
          <span className="text-slate-900 font-mono">{questions.length}</span>
        </span>
        <span className="text-indigo-600 font-mono">
          {answeredCount}/{questions.length} answered ({pct}%)
        </span>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full brand-gradient transition-all duration-300 rounded-full"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = (answers[q.id] || '').trim().length > 0;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectIndex(idx)}
              className={`w-8 h-8 rounded-lg font-mono text-xs font-bold transition-all ${
                isCurrent
                  ? 'brand-gradient text-white shadow-sm ring-2 ring-indigo-300 ring-offset-1'
                  : isAnswered
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200/70'
              }`}
              title={`Question ${idx + 1}${isAnswered ? ' (answered)' : ' (unanswered)'}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
