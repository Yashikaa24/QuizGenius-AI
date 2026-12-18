import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Layers,
  PlayCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { documentsApi } from '../api/documentsApi';
import { questionsApi } from '../api/questionsApi';
import { extractApiErrorMessage } from '../api/client';
import { useToast } from '../hooks/useToast';
import { formatDate, formatDifficulty, formatQuestionType } from '../utils/formatters';
import { Alert } from '../components/common/Alert';
import { Badge, difficultyBadgeVariant } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { PageLoader, SkeletonBlock } from '../components/common/Spinner';

const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', desc: 'Direct facts & definitions' },
  { id: 'medium', label: 'Medium', desc: 'Conceptual understanding' },
  { id: 'hard', label: 'Hard', desc: 'Synthesis & reasoning' },
];

const QUESTION_TYPES = [
  { id: 'mcq', label: 'Multiple Choice', desc: '4 options with semantic distractors' },
  { id: 'fill_blank', label: 'Fill in the Blank', desc: 'Key concept entity masking' },
  { id: 'short_answer', label: 'Short Answer', desc: 'Evaluated via cosine similarity' },
];

export function GenerateQuestionsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [documents, setDocuments] = useState([]);
  const [questionSets, setQuestionSets] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [selectedTypes, setSelectedTypes] = useState(['mcq', 'short_answer', 'fill_blank']);
  const [numQuestions, setNumQuestions] = useState(6);

  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const [activeSet, setActiveSet] = useState(null);
  const [isSetLoading, setIsSetLoading] = useState(false);
  const [showAnswers, setShowAnswers] = useState(true);
  const [setToDelete, setSetToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [docs, sets] = await Promise.all([documentsApi.list(), questionsApi.listSets()]);
      setDocuments(docs);
      setQuestionSets(sets);

      const paramDocId = searchParams.get('documentId');
      if (paramDocId && docs.some((d) => String(d.id) === paramDocId)) {
        setSelectedDocId(paramDocId);
      } else if (docs.length > 0) {
        setSelectedDocId((prev) => prev || String(docs[0].id));
      }

      if (sets.length > 0) {
        setIsSetLoading(true);
        try {
          const firstDetail = await questionsApi.getSet(sets[0].id);
          setActiveSet(firstDetail);
        } finally {
          setIsSetLoading(false);
        }
      }
    } catch (err) {
      toast.error('Failed to load generator workspace', extractApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [searchParams, toast]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const toggleType = (typeId) => {
    setSelectedTypes((prev) => {
      if (prev.includes(typeId)) {
        if (prev.length === 1) return prev; // require at least 1
        return prev.filter((item) => item !== typeId);
      }
      return [...prev, typeId];
    });
  };

  const handleSelectSet = async (setId) => {
    setIsSetLoading(true);
    try {
      const detail = await questionsApi.getSet(setId);
      setActiveSet(detail);
    } catch (err) {
      toast.error('Failed to load question set', extractApiErrorMessage(err));
    } finally {
      setIsSetLoading(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenError('');
    if (!selectedDocId) {
      setGenError('Please select or upload a PDF document first.');
      return;
    }

    setIsGenerating(true);
    try {
      const created = await questionsApi.generate({
        document_id: Number(selectedDocId),
        title: title.trim() || null,
        difficulty,
        question_types: selectedTypes,
        num_questions: Number(numQuestions),
      });
      setQuestionSets((prev) => [created, ...prev]);
      setActiveSet(created);
      setTitle('');
      toast.success(
        'Questions generated!',
        `Created "${created.title}" with ${created.question_count} AI questions.`
      );
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'AI question generation failed.');
      setGenError(msg);
      toast.error('Generation failed', msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteSet = async () => {
    if (!setToDelete) return;
    setIsDeleting(true);
    try {
      await questionsApi.deleteSet(setToDelete.id);
      const nextSets = questionSets.filter((s) => s.id !== setToDelete.id);
      setQuestionSets(nextSets);
      if (activeSet?.id === setToDelete.id) {
        if (nextSets.length > 0) {
          handleSelectSet(nextSets[0].id);
        } else {
          setActiveSet(null);
        }
      }
      toast.success('Question set deleted');
      setSetToDelete(null);
    } catch (err) {
      toast.error('Could not delete set', extractApiErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return <PageLoader message="Loading documents & saved question sets..." />;
  }

  if (documents.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Upload a PDF before generating questions"
        description="QuizGenius AI needs at least one uploaded study PDF to extract concepts and generate difficulty-calibrated questions."
        action={
          <Button onClick={() => navigate('/documents')}>
            Go to PDF Library
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Configuration Form + Saved Sets List */}
      <div className="xl:col-span-5 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              Generate AI Question Set
            </CardTitle>
            <CardDescription>
              Choose a study PDF, target difficulty, and question formats
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-5">
              {genError && (
                <Alert variant="error" title="Generation error">
                  {genError}
                </Alert>
              )}

              <div>
                <label htmlFor="gen-doc" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Source PDF Document
                </label>
                <select
                  id="gen-doc"
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5"
                >
                  {documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.original_filename} ({doc.page_count}p, {doc.word_count}w)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="gen-title" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Set Title <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="gen-title"
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Chapter 3 Neural Networks Review"
                  className="w-full rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-3.5"
                />
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 mb-1.5">
                  Difficulty Level
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {DIFFICULTIES.map((item) => {
                    const selected = difficulty === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDifficulty(item.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/15'
                            : 'bg-white border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900">{item.label}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 mb-1.5">
                  Question Formats
                </span>
                <div className="space-y-2">
                  {QUESTION_TYPES.map((qt) => {
                    const active = selectedTypes.includes(qt.id);
                    return (
                      <button
                        key={qt.id}
                        type="button"
                        onClick={() => toggleType(qt.id)}
                        className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-indigo-50/80 border-indigo-400'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{qt.label}</p>
                          <p className="text-xs text-slate-500">{qt.desc}</p>
                        </div>
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 ${
                            active ? 'text-indigo-600' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="gen-count" className="text-sm font-medium text-slate-700">
                    Number of Questions
                  </label>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-mono text-xs font-bold border border-indigo-100">
                    {numQuestions} questions
                  </span>
                </div>
                <input
                  id="gen-count"
                  type="range"
                  min={1}
                  max={25}
                  value={numQuestions}
                  onChange={(e) => setNumQuestions(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
                  <span>1</span>
                  <span>10</span>
                  <span>25</span>
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" isLoading={isGenerating}>
                <Sparkles className="w-4 h-4" />
                {isGenerating ? 'Running NLP & Transformer Models...' : 'Generate AI Questions'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Saved Question Sets list */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Saved Question Sets ({questionSets.length})
            </CardTitle>
            <CardDescription>Select a set to inspect questions or start a quiz</CardDescription>
          </CardHeader>
          <CardContent>
            {questionSets.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">
                Your generated sets will appear here.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {questionSets.map((qs) => {
                  const isSelected = activeSet?.id === qs.id;
                  return (
                    <div
                      key={qs.id}
                      onClick={() => handleSelectSet(qs.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectSet(qs.id);
                        }
                      }}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-indigo-50/90 border-indigo-400 ring-2 ring-indigo-500/10'
                          : 'bg-slate-50/70 border-slate-100 hover:bg-white hover:border-indigo-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{qs.title}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {qs.document_filename} • {formatDate(qs.created_at)}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <Badge variant={difficultyBadgeVariant(qs.difficulty)}>
                            {formatDifficulty(qs.difficulty)}
                          </Badge>
                          <Badge variant="slate">{qs.question_count} Qs</Badge>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSetToDelete(qs);
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                        aria-label={`Delete ${qs.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right: Question Set Inspector */}
      <div className="xl:col-span-7">
        {isSetLoading ? (
          <div className="space-y-4">
            <SkeletonBlock className="h-28 rounded-2xl" />
            <SkeletonBlock className="h-44 rounded-2xl" />
            <SkeletonBlock className="h-44 rounded-2xl" />
          </div>
        ) : !activeSet ? (
          <EmptyState
            icon={Sparkles}
            title="No question set selected"
            description="Configure your options on the left and click Generate AI Questions to create your first question bank."
          />
        ) : (
          <div className="space-y-4">
            <div className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={difficultyBadgeVariant(activeSet.difficulty)}>
                    {formatDifficulty(activeSet.difficulty)}
                  </Badge>
                  <Badge variant="indigo">{activeSet.question_count} Questions</Badge>
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 truncate">{activeSet.title}</h2>
                <p className="text-xs text-slate-500">Source: {activeSet.document_filename}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAnswers((prev) => !prev)}
                >
                  {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {showAnswers ? 'Hide Answers' : 'Show Answers'}
                </Button>
                <Button
                  size="sm"
                  onClick={() => navigate(`/quiz/new?setId=${activeSet.id}`)}
                >
                  <PlayCircle className="w-4 h-4" />
                  Launch Timed Quiz
                </Button>
              </div>
            </div>

            <div className="space-y-3.5">
              {(activeSet.questions || []).map((q, idx) => (
                <div key={q.id} className="surface-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold">
                        Q{idx + 1}
                      </span>
                      <Badge variant="indigo">{formatQuestionType(q.question_type)}</Badge>
                    </div>
                  </div>

                  <p className="text-base font-semibold text-slate-900 leading-relaxed">{q.prompt}</p>

                  {q.question_type === 'mcq' && Array.isArray(q.options) && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = showAnswers && opt === q.correct_answer;
                        return (
                          <div
                            key={`${q.id}-opt-${optIdx}`}
                            className={`px-3.5 py-2.5 rounded-xl border text-sm ${
                              isCorrect
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-slate-50/70 border-slate-200 text-slate-700'
                            }`}
                          >
                            {opt}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {showAnswers && (
                    <div className="pt-2 border-t border-slate-100 space-y-2 text-xs sm:text-sm">
                      <p className="text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-xl px-3.5 py-2">
                        <span className="font-bold">Answer: </span>
                        {q.correct_answer}
                      </p>
                      {q.explanation && (
                        <p className="text-slate-600 leading-relaxed">
                          <span className="font-semibold text-slate-800">Explanation: </span>
                          {q.explanation}
                        </p>
                      )}
                      {q.source_excerpt && (
                        <p className="text-xs text-slate-500 flex items-start gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                          <span>&ldquo;{q.source_excerpt}&rdquo;</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Delete Question Set Modal */}
      <Modal
        isOpen={Boolean(setToDelete)}
        onClose={() => setSetToDelete(null)}
        title="Delete Question Set?"
        subtitle="This will permanently remove these generated questions."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSetToDelete(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteSet} isLoading={isDeleting}>
              Delete Set
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to delete <strong className="text-slate-900">{setToDelete?.title}</strong>?
        </p>
      </Modal>
    </div>
  );
}
