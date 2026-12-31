import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Question, QuizCategory } from '../types/game';
import { QUIZ_CATEGORIES } from '../data/quizBank';

interface QuestionEditorModalProps {
  open: boolean;
  onClose: () => void;
  builtInCount: number;
  customQuestions: Question[];
  onSaveCustomQuestions: (next: Question[]) => void;
}

const EMPTY_FORM = {
  category: 'Geography' as QuizCategory,
  prompt: '',
  choiceA: '',
  choiceB: '',
  choiceC: '',
  choiceD: '',
  answerIndex: 0,
  synonyms: '',
  funFact: '',
};

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  open,
  onClose,
  builtInCount,
  customQuestions,
  onSaveCustomQuestions,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = form.prompt.trim();
    const choices: [string, string, string, string] = [
      form.choiceA.trim(),
      form.choiceB.trim(),
      form.choiceC.trim(),
      form.choiceD.trim(),
    ];

    if (!prompt || choices.some((c) => !c)) {
      setError('Please enter a question prompt and all four answer choices.');
      return;
    }

    const acceptedAnswers = form.synonyms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!acceptedAnswers.length) {
      acceptedAnswers.push(choices[form.answerIndex].toLowerCase());
    }

    const item: Question = {
      id: editingId ?? `custom-${Date.now()}`,
      category: form.category,
      prompt,
      choices,
      answerIndex: form.answerIndex,
      acceptedAnswers,
      funFact: form.funFact.trim() || undefined,
      isCustom: true,
    };

    if (editingId) {
      onSaveCustomQuestions(
        customQuestions.map((q) => (q.id === editingId ? item : q)),
      );
    } else {
      onSaveCustomQuestions([item, ...customQuestions]);
    }

    setForm(EMPTY_FORM);
    setEditingId(null);
    setError('');
  };

  const handleEdit = (q: Question) => {
    setEditingId(q.id);
    setForm({
      category: q.category,
      prompt: q.prompt,
      choiceA: q.choices[0],
      choiceB: q.choices[1],
      choiceC: q.choices[2],
      choiceD: q.choices[3],
      answerIndex: q.answerIndex,
      synonyms: q.acceptedAnswers.join(', '),
      funFact: q.funFact ?? '',
    });
    setError('');
  };

  const handleDelete = (id: string) => {
    onSaveCustomQuestions(customQuestions.filter((q) => q.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="question-editor-title"
    >
      <div className="animate-hud-pop w-full max-w-3xl max-h-[86vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50/80">
          <div>
            <h2
              id="question-editor-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Custom Question Bank
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {builtInCount} built-in trivia questions · {customQuestions.length}{' '}
              custom questions added (prioritized in new sessions)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
            aria-label="Close question editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Add / Edit Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-800">
                {editingId ? 'Edit Custom Question' : 'Add New Question'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as QuizCategory })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              >
                {QUIZ_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Question Prompt
              </label>
              <textarea
                rows={2}
                value={form.prompt}
                onChange={(e) => setForm({ ...form, prompt: e.target.value })}
                placeholder="e.g., Which city is famous for its canals and gondolas?"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Choices (select the correct answer)
              </span>
              {(
                [
                  ['A', 'choiceA', 0],
                  ['B', 'choiceB', 1],
                  ['C', 'choiceC', 2],
                  ['D', 'choiceD', 3],
                ] as const
              ).map(([letter, field, idx]) => (
                <div key={letter} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, answerIndex: idx })}
                    className={`w-8 h-8 rounded-lg font-mono text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                      form.answerIndex === idx
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                    title={`Mark ${letter} as correct`}
                  >
                    {letter}
                  </button>
                  <input
                    type="text"
                    value={form[field]}
                    onChange={(e) =>
                      setForm({ ...form, [field]: e.target.value })
                    }
                    placeholder={`Choice ${letter}`}
                    className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Accepted Chat Synonyms (comma separated, optional)
              </label>
              <input
                type="text"
                value={form.synonyms}
                onChange={(e) => setForm({ ...form, synonyms: e.target.value })}
                placeholder="e.g., venice, venezia"
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reveal Fun Fact (optional)
              </label>
              <input
                type="text"
                value={form.funFact}
                onChange={(e) => setForm({ ...form, funFact: e.target.value })}
                placeholder="Short trivia note shown during piece reveal"
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600">{error}</p>
            )}

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Save Changes' : 'Add to Question Bank'}
            </button>
          </form>

          {/* Saved Custom Questions List */}
          <div className="flex flex-col min-h-[260px]">
            <h3 className="font-display text-sm font-bold text-slate-800 mb-3">
              Your Custom Questions ({customQuestions.length})
            </h3>
            {customQuestions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70">
                <p className="text-sm font-semibold text-slate-700">
                  No custom questions yet
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-[240px]">
                  Add inside jokes, stream-specific trivia, or brand prompts on
                  the left. They save locally automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 overflow-y-auto thin-scroll pr-1">
                {customQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-semibold text-indigo-700">
                        {q.category} · Answer:{' '}
                        {['A', 'B', 'C', 'D'][q.answerIndex]} (
                        {q.choices[q.answerIndex]})
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(q)}
                          className="p-1 text-slate-500 hover:text-indigo-600 cursor-pointer"
                          aria-label="Edit question"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
                          className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                          aria-label="Delete question"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs font-medium text-slate-800 leading-snug">
                      {q.prompt}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
