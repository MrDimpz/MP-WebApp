import React, { useState } from 'react';
import {
  Bot,
  Edit3,
  Layers,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  getFeudCategoryCycleStatus,
  getMatchingMainCount,
  resetFeudCategoryTracker,
  useFeudMeta,
} from '../lib/questionApi';
import type { FeudWsStatus, GameConfig, SurveyAnswer, SurveyQuestion } from '../types/game';

interface HostDrawerProps {
  open: boolean;
  onClose: () => void;
  config: GameConfig;
  onChangeConfig: (next: GameConfig) => void;
  liveHandle: string;
  onChangeLiveHandle: (val: string) => void;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onForceReconnectLive: () => void;
  wsUrl: string;
  onChangeWsUrl: (val: string) => void;
  wsStatus: FeudWsStatus;
  wsError: string | null;
  wsMessageCount: number;
  onConnectWs: () => void;
  onDisconnectWs: () => void;
  onLoadCustomQuestion: (question: SurveyQuestion) => void;
  onTriggerBotBurst: () => void;
  onRestartMatch: () => void;
}

export const HostDrawer: React.FC<HostDrawerProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  liveHandle,
  onChangeLiveHandle,
  isLiveConnected,
  isLiveConnecting,
  liveError,
  onConnectLive,
  onDisconnectLive,
  onForceReconnectLive,
  wsUrl,
  onChangeWsUrl,
  wsStatus,
  wsError,
  wsMessageCount,
  onConnectWs,
  onDisconnectWs,
  onLoadCustomQuestion,
  onTriggerBotBurst,
  onRestartMatch,
}) => {
  const [customPrompt, setCustomPrompt] = useState('');
  const [customCategory, setCustomCategory] = useState('Custom Live Survey');
  const [customRows, setCustomRows] = useState<Array<{ text: string; points: string }>>([
    { text: '', points: '35' },
    { text: '', points: '25' },
    { text: '', points: '18' },
    { text: '', points: '12' },
    { text: '', points: '6' },
    { text: '', points: '4' },
  ]);
  const [customError, setCustomError] = useState<string | null>(null);
  const [cycleVersion, setCycleVersion] = useState(0);
  const feudMeta = useFeudMeta();

  if (!open) return null;

  const selectedCategories = config.selectedCategories ?? [];
  const matchingMainCount = getMatchingMainCount(
    feudMeta.categories,
    selectedCategories,
    feudMeta.mainCount
  );
  void cycleVersion;
  const cycleStatus = getFeudCategoryCycleStatus(feudMeta.categories, selectedCategories);

  const toggleCategory = (categoryName: string) => {
    const exists = selectedCategories.includes(categoryName);
    const next = exists
      ? selectedCategories.filter((c) => c !== categoryName)
      : [...selectedCategories, categoryName];
    onChangeConfig({ ...config, selectedCategories: next });
  };

  const handleLoadCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = customPrompt.trim();
    if (!prompt) {
      setCustomError('Enter a survey question prompt.');
      return;
    }
    const validRows = customRows
      .map((r) => ({ text: r.text.trim(), points: Math.max(1, Number(r.points) || 10) }))
      .filter((r) => r.text.length > 0);
    if (validRows.length < 3) {
      setCustomError('Enter at least 3 survey answers.');
      return;
    }
    validRows.sort((a, b) => b.points - a.points);
    const answers: SurveyAnswer[] = validRows.slice(0, 10).map((row, idx) => ({
      id: `custom-${Date.now()}-${idx + 1}`,
      rank: idx + 1,
      text: row.text,
      points: row.points,
      synonyms: [],
    }));
    const q: SurveyQuestion = {
      id: `custom-q-${Date.now()}`,
      type: answers.length >= 9 ? 'final' : 'main',
      category: customCategory.trim() || 'Custom Live Survey',
      prompt,
      answers,
      botDecoys: ['pizza', 'coffee', 'phone', 'sleep', 'music', 'car'],
    };
    setCustomError(null);
    onLoadCustomQuestion(q);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Feud Live Host Studio Controls"
    >
      <div
        className="w-full max-w-md h-full bg-[#160524] border-l-2 border-[#F6C915]/45 text-white flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-[#F6C915]/25 bg-[#23073B] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F6C915]" />
            <h2 className="font-feud-display text-lg font-bold uppercase tracking-wider">
              Host Studio Controls
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Host Controls"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto feud-scroll p-4 space-y-5 text-xs">
          {/* 1. Direct TikTok LIVE Chat Bridge */}
          <div className="rounded-xl bg-[#24083B] border border-[#F6C915]/30 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[#FFE47A]">
                <Radio
                  className={`w-3.5 h-3.5 ${
                    isLiveConnected ? 'text-emerald-400 animate-pulse' : 'text-[#F6C915]'
                  }`}
                />
                TikTok LIVE Chat Bridge
              </span>
              <span
                className={`text-[10px] font-bold uppercase ${
                  isLiveConnected ? 'text-emerald-300' : 'text-[#C8B2DE]'
                }`}
              >
                {isLiveConnected ? 'Connected' : isLiveConnecting ? 'Connecting…' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={liveHandle}
                onChange={(e) => onChangeLiveHandle(e.target.value)}
                placeholder="@tiktokhandle"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#140322] border border-white/15 text-xs text-white placeholder-[#9E85B8] focus:outline-none focus:border-[#F6C915]"
              />
              {isLiveConnected ? (
                <button
                  type="button"
                  onClick={onDisconnectLive}
                  className="px-3 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-bold cursor-pointer whitespace-nowrap"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isLiveConnecting || !liveHandle.trim()}
                  onClick={onConnectLive}
                  className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-[#052E16] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Connect
                </button>
              )}
            </div>

            {isLiveConnected && (
              <button
                type="button"
                onClick={onForceReconnectLive}
                className="w-full py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[#FFE47A] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Force Reconnect Stream
              </button>
            )}

            {liveError && <p className="text-rose-300 font-semibold">{liveError}</p>}
          </div>

          {/* 2. Local TikFinity / BetterTok WebSocket Bridge */}
          <div className="rounded-xl bg-[#24083B] border border-white/15 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-white">
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                Local TikFinity WebSocket
              </span>
              <span className="text-[10px] font-feud-mono text-[#C8B2DE]">
                {wsStatus} {wsMessageCount > 0 ? `(${wsMessageCount})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={wsUrl}
                onChange={(e) => onChangeWsUrl(e.target.value)}
                placeholder="ws://localhost:21213"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#140322] border border-white/15 font-feud-mono text-xs text-white focus:outline-none focus:border-[#F6C915]"
              />
              {wsStatus === 'CONNECTED' ? (
                <button
                  type="button"
                  onClick={onDisconnectWs}
                  className="px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 font-bold cursor-pointer"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectWs}
                  className="px-3 py-2 rounded-lg bg-[#F6C915] text-[#1D0830] font-extrabold cursor-pointer"
                >
                  Connect
                </button>
              )}
            </div>
            {wsError && <p className="text-rose-300 font-semibold">{wsError}</p>}
          </div>

          {/* 3. Live Rules & Quick Host Actions */}
          <div className="rounded-xl bg-[#24083B] border border-white/15 p-3.5 space-y-3">
            <div className="font-extrabold uppercase tracking-wider text-[#FFE47A]">
              Live Match Controls
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-bold">
                <span>Final Round Threshold</span>
                <span className="font-feud-mono text-[#FFE47A]">{config.threshold} pts</span>
              </div>
              <input
                type="range"
                min={50}
                max={350}
                step={25}
                value={config.threshold}
                onChange={(e) =>
                  onChangeConfig({ ...config, threshold: Number(e.target.value) })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-bold">
                <span>Guess Timer per Try</span>
                <span className="font-feud-mono text-[#FFE47A]">{config.guessTimer}s</span>
              </div>
              <input
                type="range"
                min={10}
                max={60}
                step={5}
                value={config.guessTimer}
                onChange={(e) =>
                  onChangeConfig({ ...config, guessTimer: Number(e.target.value) })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#F5EFFC]">
                  <Layers className="w-3.5 h-3.5 text-[#F6C915]" />
                  <span>Survey Categories</span>
                </span>
                <span className="font-feud-mono text-[11px] text-[#FFE47A] tabular-nums">
                  {selectedCategories.length === 0
                    ? `All (${feudMeta.mainCount})`
                    : `${selectedCategories.length} · ${matchingMainCount} rounds`}
                </span>
              </div>
              <div className="rounded-lg bg-[#140322] border border-white/12 p-2 max-h-[136px] overflow-y-auto feud-scroll">
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ ...config, selectedCategories: [] })}
                    className={`px-2 py-1 rounded-md border text-[11px] font-bold transition-colors cursor-pointer ${
                      selectedCategories.length === 0
                        ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830]'
                        : 'bg-[#24073D] border-white/12 text-[#E5D8F5] hover:border-[#F6C915]/45'
                    }`}
                  >
                    All ({feudMeta.categories.length})
                  </button>
                  {feudMeta.categories.map((cat) => {
                    const active = selectedCategories.includes(cat.name);
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => toggleCategory(cat.name)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3C1062] border-[#F6C915] text-[#FFE47A]'
                            : 'bg-[#210638]/85 border-white/10 text-[#D8C5EC] hover:border-[#F6C915]/40'
                        }`}
                      >
                        <span>{cat.name}</span>
                        <span className="font-feud-mono text-[10px] opacity-75 tabular-nums">
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#C8B2DE]">
                <span className="tabular-nums">
                  No-repeat tracker: {cycleStatus.remainingCount} of {cycleStatus.totalCount}{' '}
                  categories left before reshuffle
                </span>
                {cycleStatus.usedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      resetFeudCategoryTracker();
                      setCycleVersion((v) => v + 1);
                    }}
                    className="text-[#FFE47A] hover:text-white font-bold underline underline-offset-2 shrink-0 cursor-pointer"
                  >
                    Reset Cycle
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onTriggerBotBurst}
                className="py-2 px-3 rounded-lg bg-[#340A54] hover:bg-[#46116E] border border-[#F6C915]/40 text-[#FFE47A] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" /> Test Chat Burst
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestartMatch();
                  onClose();
                }}
                className="py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Match
              </button>
            </div>
          </div>

          {/* 4. Custom Live Survey Question Creator */}
          <form
            onSubmit={handleLoadCustom}
            className="rounded-xl bg-[#24083B] border border-[#F6C915]/30 p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[#FFE47A]">
              <Edit3 className="w-3.5 h-3.5" />
              <span>Load Custom Survey Question</span>
            </div>

            <input
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="Category (e.g. Pop Culture)"
              className="w-full px-3 py-1.5 rounded-lg bg-[#140322] border border-white/15 text-xs text-white focus:outline-none focus:border-[#F6C915]"
            />

            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Name something people always forget on vacation..."
              className="w-full px-3 py-2 rounded-lg bg-[#140322] border border-white/15 text-xs text-white focus:outline-none focus:border-[#F6C915]"
            />

            <div className="space-y-1.5">
              {customRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <span className="w-5 text-[11px] font-feud-mono text-[#FFE47A]">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={row.text}
                    onChange={(e) =>
                      setCustomRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, text: e.target.value } : r))
                      )
                    }
                    placeholder={`Answer ${idx + 1}`}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#140322] border border-white/15 text-xs text-white focus:outline-none focus:border-[#F6C915]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={row.points}
                    onChange={(e) =>
                      setCustomRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, points: e.target.value } : r))
                      )
                    }
                    className="w-14 px-2 py-1.5 rounded-lg bg-[#140322] border border-white/15 font-feud-mono text-xs text-[#FFE47A] text-center focus:outline-none focus:border-[#F6C915]"
                  />
                  {customRows.length > 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        setCustomRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove answer row"
                      className="p-1 text-rose-300 hover:text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {customRows.length < 10 && (
              <button
                type="button"
                onClick={() =>
                  setCustomRows((prev) => [...prev, { text: '', points: '5' }])
                }
                className="w-full py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#E5D8F5] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Answer Slot
              </button>
            )}

            {customError && <p className="text-rose-300 font-semibold">{customError}</p>}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-extrabold uppercase tracking-wider cursor-pointer shadow"
            >
              Start Round With Custom Survey
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
