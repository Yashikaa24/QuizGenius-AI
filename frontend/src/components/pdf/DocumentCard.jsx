import { BookOpen, Eye, FileText, Layers, Sparkles, Trash2 } from 'lucide-react';
import { formatDate, formatFileSize } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { KeywordChips } from './KeywordChips';

export function DocumentCard({ doc, onInspect, onGenerate, onDelete, isDeleting = false }) {
  return (
    <div className="surface-card-hover p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate" title={doc.original_filename}>
                {doc.original_filename}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Uploaded {formatDate(doc.created_at)} • {formatFileSize(doc.file_size_bytes)}
              </p>
            </div>
          </div>
          <Badge variant={doc.question_set_count > 0 ? 'indigo' : 'slate'}>
            <Layers className="w-3 h-3" />
            {doc.question_set_count} {doc.question_set_count === 1 ? 'set' : 'sets'}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-500 block">Pages</span>
            <span className="text-sm font-bold text-slate-900 font-mono">{doc.page_count}</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-500 block">Extracted Words</span>
            <span className="text-sm font-bold text-slate-900 font-mono">
              {Number(doc.word_count || 0).toLocaleString()}
            </span>
          </div>
        </div>

        <KeywordChips keywords={doc.top_keywords} entities={doc.entities} maxKeywords={5} maxEntities={3} />
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onInspect(doc)}>
            <Eye className="w-3.5 h-3.5" />
            Inspect
          </Button>
          <Button
            variant="softDanger"
            size="sm"
            onClick={() => onDelete(doc)}
            isLoading={isDeleting}
            aria-label={`Delete ${doc.original_filename}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </Button>
        </div>
        <Button size="sm" onClick={() => onGenerate(doc)}>
          <Sparkles className="w-3.5 h-3.5" />
          Generate Quiz
        </Button>
      </div>
    </div>
  );
}
