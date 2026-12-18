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
import { formatDifficulty, formatQuestionType } from '../../utils/formatters';

const DIFF_COLORS = {
  easy: '#10B981',
  medium: '#F59E0B',
  hard: '#EF4444',
};

const TYPE_COLORS = {
  mcq: '#4F46E5',
  short_answer: '#8B5CF6',
  fill_blank: '#10B981',
};

function DifficultyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white rounded-xl shadow-popover border border-slate-100 px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-bold text-slate-900">{item.label}</p>
      <p className="text-indigo-600 font-mono font-semibold">
        Avg Accuracy: {Number(item.avg_accuracy).toFixed(1)}%
      </p>
      <p className="text-slate-500">{item.attempts} attempts</p>
    </div>
  );
}

function TypeTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white rounded-xl shadow-popover border border-slate-100 px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-bold text-slate-900">{item.label}</p>
      <p className="text-violet-600 font-mono font-semibold">
        Avg Score: {Number(item.avg_score_pct).toFixed(1)}%
      </p>
      <p className="text-slate-500">
        {item.correct_count}/{item.answered} full-credit answers
      </p>
    </div>
  );
}

export function DifficultyBreakdownChart({ data = [], height = 240 }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-sm text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
        No difficulty breakdown data yet.
      </div>
    );
  }

  const formatted = data.map((d) => ({
    ...d,
    label: formatDifficulty(d.difficulty),
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip content={<DifficultyTooltip />} cursor={{ fill: '#F1F5F9' }} />
          <Bar dataKey="avg_accuracy" radius={[8, 8, 0, 0]} maxBarSize={52}>
            {formatted.map((entry) => (
              <Cell key={entry.difficulty} fill={DIFF_COLORS[entry.difficulty] || '#6366F1'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function QuestionTypeBreakdownChart({ data = [], height = 240 }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-sm text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
        No question-type breakdown data yet.
      </div>
    );
  }

  const formatted = data.map((d) => ({
    ...d,
    label: formatQuestionType(d.question_type),
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip content={<TypeTooltip />} cursor={{ fill: '#F1F5F9' }} />
          <Bar dataKey="avg_score_pct" radius={[8, 8, 0, 0]} maxBarSize={52}>
            {formatted.map((entry) => (
              <Cell key={entry.question_type} fill={TYPE_COLORS[entry.question_type] || '#8B5CF6'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
