import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, FileText, Loader2, Sparkles, UploadCloud } from 'lucide-react';
import { validatePdfFile } from '../../utils/validators';
import { formatFileSize } from '../../utils/formatters';
import { Alert } from '../common/Alert';
import { Button } from '../common/Button';

const PIPELINE_STEPS = [
  'Validating PDF & magic header',
  'Extracting pages via PyMuPDF',
  'Running NLTK, spaCy NER & TF-IDF',
];

export function PdfDropzone({ onUpload, isUploading = false, uploadProgress = 0, error = '' }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localError, setLocalError] = useState('');

  const handleFileSelection = (file) => {
    setLocalError('');
    const err = validatePdfFile(file, 15);
    if (err) {
      setSelectedFile(null);
      setLocalError(err);
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      handleFileSelection(dropped);
    }
  };

  const handleSubmit = async () => {
    if (!selectedFile || isUploading) return;
    const ok = await onUpload(selectedFile);
    if (ok) {
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const activeStepIdx = uploadProgress < 40 ? 0 : uploadProgress < 95 ? 1 : 2;
  const displayedError = localError || error;

  return (
    <div className="surface-card p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Upload Study Material (PDF)</h2>
          <p className="text-sm text-slate-500">
            Selectable-text PDFs up to 15 MB. Text is cleaned, ranked with TF-IDF, and indexed for AI question generation.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100 self-start sm:self-center">
          <Sparkles className="w-3.5 h-3.5" />
          PyMuPDF + spaCy Ready
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isUploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isUploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative rounded-2xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70 scale-[1.005]'
            : selectedFile
            ? 'border-indigo-300 bg-indigo-50/30'
            : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50/80'
        } ${isUploading ? 'pointer-events-none opacity-85' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelection(file);
          }}
        />

        <div className="flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl ai-glow border border-indigo-200/70 flex items-center justify-center text-indigo-600 mb-3.5">
            {selectedFile ? <FileText className="w-7 h-7" /> : <UploadCloud className="w-7 h-7" />}
          </div>

          {selectedFile ? (
            <>
              <p className="text-sm font-bold text-slate-900 break-all">{selectedFile.name}</p>
              <p className="text-xs text-slate-500 mt-1">
                {formatFileSize(selectedFile.size)} • Ready to extract & analyze
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-800">
                Drag and drop your PDF here, or <span className="text-indigo-600 underline decoration-indigo-300">browse files</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Lecture notes, textbooks, research papers, or study guides (.pdf, max 15 MB)
              </p>
            </>
          )}
        </div>
      </div>

      {isUploading && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-3"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              Processing PDF through NLP pipeline...
            </span>
            <span className="font-mono">{uploadProgress}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-indigo-100 overflow-hidden">
            <div
              className="h-full brand-gradient transition-all duration-300 rounded-full"
              style={{ width: `${Math.max(12, uploadProgress)}%` }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            {PIPELINE_STEPS.map((label, idx) => {
              const done = idx < activeStepIdx;
              const current = idx === activeStepIdx;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium ${
                    done
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : current
                      ? 'bg-white text-indigo-700 border border-indigo-200 shadow-2xs'
                      : 'bg-white/60 text-slate-400 border border-slate-100'
                  }`}
                >
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${done ? 'text-emerald-600' : current ? 'text-indigo-600' : 'text-slate-300'}`} />
                  <span className="truncate">{label}</span>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {displayedError && (
        <Alert variant="error" title="PDF upload issue">
          {displayedError}
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {selectedFile && !isUploading && (
          <Button
            variant="secondary"
            onClick={() => {
              setSelectedFile(null);
              setLocalError('');
              if (inputRef.current) inputRef.current.value = '';
            }}
          >
            Clear Selection
          </Button>
        )}
        <Button
          onClick={handleSubmit}
          disabled={!selectedFile}
          isLoading={isUploading}
        >
          <UploadCloud className="w-4 h-4" />
          Upload & Extract Concepts
        </Button>
      </div>
    </div>
  );
}
