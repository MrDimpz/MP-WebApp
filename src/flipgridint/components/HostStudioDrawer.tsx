import { useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  Eye,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BoardSize,
  GamePhase,
  HostSettings,
  TileMode,
} from '@/flipgrid/shared/types';

interface HostStudioDrawerProps {
  open: boolean;
  onClose: () => void;
  phase: GamePhase;
  peeking: boolean;
  settings: HostSettings;
  tiktokUsername: string;
  tiktokState: 'disconnected' | 'connecting' | 'connected' | 'error';
  tiktokError?: string | null;
  botSimActive: boolean;
  onToggleBotSim: () => void;
  onConnectTikTok: (username: string) => void;
  onDisconnectTikTok: () => void;
  onReconnectTikTok: () => void;
  onSetBoardSize: (size: BoardSize) => void;
  onSetTileMode: (mode: TileMode) => void;
  onUpdateSettings: (patch: Partial<HostSettings>) => void;
  onTriggerPeek: () => void;
  onTogglePause: () => void;
  onResetScores: (scope: 'round' | 'all') => void;
}

export function HostStudioDrawer({
  open,
  onClose,
  phase,
  peeking,
  settings,
  tiktokUsername,
  tiktokState,
  tiktokError,
  botSimActive,
  onToggleBotSim,
  onConnectTikTok,
  onDisconnectTikTok,
  onReconnectTikTok,
  onSetBoardSize,
  onSetTileMode,
  onUpdateSettings,
  onTriggerPeek,
  onTogglePause,
  onResetScores,
}: HostStudioDrawerProps) {
  const [usernameInput, setUsernameInput] = useState(tiktokUsername);

  useEffect(() => {
    if (tiktokUsername) {
      setUsernameInput(tiktokUsername);
    }
  }, [tiktokUsername]);

  if (!open) return null;

  const handleConnectSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = usernameInput.trim().replace(/^@+/, '');
    if (!cleaned) return;
    onConnectTikTok(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Host Studio Controls"
      onClick={onClose}
    >
      <aside
        className="fg-scroll relative h-full w-full max-w-md overflow-y-auto border-l-2 border-[#D4A437]/50 bg-[#1B052E] text-[#F5F3F7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#D4A437]/30 bg-[#160426]/95 px-5 py-4 backdrop-blur-sm">
          <div>
            <h2 className="text-lg font-extrabold text-[#F6C915]">
              Host Studio Controls
            </h2>
            <p className="text-xs text-[#C4B5D6]">
              TikTok LIVE chat, board rules &amp; stream pacing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Host Studio"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* 1. TikTok LIVE Bridge */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#F6C915]" />
                TikTok LIVE Chat Bridge
              </h3>
              <span
                className={`text-xs font-bold ${
                  tiktokState === 'connected'
                    ? 'text-emerald-400'
                    : tiktokState === 'connecting'
                      ? 'text-[#F6C915]'
                      : tiktokState === 'error'
                        ? 'text-rose-400'
                        : 'text-[#A793BE]'
                }`}
              >
                {tiktokState === 'connected'
                  ? `Connected @${tiktokUsername}`
                  : tiktokState === 'connecting'
                    ? 'Connecting...'
                    : tiktokState === 'error'
                      ? 'Connection Error'
                      : 'Disconnected'}
              </span>
            </div>

            <form onSubmit={handleConnectSubmit} className="flex items-center gap-2">
              <div className="flex items-center flex-1 min-w-0 rounded-xl bg-[#270942] border border-white/15 px-3 h-11 focus-within:border-[#F6C915]">
                <span className="text-[#A793BE] select-none">@</span>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="tiktok_username"
                  className="w-full bg-transparent text-sm text-white placeholder:text-[#9E8BB5] focus:outline-none ml-1"
                />
              </div>
              {tiktokState === 'connected' ? (
                <button
                  type="button"
                  onClick={onDisconnectTikTok}
                  className="h-11 px-4 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 hover:bg-rose-500/30 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={tiktokState === 'connecting'}
                  className="h-11 px-4 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] disabled:opacity-50 text-[#1D0830] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                >
                  Connect
                </button>
              )}
            </form>

            {tiktokState === 'connected' && (
              <button
                type="button"
                onClick={onReconnectTikTok}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F6C915] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Force Reconnect Bridge
              </button>
            )}

            {tiktokError && (
              <p className="rounded-xl bg-rose-950/60 border border-rose-400/35 px-3 py-2 text-xs text-rose-200 leading-relaxed">
                {tiktokError}
              </p>
            )}

            {/* Bot Chat Simulator */}
            <div className="rounded-xl bg-[#25083E] border border-[#D4A437]/30 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-[#F6C915]" />
                  Live Chat Simulator (Bots)
                </p>
                <p className="text-[11px] text-[#C4B5D6] mt-0.5">
                  Simulate viewers typing coordinates &amp; commands to test your stream
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleBotSim}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  botSimActive
                    ? 'bg-emerald-500 text-white hover:bg-emerald-400'
                    : 'bg-white/10 text-[#F6C915] border border-[#F6C915]/40 hover:bg-white/20'
                }`}
              >
                {botSimActive ? 'Bots ON' : 'Start Bots'}
              </button>
            </div>
          </section>

          {/* 2. Board Layout & Tile Mode */}
          <section className="space-y-3 pt-5 border-t border-white/10">
            <h3 className="text-sm font-extrabold text-white">Board Setup</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSetBoardSize(16)}
                className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                  settings.boardSize === 16
                    ? 'border-[#F6C915] bg-[#F6C915]/15 text-white'
                    : 'border-white/15 bg-[#25083E] text-[#C4B5D6] hover:border-white/30'
                }`}
              >
                <div className="text-sm font-extrabold">4×4 Grid</div>
                <div className="text-[11px] opacity-80">16 Tiles · 8 Pairs</div>
              </button>
              <button
                type="button"
                onClick={() => onSetBoardSize(36)}
                className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                  settings.boardSize === 36
                    ? 'border-[#F6C915] bg-[#F6C915]/15 text-white'
                    : 'border-white/15 bg-[#25083E] text-[#C4B5D6] hover:border-white/30'
                }`}
              >
                <div className="text-sm font-extrabold">6×6 Grid</div>
                <div className="text-[11px] opacity-80">36 Tiles · 18 Pairs</div>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSetTileMode('symbols')}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                  settings.tileMode === 'symbols'
                    ? 'border-[#F6C915] bg-[#F6C915] text-[#1D0830]'
                    : 'border-white/15 bg-[#25083E] text-[#D6CBE2] hover:border-white/30'
                }`}
              >
                Symbols Mode
              </button>
              <button
                type="button"
                onClick={() => onSetTileMode('numbers')}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                  settings.tileMode === 'numbers'
                    ? 'border-[#F6C915] bg-[#F6C915] text-[#1D0830]'
                    : 'border-white/15 bg-[#25083E] text-[#D6CBE2] hover:border-white/30'
                }`}
              >
                Numbers Mode
              </button>
            </div>
          </section>

          {/* 3. Timing & Pacing */}
          <section className="space-y-4 pt-5 border-t border-white/10">
            <h3 className="text-sm font-extrabold text-white">Timing &amp; Pacing</h3>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="fg-reveal-slider" className="text-[#D6CBE2] font-semibold">
                  Mismatch Reveal Delay
                </label>
                <span className="font-mono font-bold text-[#F6C915] tabular-nums">
                  {(settings.revealDurationMs / 1000).toFixed(1)}s
                </span>
              </div>
              <input
                id="fg-reveal-slider"
                type="range"
                min={800}
                max={4000}
                step={200}
                value={settings.revealDurationMs}
                onChange={(e) =>
                  onUpdateSettings({ revealDurationMs: Number(e.target.value) })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="fg-cooldown-slider" className="text-[#D6CBE2] font-semibold">
                  Per-Player Chat Cooldown
                </label>
                <span className="font-mono font-bold text-[#F6C915] tabular-nums">
                  {(settings.playerCooldownMs / 1000).toFixed(1)}s
                </span>
              </div>
              <input
                id="fg-cooldown-slider"
                type="range"
                min={0}
                max={10000}
                step={500}
                value={settings.playerCooldownMs}
                onChange={(e) =>
                  onUpdateSettings({ playerCooldownMs: Number(e.target.value) })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-[#25083E] border border-white/10 px-3.5 py-3 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-white">Auto-Start Next Round</div>
                <div className="text-[11px] text-[#C4B5D6]">
                  Deal a fresh board {settings.autoNextRoundSec}s after a clear
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoNextRound}
                onChange={(e) =>
                  onUpdateSettings({ autoNextRound: e.target.checked })
                }
                className="h-4 w-4 accent-[#F6C915] rounded cursor-pointer"
              />
            </label>
          </section>

          {/* 4. Round & Score Actions */}
          <section className="space-y-2.5 pt-5 border-t border-white/10">
            <h3 className="text-sm font-extrabold text-white">Round &amp; Score Controls</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onTriggerPeek();
                  onClose();
                }}
                disabled={phase !== 'PLAYING' || peeking}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#340A54] border border-[#D4A437]/40 hover:bg-[#461370] disabled:opacity-45 px-3 py-2 text-xs font-bold text-[#F6C915] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                Peek Board (2s)
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#340A54] border border-white/15 hover:bg-[#461370] px-3 py-2 text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {phase === 'PAUSED' ? (
                  <>
                    <Play className="w-4 h-4" />
                    Resume Round
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    Pause Round
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onResetScores('round')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-[#D6CBE2] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Round
              </button>
              <button
                type="button"
                onClick={() => onResetScores('all')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-400/35 hover:bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Session
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
