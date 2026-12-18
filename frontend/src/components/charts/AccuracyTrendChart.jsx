import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate } from '../../utils/formatters';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-white rounded-xl shadow-popover border border-slate-100 px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-bold text-slate-900 max-w-[200px] truncate">{point.title}</p>
      <p className="text-indigo-600 font-mono font-semibold">
        Accuracy: {Number(point.accuracy_pct).toFixed(1)}%
      </p>
      <p className="text-slate-500 font-mono">
        Score: {point.score} / {point.max_score}
      </p>
      <p className="text-slate-400">{formatDate(point.completed_at)}</p>
    </div>
  );
}

export function AccuracyTrendChart({ data = [], height = 270 }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[240px] flex items-center justify-center text-sm text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
        Complete at least one quiz to see your accuracy trend.
      </div>
    );
  }

  const formatted = data.map((pt, idx) => ({
    ...pt,
    shortLabel: `#${idx + 1}`,
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="accuracyAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#EEF2FF" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 12, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 12, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="accuracy_pct"
            stroke="#4F46E5"
            strokeWidth={2.5}
            fill="url(#accuracyAreaGrad)"
            activeDot={{ r: 5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
