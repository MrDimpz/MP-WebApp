import { useState } from 'react';
import {
  Edit3,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { COLOR_THEMES, DESIGN_STYLES } from '../data/presets';
import type {
  ColorThemeId,
  DesignStyleId,
  KeywordRule,
  RuleKind,
} from '../types/overlay';

interface KeywordsPanelProps {
  rules: KeywordRule[];
  configPath: string;
  onAddRule: (rule: KeywordRule) => void;
  onUpdateRule: (rule: KeywordRule) => void;
  onDeleteRule: (id: string) => void;
  onToggleRule: (id: string) => void;
  onTestRule: (rule: KeywordRule) => void;
}

const EMPTY_DRAFT = {
  kind: 'keyword' as RuleKind,
  termsInput: '',
  displayText: '',
  sublabel: '',
  exactWord: true,
  caseSensitive: false,
  cooldownSec: 2,
  burstCount: 3,
  burstWindowSec: 12,
  emphasis: 1.1,
  styleOverride: '' as '' | DesignStyleId,
  colorOverride: '' as '' | ColorThemeId,
};

export function KeywordsPanel({
  rules,
  configPath,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onToggleRule,
  onTestRule,
}: KeywordsPanelProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'keyword' | 'combos'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTerms, setQuickTerms] = useState('');
  const [quickLabel, setQuickLabel] = useState('');
  const [quickStyle, setQuickStyle] = useState<'' | DesignStyleId>('');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredRules = rules.filter((rule) => {
    if (filterKind === 'keyword' && rule.kind !== 'keyword') return false;
    if (filterKind === 'combos' && rule.kind === 'keyword') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${rule.displayText} ${rule.terms.join(' ')} ${rule.sublabel ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTerms = quickTerms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsedTerms.length === 0) return;
    const newRule: KeywordRule = {
      id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'keyword',
      terms: parsedTerms,
      displayText: quickLabel.trim() || parsedTerms[0].toUpperCase(),
      enabled: true,
      exactWord: true,
      caseSensitive: false,
      cooldownSec: 2,
      emphasis: 1.1,
      styleOverride: quickStyle || undefined,
      hitCount: 0,
    };
    onAddRule(newRule);
    setQuickTerms('');
    setQuickLabel('');
  };

  const openNewCombo = () => {
    setEditingId(null);
    setDraft({ ...EMPTY_DRAFT, kind: 'combo-all' });
    setFormError(null);
    setIsEditorOpen(true);
  };

  const openEditRule = (rule: KeywordRule) => {
    setEditingId(rule.id);
    setDraft({
      kind: rule.kind,
      termsInput: rule.terms.join(', '),
      displayText: rule.displayText,
      sublabel: rule.sublabel ?? '',
      exactWord: rule.exactWord,
      caseSensitive: rule.caseSensitive,
      cooldownSec: rule.cooldownSec,
      burstCount: rule.burstCount ?? 3,
      burstWindowSec: rule.burstWindowSec ?? 12,
      emphasis: rule.emphasis ?? 1.1,
      styleOverride: rule.styleOverride ?? '',
      colorOverride: rule.colorOverride ?? '',
    });
    setFormError(null);
    setIsEditorOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTerms = draft.termsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsedTerms.length === 0) {
      setFormError('Enter at least one keyword or phrase.');
      return;
    }
    if (draft.kind === 'combo-all' && parsedTerms.length < 2) {
      setFormError('A combination requires at least two comma-separated words.');
      return;
    }

    const existing = editingId ? rules.find((r) => r.id === editingId) : undefined;
    const rulePayload: KeywordRule = {
      id: editingId ?? `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: draft.kind,
      terms: parsedTerms,
      displayText: draft.displayText.trim() || parsedTerms[0].toUpperCase(),
      sublabel: draft.sublabel.trim() || undefined,
      enabled: existing ? existing.enabled : true,
      exactWord: draft.exactWord,
      caseSensitive: draft.caseSensitive,
      cooldownSec: Number(draft.cooldownSec) || 0,
      burstCount:
        draft.kind === 'combo-burst' ? Math.max(2, Number(draft.burstCount) || 3) : undefined,
      burstWindowSec:
        draft.kind === 'combo-burst'
          ? Math.max(3, Number(draft.burstWindowSec) || 12)
          : undefined,
      emphasis: Number(draft.emphasis) || 1,
      styleOverride: draft.styleOverride || undefined,
      colorOverride: draft.colorOverride || undefined,
      hitCount: existing?.hitCount ?? 0,
    };

    if (editingId) {
      onUpdateRule(rulePayload);
    } else {
      onAddRule(rulePayload);
    }
    setIsEditorOpen(false);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
  };

  const kindLabel = (rule: KeywordRule) => {
    if (rule.kind === 'combo-all') return 'All-words combo';
    if (rule.kind === 'combo-burst') {
      return `Crowd burst (${rule.burstCount ?? 3}× in ${rule.burstWindowSec ?? 12}s)`;
    }
    return 'Single keyword';
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#23262E] flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Keywords & Combinations</h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {rules.filter((r) => r.enabled).length} active · saved to {configPath}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openNewCombo}
            className="px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white bg-[#191B22] hover:bg-[#22252E] border border-[#2A2E38] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Add Combo
          </button>
        </div>
      </div>

      {!isEditorOpen && (
        <form
          onSubmit={handleQuickAdd}
          className="px-5 py-3.5 border-b border-[#23262E] bg-[#0F1115] space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={quickTerms}
              onChange={(e) => setQuickTerms(e.target.value)}
              aria-label="Add keyword or comma-separated aliases"
              placeholder="Add keyword (e.g. hype, w live)"
              className="w-full px-3 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
            />
            <input
              type="text"
              value={quickLabel}
              onChange={(e) => setQuickLabel(e.target.value)}
              aria-label="Pop-up display text"
              placeholder="Pop-up text (optional)"
              className="w-full px-3 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={quickStyle}
              onChange={(e) => setQuickStyle(e.target.value as '' | DesignStyleId)}
              aria-label="Animation style for keyword"
              className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-zinc-200"
            >
              <option value="">Style: Inherit Active Style</option>
              {DESIGN_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  Style: {s.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!quickTerms.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#FE2C55] hover:bg-[#E52249] disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Keyword
            </button>
          </div>
        </form>
      )}

      {isEditorOpen && (
        <form
          onSubmit={handleSave}
          className="px-5 py-4 border-b border-[#23262E] bg-[#0F1115] space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-100">
              {editingId ? 'Edit Trigger Rule' : 'New Keyword or Combination Rule'}
            </span>
            <button
              type="button"
              onClick={() => setIsEditorOpen(false)}
              className="text-zinc-400 hover:text-zinc-200 p-1 cursor-pointer"
              aria-label="Close rule form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#16181F] border border-[#252933] rounded-md">
            {(
              [
                { id: 'keyword', label: 'Keyword' },
                { id: 'combo-all', label: 'Word Combo' },
                { id: 'combo-burst', label: 'Hype Burst' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, kind: opt.id }))}
                className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  draft.kind === opt.id
                    ? 'bg-[#262A35] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              {draft.kind === 'combo-all'
                ? 'Required Words (comma separated — all must appear)'
                : draft.kind === 'combo-burst'
                  ? 'Trigger Terms (comma separated — repeated across chat)'
                  : 'Keywords or Aliases (comma separated)'}
            </label>
            <input
              type="text"
              value={draft.termsInput}
              onChange={(e) => setDraft((d) => ({ ...d, termsInput: e.target.value }))}
              placeholder={
                draft.kind === 'combo-all'
                  ? 'word1, word2'
                  : draft.kind === 'combo-burst'
                    ? 'term1, term2'
                    : 'keyword'
              }
              className="w-full px-3 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Pop-up Display Text
              </label>
              <input
                type="text"
                value={draft.displayText}
                onChange={(e) => setDraft((d) => ({ ...d, displayText: e.target.value }))}
                placeholder="Display text"
                className="w-full px-3 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Cooldown (sec)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                step={0.5}
                value={draft.cooldownSec}
                onChange={(e) => setDraft((d) => ({ ...d, cooldownSec: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white"
              />
            </div>
          </div>

          {draft.kind === 'combo-burst' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Mentions Needed
                </label>
                <input
                  type="number"
                  min={2}
                  max={25}
                  value={draft.burstCount}
                  onChange={(e) => setDraft((d) => ({ ...d, burstCount: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Time Window (sec)
                </label>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={draft.burstWindowSec}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, burstWindowSec: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Style Override
              </label>
              <select
                value={draft.styleOverride}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, styleOverride: e.target.value as '' | DesignStyleId }))
                }
                className="w-full px-2.5 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-zinc-200"
              >
                <option value="">Use Global Style</option>
                {DESIGN_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Color Override
              </label>
              <select
                value={draft.colorOverride}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, colorOverride: e.target.value as '' | ColorThemeId }))
                }
                className="w-full px-2.5 py-2 text-xs bg-[#16181F] border border-[#2A2E38] focus:border-[#FE2C55] focus:outline-none rounded-md text-zinc-200"
              >
                <option value="">Use Global Palette</option>
                {Object.values(COLOR_THEMES).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.exactWord}
                onChange={(e) => setDraft((d) => ({ ...d, exactWord: e.target.checked }))}
                className="accent-[#FE2C55] rounded"
              />
              Exact word match
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400">Size</span>
              <input
                type="range"
                min={0.85}
                max={1.45}
                step={0.05}
                value={draft.emphasis}
                onChange={(e) => setDraft((d) => ({ ...d, emphasis: Number(e.target.value) }))}
                className="w-20 accent-[#FE2C55]"
              />
              <span className="text-xs font-mono tabular-nums text-zinc-300 w-9 text-right">
                {Math.round(draft.emphasis * 100)}%
              </span>
            </div>
          </div>

          {formError && <p className="text-xs text-rose-400">{formError}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditorOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#FE2C55] hover:bg-[#E52249] rounded-md transition-colors cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Save Rule'}
            </button>
          </div>
        </form>
      )}

      <div className="px-5 py-3 border-b border-[#23262E] flex items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter rules..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#16181F] border border-[#252933] focus:border-zinc-500 focus:outline-none rounded-md text-zinc-100 placeholder:text-zinc-500"
          />
        </div>
        <div className="flex items-center gap-0.5 p-0.5 bg-[#16181F] border border-[#252933] rounded-md shrink-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'keyword', label: 'Single' },
              { id: 'combos', label: 'Combos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filterKind === tab.id
                  ? 'bg-[#262A35] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-[#1E2129]">
        {filteredRules.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-300">No keywords added yet</p>
            <p className="text-xs text-zinc-500 mt-1">
              Type a keyword above or click Add Combo to create your first TikTok LIVE trigger.
            </p>
          </div>
        ) : (
          filteredRules.map((rule) => {
            const overrideColor = rule.colorOverride
              ? COLOR_THEMES[rule.colorOverride]?.primary
              : undefined;
            return (
              <div
                key={rule.id}
                className={`px-5 py-3.5 transition-colors hover:bg-[#171920] ${
                  rule.enabled ? 'opacity-100' : 'opacity-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-100 truncate">
                        {rule.displayText}
                      </span>
                      {overrideColor && (
                        <span
                          aria-label={`Custom color ${rule.colorOverride}`}
                          className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: overrideColor }}
                        />
                      )}
                    </div>
                    <div className="mt-1 text-xs font-mono text-zinc-300 truncate">
                      {rule.kind === 'combo-all'
                        ? rule.terms.join(' + ')
                        : rule.terms.join(', ')}
                    </div>
                    <div className="mt-1.5 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                      <span>{kindLabel(rule)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{rule.cooldownSec}s cooldown</span>
                      {rule.styleOverride && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{rule.styleOverride} style</span>
                        </>
                      )}
                      {(rule.hitCount ?? 0) > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-zinc-400">
                            {rule.hitCount} triggers
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTestRule(rule)}
                      title="Fire test pop-up"
                      aria-label={`Test ${rule.displayText}`}
                      className="p-2 text-zinc-300 hover:text-white hover:bg-[#252934] rounded-md transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditRule(rule)}
                      title="Edit rule"
                      aria-label={`Edit ${rule.displayText}`}
                      className="p-2 text-zinc-400 hover:text-white hover:bg-[#252934] rounded-md transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      title={rule.enabled ? 'Disable rule' : 'Enable rule'}
                      aria-label={
                        rule.enabled ? `Disable ${rule.displayText}` : `Enable ${rule.displayText}`
                      }
                      className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        rule.enabled
                          ? 'border-[#2E3340] text-zinc-200 hover:bg-[#252934]'
                          : 'border-[#252933] text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {rule.enabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      title="Delete rule"
                      aria-label={`Delete ${rule.displayText}`}
                      className="p-2 text-zinc-500 hover:text-rose-400 hover:bg-[#252934] rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
