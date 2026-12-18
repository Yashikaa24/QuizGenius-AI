const BADGE_VARIANTS = {
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  violet: 'bg-violet-50 text-violet-700 border-violet-200/80',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-700 border-amber-200/80',
  red: 'bg-red-50 text-red-700 border-red-200/80',
  slate: 'bg-slate-100 text-slate-700 border-slate-200/80',
};

export function Badge({ children, variant = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${BADGE_VARIANTS[variant] || BADGE_VARIANTS.slate} ${className}`}
    >
      {children}
    </span>
  );
}

export function difficultyBadgeVariant(difficulty) {
  switch ((difficulty || '').toLowerCase()) {
    case 'easy':
      return 'emerald';
    case 'medium':
      return 'amber';
    case 'hard':
      return 'red';
    default:
      return 'slate';
  }
}
