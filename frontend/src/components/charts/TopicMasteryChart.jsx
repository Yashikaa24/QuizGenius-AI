import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const BAR_COLORS = ['#4F46E5', '#7C3AED', '#6366F1', '#8B5CF6', '#10B981'];

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white rounded-xl shadow-popover border border-slate-100 px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-bold text-slate-900 max-w-[220px] truncate">{item.filename}</p>
      <p className="text-indigo-600 font-mono font-semibold">
        Avg Mastery: {Number(item.avg_accuracy).toFixed(1)}%
      </p>
      <p className="text-slate-500">
        {item.attempts} {item.attempts === 1 ? 'quiz attempt' : 'quiz attempts'}
      </p>
    </div>
  );
}

export function TopicMasteryChart({ data = [], height = 270 }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[240px] flex items-center justify-center text-sm text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
        No document mastery data yet.
      </div>
    );
  }

  const formatted = data.slice(0, 6).map((item) => ({
    ...item,
    shortName:
      item.filename.length > 18 ? `${item.filename.slice(0, 16)}…` : item.filename,
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 8 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="shortName"
            tick={{ fontSize: 11, fill: '#64748B' }}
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
          <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F1F5F9' }} />
          <Bar dataKey="avg_accuracy" radius={[8, 8, 0, 0]} maxBarSize={46}>
            {formatted.map((entry, idx) => (
              <Cell key={entry.document_id} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
