import { Loader2 } from 'lucide-react';

export function Spinner({ size = 'md', label = '' }) {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-9 h-9',
  };

  return (
    <div className="inline-flex flex-col items-center justify-center gap-2.5 text-indigo-600">
      <Loader2 className={`${sizes[size] || sizes.md} animate-spin`} />
      {label && <span className="text-sm font-medium text-slate-600">{label}</span>}
    </div>
  );
}

export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/75 ${className}`} />;
}

export function PageLoader({ message = 'Loading workspace...' }) {
  return (
    <div className="min-h-[320px] flex flex-col items-center justify-center py-12">
      <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100 mb-3">
        <Spinner size="lg" />
      </div>
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
