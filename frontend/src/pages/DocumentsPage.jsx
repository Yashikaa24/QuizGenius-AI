import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Search, Sparkles, Trash2 } from 'lucide-react';
import { documentsApi } from '../api/documentsApi';
import { extractApiErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import { formatDateTime, formatFileSize } from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { SkeletonBlock } from '../components/common/Spinner';
import { DocumentCard } from '../components/pdf/DocumentCard';
import { KeywordChips } from '../components/pdf/KeywordChips';
import { PdfDropzone } from '../components/pdf/PdfDropzone';

export function DocumentsPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const [inspectedDoc, setInspectedDoc] = useState(null);
  const [isInspectLoading, setIsInspectLoading] = useState(false);

  const [docToDelete, setDocToDelete] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const list = await documentsApi.list();
      setDocuments(list);
    } catch (err) {
      setLoadError(extractApiErrorMessage(err, 'Failed to fetch uploaded PDFs.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleUpload = async (file) => {
    setIsUploading(true);
    setUploadProgress(10);
    setUploadError('');
    try {
      const created = await documentsApi.upload(file, (evt) => {
        if (evt.total) {
          const pct = Math.min(92, Math.round((evt.loaded / evt.total) * 85) + 10);
          setUploadProgress(pct);
        }
      });
      setUploadProgress(100);
      setDocuments((prev) => [created, ...prev]);
      toast.success(
        'PDF processed successfully',
        `${created.original_filename} (${created.page_count} pages, ${created.word_count} words)`
      );
      return true;
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Failed to process PDF.');
      setUploadError(msg);
      toast.error('PDF upload failed', msg);
      return false;
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleInspect = async (doc) => {
    setIsInspectLoading(true);
    setInspectedDoc({ ...doc, text_preview: '' });
    try {
      const detail = await documentsApi.getById(doc.id);
      setInspectedDoc(detail);
    } catch (err) {
      toast.error('Could not load document preview', extractApiErrorMessage(err));
      setInspectedDoc(null);
    } finally {
      setIsInspectLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setDeletingId(docToDelete.id);
    try {
      await documentsApi.remove(docToDelete.id);
      setDocuments((prev) => prev.filter((item) => item.id !== docToDelete.id));
      toast.success('Document deleted', `${docToDelete.original_filename} was removed.`);
      setDocToDelete(null);
    } catch (err) {
      toast.error('Delete failed', extractApiErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((doc) => {
      const inName = doc.original_filename.toLowerCase().includes(q);
      const inKeywords = (doc.top_keywords || []).some((kw) => kw.term.toLowerCase().includes(q));
      return inName || inKeywords;
    });
  }, [documents, searchQuery]);

  return (
    <div className="space-y-6">
      <PdfDropzone
        onUpload={handleUpload}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        error={uploadError}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Your PDF Library ({documents.length})
          </h2>
          <p className="text-xs text-slate-500">
            Inspect extracted NLP concepts or generate AI questions from any uploaded PDF
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by filename or keyword..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border-slate-200 bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm"
          />
        </div>
      </div>

      {loadError && (
        <Alert
          variant="error"
          title="Unable to load PDFs"
          action={
            <Button variant="secondary" size="sm" onClick={fetchDocuments}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((idx) => (
            <SkeletonBlock key={idx} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : filteredDocs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={documents.length === 0 ? 'No PDFs uploaded yet' : 'No matching documents'}
          description={
            documents.length === 0
              ? 'Drop a study PDF above to extract clean text, TF-IDF keywords, and named entities.'
              : 'Try a different filename or keyword filter.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredDocs.map((doc) => (
            <DocumentCard
              key={doc.id}
              doc={doc}
              onInspect={handleInspect}
              onGenerate={(item) => navigate(`/generate?documentId=${item.id}`)}
              onDelete={(item) => setDocToDelete(item)}
              isDeleting={deletingId === doc.id}
            />
          ))}
        </div>
      )}

      {/* Inspect NLP Modal */}
      <Modal
        isOpen={Boolean(inspectedDoc)}
        onClose={() => setInspectedDoc(null)}
        title={inspectedDoc?.original_filename || 'Document Details'}
        subtitle={
          inspectedDoc
            ? `Uploaded ${formatDateTime(inspectedDoc.created_at)} • ${formatFileSize(
                inspectedDoc.file_size_bytes
              )}`
            : ''
        }
        footer={
          inspectedDoc && (
            <>
              <Button variant="secondary" onClick={() => setInspectedDoc(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const id = inspectedDoc.id;
                  setInspectedDoc(null);
                  navigate(`/generate?documentId=${id}`);
                }}
              >
                <Sparkles className="w-4 h-4" />
                Generate Questions
              </Button>
            </>
          )
        }
      >
        {inspectedDoc && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-medium text-slate-500 block">Pages</span>
                <span className="text-base font-bold text-slate-900 font-mono">
                  {inspectedDoc.page_count}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-medium text-slate-500 block">Words</span>
                <span className="text-base font-bold text-slate-900 font-mono">
                  {Number(inspectedDoc.word_count || 0).toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-medium text-slate-500 block">Question Sets</span>
                <span className="text-base font-bold text-slate-900 font-mono">
                  {inspectedDoc.question_set_count}
                </span>
              </div>
            </div>

            <KeywordChips
              keywords={inspectedDoc.top_keywords}
              entities={inspectedDoc.entities}
              maxKeywords={15}
              maxEntities={12}
            />

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Extracted Text Preview
              </h4>
              {isInspectLoading ? (
                <SkeletonBlock className="h-36 w-full" />
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-64 overflow-y-auto">
                  {inspectedDoc.text_preview || 'No preview available.'}
                </pre>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(docToDelete)}
        onClose={() => setDocToDelete(null)}
        title="Delete PDF Document?"
        subtitle="This action cannot be undone."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDocToDelete(null)} disabled={Boolean(deletingId)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              isLoading={Boolean(deletingId)}
            >
              <Trash2 className="w-4 h-4" />
              Delete PDF
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 leading-relaxed">
          Are you sure you want to delete{' '}
          <strong className="text-slate-900">{docToDelete?.original_filename}</strong>? Any
          question sets generated from this document will also be removed.
        </p>
      </Modal>
    </div>
  );
}
