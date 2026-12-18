import { CheckCircle2 } from 'lucide-react';
import { formatDifficulty, formatQuestionType } from '../../utils/formatters';
import { Badge, difficultyBadgeVariant } from '../common/Badge';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function QuestionCard({ question, questionNumber, value = '', onChange }) {
  if (!question) return null;

  return (
    <div className="surface-card p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold">
            Q{questionNumber}
          </span>
          <Badge variant="indigo">{formatQuestionType(question.question_type)}</Badge>
          <Badge variant={difficultyBadgeVariant(question.difficulty)}>
            {formatDifficulty(question.difficulty)}
          </Badge>
        </div>
      </div>

      <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-relaxed">
        {question.prompt}
      </h2>

      {question.question_type === 'mcq' && Array.isArray(question.options) && (
        <div className="space-y-3" role="radiogroup" aria-label={`Options for question ${questionNumber}`}>
          {question.options.map((option, idx) => {
            const isSelected = value === option;
            const letter = OPTION_LETTERS[idx] || String(idx + 1);
            return (
              <button
                key={`${question.id}-opt-${idx}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange(option)}
                className={`w-full text-left flex items-center gap-3.5 p-4 rounded-xl border transition-all duration-150 ${
                  isSelected
                    ? 'bg-indigo-50/90 border-indigo-500 ring-2 ring-indigo-500/20 text-slate-900 shadow-2xs'
                    : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50/80 text-slate-700'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 transition-colors ${
                    isSelected
                      ? 'brand-gradient text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {letter}
                </span>
                <span className="flex-1 text-sm sm:text-[15px] font-medium leading-snug">
                  {option}
                </span>
                {isSelected && <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {question.question_type === 'fill_blank' && (
        <div className="space-y-2">
          <label
            htmlFor={`answer-${question.id}`}
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Your Answer (Fill in the blank)
          </label>
          <input
            id={`answer-${question.id}`}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type the missing word or key phrase..."
            className="w-full rounded-xl border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm sm:text-base py-3 px-4 transition-colors"
            autoComplete="off"
          />
          <p className="text-xs text-slate-500">
            Matching is case-insensitive and tolerates minor variations.
          </p>
        </div>
      )}

      {question.question_type === 'short_answer' && (
        <div className="space-y-2">
          <label
            htmlFor={`answer-${question.id}`}
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Your Written Response
          </label>
          <textarea
            id={`answer-${question.id}`}
            rows={4}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Write a concise, clear explanation in your own words..."
            className="w-full rounded-xl border-slate-200 bg-slate-50/60 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm sm:text-base py-3 px-4 transition-colors resize-y"
          />
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Evaluated semantically using Sentence Transformers & cosine similarity.</span>
            <span className="font-mono">{value.length} chars</span>
          </div>
        </div>
      )}
    </div>
  );
}
