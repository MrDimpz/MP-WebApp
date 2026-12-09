import React, { useState } from 'react';
import {
  Edit3,
  FastForward,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sliders,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import type {
  GameConfig,
  PointlessAnswer,
  PointlessQuestion,
  PointlessWsStatus,
  RoundKind,
} from '../types/game';

interface HostDrawerProps {
  open: boolean;
  onClose: () => void;
  config: GameConfig;
  onChangeConfig: (next: GameConfig) => void;
  onForceRevealNow: () => void;
  onLoadCustomQuestion: (q: PointlessQuestion) => void;
  onRestartShow: () => void;
  onReturnToSetup: () => void;
  autoPlay: boolean;
  onToggleAutoPlay: () => void;
  liveHandle: string;
  onChangeLiveHandle: (val: string) => void;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onReconnectLive: () => void;
  wsUrl: string;
  onChangeWsUrl: (val: string) => void;
  wsStatus: PointlessWsStatus;
  onConnectWs: () => void;
  onDisconnectWs: () => void;
}

export const HostDrawer: React.FC<HostDrawerProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  onForceRevealNow,
  onLoadCustomQuestion,
  onRestartShow,
  onReturnToSetup,
  autoPlay,
  onToggleAutoPlay,
  liveHandle,
  onChangeLiveHandle,
  isLiveConnected,
  isLiveConnecting,
  liveError,
  onConnectLive,
  onDisconnectLive,
  onReconnectLive,
  wsUrl,
  onChangeWsUrl,
  wsStatus,
  onConnectWs,
  onDisconnectWs,
}) => {
  // Custom question builder state
  const [customKind, setCustomKind] = useState<RoundKind>('OPEN');
  const [customTitle, setCustomTitle] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [customRows, setCustomRows] = useState<
    Array<{ text: string; score: number; clue: string }>
  >([
    { text: '', score: 42, clue: '' },
    { text: '', score: 18, clue: '' },
    { text: '', score: 6, clue: '' },
    { text: '', score: 0, clue: '' },
  ]);
  const [customMsg, setCustomMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleLoadCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const validAnswers: PointlessAnswer[] = customRows
      .filter((r) => r.text.trim().length > 0)
      .map((r, i) => ({
        id: `custom-ans-${Date.now()}-${i}`,
        text: r.text.trim(),
        score: Math.max(0, Math.min(99, Number(r.score) || 0)),
        clue: customKind === 'BOARD' ? r.clue.trim() || `Clue #${i + 1}` : undefined,
        aliases: [],
      }));

    if (!customPrompt.trim() || validAnswers.length < 2) {
      setCustomMsg('Add a prompt and at least 2 answers (include a 0-point answer!).');
      return;
    }

    const q: PointlessQuestion = {
      id: `custom-${Date.now()}`,
      kind: customKind,
      category: 'Custom',
      title: customTitle.trim() || 'Custom Round',
      prompt: customPrompt.trim(),
      surveyLine: 'We gave 100 people 100 seconds to answer this custom question...',
      cohostNote: 'Custom question loaded directly from Studio Controls.',
      answers: validAnswers,
    };

    onLoadCustomQuestion(q);
    setCustomMsg('Loaded custom question live onto the board!');
    window.setTimeout(() => setCustomMsg(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0B0115]/75 backdrop-blur-sm">
      <div className="w-full max-w-md h-full bg-gradient-to-b from-[#23063C] to-[#12031E] border-l border-[#F6C915]/35 text-white flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#F6C915]/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#F6C915]" />
            <h3 className="font-pl-display text-xl font-bold uppercase tracking-wide">
              Studio Controls
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            aria-label="Close Studio Controls"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto pl-scroll p-5 space-y-6">
          {/* TikTok LIVE Direct Bridge */}
          <section className="rounded-xl bg-[#160426] border border-[#F6C915]/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                <Radio
                  className={`w-4 h-4 ${
                    isLiveConnected ? 'text-emerald-400 animate-pulse' : 'text-[#F6C915]'
                  }`}
                />
                <span>TikTok LIVE Chat</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                  isLiveConnected
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : isLiveConnecting
                      ? 'bg-[#F6C915]/20 text-[#FFE47A]'
                      : 'bg-white/10 text-[#C8B2DE]'
                }`}
              >
                {isLiveConnected
                  ? 'Connected'
                  : isLiveConnecting
                    ? 'Connecting...'
                    : 'Offline'}
              </span>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={liveHandle}
                onChange={(e) => onChangeLiveHandle(e.target.value)}
                placeholder="@tiktok_handle"
                className="flex-1 px-3 py-2 rounded-lg bg-[#0E0218] border border-[#F6C915]/30 text-xs font-semibold text-white placeholder-[#8B6BA8] focus:outline-none focus:border-[#F6C915]"
              />
              {isLiveConnected ? (
                <>
                  <button
                    type="button"
                    onClick={onReconnectLive}
                    className="px-2.5 rounded-lg bg-[#2B0944] hover:bg-[#3B1061] border border-[#F6C915]/30 text-[#FFE47A] cursor-pointer"
                    title="Reconnect stream"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectLive}
                    className="px-3 rounded-lg bg-red-600/80 hover:bg-red-600 text-xs font-extrabold cursor-pointer"
                  >
                    Stop
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onConnectLive}
                  disabled={isLiveConnecting || !liveHandle.trim()}
                  className="px-3.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-45 text-[#220636] text-xs font-extrabold uppercase cursor-pointer"
                >
                  Connect
                </button>
              )}
            </div>

            {liveError && (
              <div className="text-[11px] font-semibold text-red-400">{liveError}</div>
            )}

            {/* Local TikFinity WS Fallback */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#C8B2DE]">
                <span className="inline-flex items-center gap-1 font-bold">
                  <Wifi className="w-3 h-3 text-[#F6C915]" />
                  <span>TikFinity Local WebSocket</span>
                </span>
                <span className="font-pl-mono text-[10px]">{wsStatus}</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={wsUrl}
                  onChange={(e) => onChangeWsUrl(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0E0218] border border-white/15 text-[11px] font-pl-mono text-white"
                />
                {wsStatus === 'CONNECTED' ? (
                  <button
                    type="button"
                    onClick={onDisconnectWs}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600/80 text-[11px] font-bold cursor-pointer"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onConnectWs}
                    className="px-2.5 py-1.5 rounded-lg bg-[#360E57] hover:bg-[#491573] border border-[#F6C915]/30 text-[11px] font-bold text-[#FFE47A] cursor-pointer"
                  >
                    Connect WS
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Show Flow & Automation Controls */}
          <section className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
              Show Flow Controls
            </div>

            <button
              type="button"
              onClick={onToggleAutoPlay}
              className={`w-full py-2.5 px-3 rounded-xl border text-xs font-extrabold uppercase tracking-wider flex items-center justify-between cursor-pointer transition-colors ${
                autoPlay
                  ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                  : 'bg-[#160426] border-[#F6C915]/25 text-[#D5BEEB] hover:border-[#F6C915]/55'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Repeat className="w-4 h-4" />
                <span>Auto-Play Show Progression</span>
              </span>
              <span>{autoPlay ? 'ON' : 'OFF'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onForceRevealNow();
                  onClose();
                }}
                className="py-2.5 px-3 rounded-xl bg-[#F6C915] hover:bg-[#FFE47A] text-[#220636] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Reveal Column</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestartShow();
                  onClose();
                }}
                className="py-2.5 px-3 rounded-xl bg-[#2B0944] hover:bg-[#3B1061] border border-[#F6C915]/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart Show</span>
              </button>
            </div>

            <div className="rounded-xl bg-[#160426] border border-[#F6C915]/20 px-3.5 py-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#D5BEEB]">
                  Answer Timer (starts at 30s)
                </span>
                <span className="font-pl-mono text-xs font-extrabold text-[#F6C915] tabular-nums">
                  {Math.max(30, config.guessTimer)}s
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={config.guessTimer <= 30}
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      guessTimer: Math.max(30, config.guessTimer - 5),
                    })
                  }
                  className="px-2 py-1 rounded bg-[#2B0944] hover:bg-[#3B1061] disabled:opacity-35 text-[#FFE47A] font-pl-mono text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  −5s
                </button>
                <input
                  type="range"
                  min={30}
                  max={120}
                  step={5}
                  value={Math.max(30, config.guessTimer)}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      guessTimer: Math.max(30, Number(e.target.value)),
                    })
                  }
                  aria-label="Answer timer seconds"
                  className="flex-1 accent-[#F6C915] cursor-pointer"
                />
                <button
                  type="button"
                  disabled={config.guessTimer >= 120}
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      guessTimer: Math.min(120, Math.max(30, config.guessTimer) + 5),
                    })
                  }
                  className="px-2 py-1 rounded bg-[#2B0944] hover:bg-[#3B1061] disabled:opacity-35 text-[#FFE47A] font-pl-mono text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  +5s
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[30, 45, 60, 90].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, guessTimer: sec })}
                    className={`py-1 rounded text-xs font-pl-mono font-bold cursor-pointer ${
                      config.guessTimer === sec
                        ? 'bg-[#F6C915] text-[#220636]'
                        : 'bg-[#2B0944] text-[#D5BEEB]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onReturnToSetup();
                onClose();
              }}
              className="w-full py-2 rounded-xl bg-red-950/45 hover:bg-red-900/55 border border-red-500/40 text-red-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Return to Studio Setup
            </button>
          </section>

          {/* Custom Question Builder */}
          <section className="space-y-3 pt-2 border-t border-[#F6C915]/20">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
              <Edit3 className="w-4 h-4" />
              <span>Custom Pointless Question Builder</span>
            </div>

            <form onSubmit={handleLoadCustom} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                {(['OPEN', 'BOARD'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCustomKind(k)}
                    className={`py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      customKind === k
                        ? 'bg-[#F6C915] border-[#FFE47A] text-[#220636]'
                        : 'bg-[#160426] border-[#F6C915]/25 text-[#D5BEEB]'
                    }`}
                  >
                    {k === 'OPEN' ? 'Open Round' : 'Clue Board'}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Round Title (e.g. 90s Sitcoms)"
                className="w-full px-3 py-2 rounded-lg bg-[#0E0218] border border-[#F6C915]/25 text-xs text-white placeholder-[#8B6BA8]"
              />

              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Prompt shown on board..."
                className="w-full px-3 py-2 rounded-lg bg-[#0E0218] border border-[#F6C915]/25 text-xs text-white placeholder-[#8B6BA8]"
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#C8B2DE]">
                  <span>Answers & 100-Person Scores (0 = Pointless)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomRows((prev) => [...prev, { text: '', score: 0, clue: '' }])
                    }
                    className="inline-flex items-center gap-0.5 text-[#F6C915] font-bold hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Row
                  </button>
                </div>

                {customRows.map((row, idx) => (
                  <div key={idx} className="flex gap-1.5 items-center">
                    {customKind === 'BOARD' && (
                      <input
                        type="text"
                        value={row.clue}
                        onChange={(e) =>
                          setCustomRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, clue: e.target.value } : r
                            )
                          )
                        }
                        placeholder="Clue"
                        className="w-24 px-2 py-1.5 rounded bg-[#0E0218] border border-white/15 text-xs text-white"
                      />
                    )}
                    <input
                      type="text"
                      value={row.text}
                      onChange={(e) =>
                        setCustomRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, text: e.target.value } : r
                          )
                        )
                      }
                      placeholder={`Answer ${idx + 1}`}
                      className="flex-1 px-2.5 py-1.5 rounded bg-[#0E0218] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={row.score}
                      onChange={(e) =>
                        setCustomRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, score: Number(e.target.value) } : r
                          )
                        )
                      }
                      className="w-14 px-2 py-1.5 rounded bg-[#0E0218] border border-white/15 text-xs font-pl-mono text-center text-[#FFE47A]"
                    />
                    {customRows.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCustomRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                        aria-label="Remove row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] hover:brightness-105 text-[#220636] font-extrabold text-xs uppercase tracking-wider cursor-pointer"
              >
                Load Question Onto Stage
              </button>

              {customMsg && (
                <div className="text-xs font-semibold text-emerald-400">{customMsg}</div>
              )}
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};
