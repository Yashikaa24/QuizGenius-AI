import { Sparkles, Tag } from 'lucide-react';

export function KeywordChips({ keywords = [], entities = [], maxKeywords = 8, maxEntities = 6 }) {
  const visibleKeywords = keywords.slice(0, maxKeywords);
  const visibleEntities = entities.slice(0, maxEntities);

  if (visibleKeywords.length === 0 && visibleEntities.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {visibleKeywords.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Top TF-IDF Concepts</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleKeywords.map((kw) => (
              <span
                key={kw.term}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100"
                title={`Relevance score: ${Number(kw.score || 0).toFixed(3)}`}
              >
                <span>{kw.term}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {visibleEntities.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            <Tag className="w-3.5 h-3.5 text-violet-500" />
            <span>Named Entities</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleEntities.map((ent, idx) => (
              <span
                key={`${ent.text}-${ent.label}-${idx}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-violet-50 text-violet-700 border border-violet-100"
              >
                <span>{ent.text}</span>
                <span className="text-[10px] font-bold uppercase text-violet-500/90">{ent.label}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
