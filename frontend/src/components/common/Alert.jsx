import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const ALERT_STYLES = {
  error: {
    box: 'bg-red-50/90 border-red-200 text-red-900',
    iconColor: 'text-red-600',
    Icon: AlertCircle,
  },
  warning: {
    box: 'bg-amber-50/90 border-amber-200 text-amber-900',
    iconColor: 'text-amber-600',
    Icon: AlertTriangle,
  },
  success: {
    box: 'bg-emerald-50/90 border-emerald-200 text-emerald-900',
    iconColor: 'text-emerald-600',
    Icon: CheckCircle2,
  },
  info: {
    box: 'bg-indigo-50/90 border-indigo-200 text-indigo-900',
    iconColor: 'text-indigo-600',
    Icon: Info,
  },
};

export function Alert({ variant = 'info', title, children, action = null, className = '' }) {
  const style = ALERT_STYLES[variant] || ALERT_STYLES.info;
  const Icon = style.Icon;
  return (
    <div className={`flex items-start gap-3 p-4 rounded-2xl border ${style.box} ${className}`} role="alert">
      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${style.iconColor}`} />
      <div className="flex-1 min-w-0 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="opacity-90 mt-0.5 leading-relaxed">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
