import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'brand-gradient text-white shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus-visible:ring-indigo-500',
  secondary:
    'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-700 active:scale-[0.98] focus-visible:ring-indigo-500',
  ghost:
    'bg-transparent text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-[0.98] focus-visible:ring-indigo-500',
  danger:
    'bg-red-600 text-white hover:bg-red-700 shadow-sm active:scale-[0.98] focus-visible:ring-red-500',
  softDanger:
    'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 active:scale-[0.98] focus-visible:ring-red-500',
};

const SIZES = {
  sm: 'h-9 px-3.5 text-xs rounded-xl gap-1.5',
  md: 'h-10.5 px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'h-12 px-6 py-3 text-sm rounded-xl gap-2',
};

export const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    isLoading = false,
    disabled = false,
    className = '',
    type = 'button',
    ...props
  },
  ref
) {
  const isDisabled = disabled || isLoading;
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-55 disabled:pointer-events-none ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
});
