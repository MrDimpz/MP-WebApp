import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Grid3X3,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Send,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import {
  BroadcastMode,
  ChromaBackdrop,
  CityThemeId,
  GamePhase,
} from '../types/game';
import { CITY_THEMES, THEME_ORDER } from '../three/themes';

interface BottomControlDockProps {
  phase: GamePhase;
  isPaused: boolean;
  isMuted: boolean;
  chatOpen: boolean;
  isLiveConnected: boolean;
  liveStreamerHandle?: string | null;
  showBlueprintGrid: boolean;
  broadcastMode: BroadcastMode;
  chromaBackdrop: ChromaBackdrop;
  gridSize: 4 | 5;
  themeId: CityThemeId;
  username: string;
  feedbackBanner: { text: string; tone: 'success' | 'info' | 'warn' } | null;
  onUsernameChange: (name: string) => void;
  onSubmitAnswer: (answer: string) => void;
  onTogglePause: () => void;
  onSkipQuestion: () => void;
  onToggleMute: () => void;
  onToggleChat: () => void;
  onToggleBlueprintGrid: () => void;
  onChangeBroadcastMode: (mode: BroadcastMode) => void;
  onToggleChromaBackdrop: () => void;
  onChangeGridSize: (size: 4 | 5) => void;
  onChangeTheme: (theme: CityThemeId) => void;
  onOpenQuestionEditor: () => void;
  onResetCity: () => void;
  isVertical: boolean;
}

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  phase,
  isPaused,
  isMuted,
  chatOpen,
  isLiveConnected,
  liveStreamerHandle,
  showBlueprintGrid,
  broadcastMode,
  chromaBackdrop,
  gridSize,
  themeId,
  username,
  feedbackBanner,
  onUsernameChange,
  onSubmitAnswer,
  onTogglePause,
  onSkipQuestion,
  onToggleMute,
  onToggleChat,
  onToggleBlueprintGrid,
  onChangeBroadcastMode,
  onToggleChromaBackdrop,
  onChangeGridSize,
  onChangeTheme,
  onOpenQuestionEditor,
  onResetCity,
  isVertical,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [answerDraft, setAnswerDraft] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = answerDraft.trim();
    if (!cleaned) return;
    onSubmitAnswer(cleaned);
    setAnswerDraft('');
  };

  return (
    <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex flex-col items-center">
      {/* Subtle inline answer feedback banner */}
      {feedbackBanner && !collapsed && (
        <div
          className={`animate-hud-pop mb-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border shadow-sm ${
            feedbackBanner.tone === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : feedbackBanner.tone === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-white/95 border-slate-200 text-slate-800'
          }`}
        >
          {feedbackBanner.text}
        </div>
      )}

      {/* Collapse / Expand Cinema Toggle Tab */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="pointer-events-auto mb-1.5 flex items-center gap-1 px-3 py-1 rounded-t-xl rounded-b-lg bg-white/92 hover:bg-white border border-slate-200/90 text-[11px] font-semibold text-slate-600 hover:text-slate-900 shadow-sm transition-colors cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            Hide Controls
          </>
        )}
      </button>

      {!collapsed && (
        <div
          className={`pointer-events-auto bg-white/95 border border-slate-200/90 shadow-[0_14px_38px_-12px_rgba(15,23,42,0.22)] rounded-2xl p-2.5 sm:p-3 space-y-2.5 ${
            isVertical ? 'w-full' : 'max-w-[980px] w-full'
          }`}
        >
          {/* Row 1: Direct Play Bar (Username + Answer Input + Submit) */}
          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-2 flex-wrap sm:flex-nowrap"
          >
            <input
              type="text"
              value={username}
              onChange={(e) => onUsernameChange(e.target.value.slice(0, 16))}
              aria-label="Your builder username"
              placeholder="Username"
              className="w-[116px] sm:w-[140px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
            />
            <input
              type="text"
              value={answerDraft}
              onChange={(e) => setAnswerDraft(e.target.value)}
              aria-label="Type your trivia answer"
              placeholder={
                phase === 'LOBBY'
                  ? 'Type !play to join and claim your plot...'
                  : 'Type !play to join, or answer A / B / C / D...'
              }
              className="flex-1 min-w-[140px] px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>

          {/* Row 2: Compact Director Control Bar */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
            {/* Playback Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={isPaused ? 'Resume round' : 'Pause round'}
              >
                {isPaused || phase === 'LOBBY' ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    {phase === 'LOBBY' ? 'Start' : 'Resume'}
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onSkipQuestion}
                disabled={phase === 'LOBBY' || phase === 'CITY_COMPLETE'}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                title="Skip to next phase"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Skip
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                title={isMuted ? 'Unmute sound' : 'Mute sound'}
                aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-600" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleChat}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  chatOpen
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Live Chat
                {isLiveConnected && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                )}
              </button>

              <LiveOverlayButton
                gameTitle="Quiz City"
                gameSlug="quizcity"
                streamerHandle={liveStreamerHandle}
                recommendedSize="1280 × 720 or 720 × 1280"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300/80 text-amber-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              />
            </div>

            {/* Broadcast Aspect Ratio, Theme Selector & Grid Tools */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* 4-Theme 3D Shader & Palette Selector */}
              <div
                className="flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/70"
                role="group"
                aria-label="3D city visual theme"
              >
                {THEME_ORDER.map((id) => {
                  const cfg = CITY_THEMES[id];
                  const active = themeId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeTheme(id)}
                      title={`Switch to ${cfg.label} theme`}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-black/15 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${cfg.swatchHex} 48%, ${cfg.accentSwatchHex} 52%)`,
                        }}
                      />
                      <span>{cfg.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Aspect Ratio Segmented Switch */}
              <div
                className="flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/70"
                role="group"
                aria-label="Broadcast aspect ratio"
              >
                {(
                  [
                    ['16:9', '16:9'],
                    ['9:16', '9:16'],
                    ['chroma', 'Chroma'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeBroadcastMode(mode)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      broadcastMode === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {broadcastMode === 'chroma' && (
                <button
                  type="button"
                  onClick={onToggleChromaBackdrop}
                  className="px-2 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  title="Switch between transparent preview and green key backdrop"
                >
                  {chromaBackdrop === 'checker' ? 'Transparent' : 'Green Key'}
                </button>
              )}

              {/* Grid Size Toggle */}
              <div
                className="flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/70"
                role="group"
                aria-label="City grid size"
              >
                {([4, 5] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onChangeGridSize(sz)}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      gridSize === sz
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleBlueprintGrid}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showBlueprintGrid
                    ? 'bg-sky-100 text-sky-900 hover:bg-sky-200'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                title="Toggle Missing Piece blueprint grid lines"
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                Grid
              </button>

              <button
                type="button"
                onClick={onOpenQuestionEditor}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Add or edit custom trivia questions"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Questions
              </button>

              <button
                type="button"
                onClick={onResetCity}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Reset city board and start fresh"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
