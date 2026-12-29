import React, { useState } from 'react';
import {
  X,
  Radio,
  Wifi,
  WifiOff,
  RefreshCw,
  Bot,
  Play,
  Square,
  Send,
  Sparkles,
  Heart,
  Gift,
  Sliders,
  Edit3,
  SkipForward,
  Eye,
  RotateCcw,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import { PUZZLE_CATEGORIES, PUZZLE_BANK } from '@/grandwheel/data/puzzles';
import { GwIntSettings, WsConnectionStatus } from '../types';

interface HostDrawerProps {
  open: boolean;
  onClose: () => void;
  liveHandle: string;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  onLiveHandleChange: (handle: string) => void;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onForceReconnectLive: () => void;
  wsUrl: string;
  wsStatus: WsConnectionStatus;
  wsError: string | null;
  wsMessageCount: number;
  onWsUrlChange: (url: string) => void;
  onConnectWs: () => void;
  onDisconnectWs: () => void;
  simRunning: boolean;
  onToggleSim: () => void;
  onSimulateAction: (
    action: 'consonant' | 'solve' | 'likes' | 'rose1' | 'rose5'
  ) => void;
  onManualChatSubmit: (username: string, message: string) => void;
  settings: GwIntSettings;
  onUpdateSettings: (patch: Partial<GwIntSettings>) => void;
  onOpenCustomPuzzle: () => void;
  onRevealRandomLetter: () => void;
  onSolveRevealBoard: () => void;
  onNextRound: () => void;
  onResetSessionScores: () => void;
}

export const HostDrawer: React.FC<HostDrawerProps> = ({
  open,
  onClose,
  liveHandle,
  isLiveConnected,
  isLiveConnecting,
  liveError,
  onLiveHandleChange,
  onConnectLive,
  onDisconnectLive,
  onForceReconnectLive,
  wsUrl,
  wsStatus,
  wsError,
  wsMessageCount,
  onWsUrlChange,
  onConnectWs,
  onDisconnectWs,
  simRunning,
  onToggleSim,
  onSimulateAction,
  onManualChatSubmit,
  settings,
  onUpdateSettings,
  onOpenCustomPuzzle,
  onRevealRandomLetter,
  onSolveRevealBoard,
  onNextRound,
  onResetSessionScores,
}) => {
  const [testUser, setTestUser] = useState('Nora W.');
  const [testMsg, setTestMsg] = useState('');

  if (!open) return null;

  const handleTestSend = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = testMsg.trim();
    if (!msg) return;
    onManualChatSubmit(testUser.trim() || 'TestViewer', msg);
    setTestMsg('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Host Studio Controls"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md h-full bg-[#160524] text-[#FAF7FF] border-l border-[#F6C915]/30 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3.5 bg-gradient-to-r from-[#2B0944] to-[#1B052C] border-b border-[#F6C915]/25 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F6C915]/15 border border-[#F6C915]/40 flex items-center justify-center text-[#F6C915]">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-gw-display text-lg font-bold tracking-wider uppercase text-[#FFE47A] leading-none">
                Host Studio Controls
              </h2>
              <p className="text-[11px] text-[#C8B2DE] mt-0.5">
                TikTok LIVE · TikFinity · Simulator · Show Rules
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#E5D8F5] flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close Host Controls"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. Direct TikTok LIVE Connection */}
          <section className="rounded-xl bg-[#220838] border border-[#F6C915]/25 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio
                  className={`w-4 h-4 ${
                    isLiveConnected ? 'text-emerald-400 animate-pulse' : 'text-[#F6C915]'
                  }`}
                />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                  TikTok LIVE Bridge
                </h3>
              </div>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  isLiveConnected
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : isLiveConnecting
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    : 'bg-white/10 text-[#C8B2DE]'
                }`}
              >
                {isLiveConnected ? 'LIVE' : isLiveConnecting ? 'Connecting...' : 'Offline'}
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={liveHandle}
                onChange={(e) => onLiveHandleChange(e.target.value)}
                placeholder="@yourtiktokhandle"
                className="flex-1 min-w-0 rounded-lg bg-[#140322] border border-[#5B2C82]/70 focus:border-[#F6C915] px-3 py-2 text-xs font-semibold text-white placeholder-[#8B6FA3] focus:outline-none"
              />
              {isLiveConnected ? (
                <button
                  type="button"
                  onClick={onDisconnectLive}
                  className="px-3 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectLive}
                  disabled={isLiveConnecting}
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  Connect
                </button>
              )}
            </div>

            {isLiveConnected && (
              <button
                type="button"
                onClick={onForceReconnectLive}
                className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-[#D6CBE2] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Force Reconnect Chat Stream
              </button>
            )}

            {liveError && (
              <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded-lg px-2.5 py-1.5">
                {liveError}
              </p>
            )}
          </section>

          {/* 2. TikFinity / Local WebSocket Bridge */}
          <section className="rounded-xl bg-[#220838] border border-[#5B2C82]/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {wsStatus === 'CONNECTED' ? (
                  <Wifi className="w-4 h-4 text-emerald-400" />
                ) : (
                  <WifiOff className="w-4 h-4 text-[#B79AD4]" />
                )}
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#E9D5FF]">
                  TikFinity / Local WebSocket
                </h3>
              </div>
              <span className="text-[10px] font-semibold text-[#B79AD4]">
                {wsStatus === 'CONNECTED' ? `${wsMessageCount} msgs` : wsStatus}
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={wsUrl}
                onChange={(e) => onWsUrlChange(e.target.value)}
                placeholder="ws://localhost:21213"
                className="flex-1 min-w-0 rounded-lg bg-[#140322] border border-[#5B2C82]/70 focus:border-[#F6C915] px-3 py-2 text-xs font-mono text-white placeholder-[#8B6FA3] focus:outline-none"
              />
              {wsStatus === 'CONNECTED' ? (
                <button
                  type="button"
                  onClick={onDisconnectWs}
                  className="px-3 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectWs}
                  className="px-3 py-2 rounded-lg bg-[#3B105E] hover:bg-[#4D177A] border border-[#F6C915]/35 text-[#FFE47A] text-xs font-bold cursor-pointer shrink-0"
                >
                  Link WS
                </button>
              )}
            </div>

            {wsError && (
              <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded-lg px-2.5 py-1.5">
                {wsError}
              </p>
            )}
          </section>

          {/* 3. Built-In Chat Simulator & Tester */}
          <section className="rounded-xl bg-[#220838] border border-emerald-500/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  Chat Test Simulator
                </h3>
              </div>
              <button
                type="button"
                onClick={onToggleSim}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  simRunning
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {simRunning ? (
                  <>
                    <Square className="w-3 h-3" /> Stop Bots
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" /> Auto-Bots
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSimulateAction('consonant')}
                className="px-2 py-1.5 rounded-lg bg-[#2F0D4A] hover:bg-[#3F1363] border border-[#F6C915]/25 text-[11px] font-bold text-[#FFE47A] cursor-pointer"
              >
                + Consonant Vote
              </button>
              <button
                type="button"
                onClick={() => onSimulateAction('solve')}
                className="px-2 py-1.5 rounded-lg bg-emerald-700/60 hover:bg-emerald-600 border border-emerald-400/40 text-[11px] font-bold text-emerald-100 cursor-pointer flex items-center justify-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Solve
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onSimulateAction('likes')}
                className="px-2 py-1.5 rounded-lg bg-pink-950/60 hover:bg-pink-900/60 border border-pink-500/35 text-[11px] font-bold text-pink-200 cursor-pointer flex items-center justify-center gap-1"
              >
                <Heart className="w-3 h-3 text-pink-400 shrink-0" /> +100 Likes
              </button>
              <button
                type="button"
                onClick={() => onSimulateAction('rose1')}
                className="px-2 py-1.5 rounded-lg bg-rose-950/65 hover:bg-rose-900/65 border border-rose-400/40 text-[11px] font-bold text-rose-200 cursor-pointer flex items-center justify-center gap-1"
              >
                <Gift className="w-3 h-3 text-rose-300 shrink-0" /> +1 Rose
              </button>
              <button
                type="button"
                onClick={() => onSimulateAction('rose5')}
                className="px-2 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-[#F6C915]/40 text-[11px] font-bold text-[#FFE47A] cursor-pointer flex items-center justify-center gap-1"
              >
                🌹 +5 Roses
              </button>
            </div>

            <form onSubmit={handleTestSend} className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={testUser}
                onChange={(e) => setTestUser(e.target.value)}
                placeholder="User"
                className="w-24 rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#F6C915]"
              />
              <input
                type="text"
                value={testMsg}
                onChange={(e) => setTestMsg(e.target.value)}
                placeholder="Consonant or full phrase..."
                className="flex-1 min-w-0 rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2.5 py-1.5 text-xs text-white placeholder-[#8B6FA3] focus:outline-none focus:border-[#F6C915]"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-bold cursor-pointer shrink-0"
                aria-label="Send test chat"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </section>

          {/* 4. Automatic Mode (Hands-Free Stream Autopilot) */}
          <section className="rounded-xl bg-gradient-to-br from-[#280943] to-[#1A052E] border border-[#F6C915]/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap
                  className={`w-4 h-4 ${
                    settings.autoMode
                      ? 'text-emerald-400 fill-emerald-400'
                      : 'text-[#F6C915]'
                  }`}
                />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                  Automatic Mode (Autopilot)
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ autoMode: !settings.autoMode })
                }
                className={`px-3 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                  settings.autoMode
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#052E16]'
                    : 'bg-[#3B105E] hover:bg-[#4D177A] text-[#FFE47A] border border-[#F6C915]/40'
                }`}
              >
                {settings.autoMode ? 'ON' : 'OFF'}
              </button>
            </div>

            <p className="text-[11px] text-[#D1BEE8] leading-snug">
              Runs Grand Wheel Live hands-free: reveals a free hint letter
              whenever a letter-vote clock ends with zero votes, and
              auto-advances to the next puzzle after every solve.
            </p>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE] block mb-1">
                Next Puzzle Delay
              </label>
              <select
                value={settings.autoNextDelaySec}
                onChange={(e) =>
                  onUpdateSettings({
                    autoNextDelaySec: Number(e.target.value),
                  })
                }
                className="w-full rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2.5 py-1.5 text-xs font-bold text-[#FFE47A]"
              >
                <option value={5}>5 seconds</option>
                <option value={6}>6 seconds</option>
                <option value={8}>8 seconds</option>
                <option value={10}>10 seconds</option>
              </select>
            </div>
          </section>

          {/* 5. Show Settings & Puzzle Bank Filter */}
          <section className="rounded-xl bg-[#220838] border border-[#5B2C82]/60 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
                Show Rules & Puzzle Bank
              </h3>
              <span className="text-[10px] font-bold text-[#C8B2DE]">
                {PUZZLE_BANK.length} Puzzles
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#C8B2DE] uppercase tracking-wider">
                Category Filter
              </label>
              <select
                value={settings.selectedCategory}
                onChange={(e) =>
                  onUpdateSettings({ selectedCategory: e.target.value })
                }
                className="w-full rounded-lg bg-[#140322] border border-[#5B2C82]/70 focus:border-[#F6C915] px-3 py-2 text-xs font-semibold text-white focus:outline-none"
              >
                <option value="All">All Categories ({PUZZLE_BANK.length} Puzzles)</option>
                {PUZZLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE] block mb-1">
                  Letter Vote Timer
                </label>
                <select
                  value={settings.voteDurationSec}
                  onChange={(e) =>
                    onUpdateSettings({
                      voteDurationSec: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2.5 py-1.5 text-xs font-bold text-[#FFE47A]"
                >
                  <option value={5}>5 seconds</option>
                  <option value={8}>8 seconds</option>
                  <option value={10}>10 seconds</option>
                  <option value={12}>12 seconds</option>
                  <option value={15}>15 seconds</option>
                  <option value={20}>20 seconds</option>
                  <option value={25}>25 seconds</option>
                  <option value={30}>30 seconds</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE] block mb-1">
                  Cash Per Tile
                </label>
                <select
                  value={settings.letterValue}
                  onChange={(e) =>
                    onUpdateSettings({ letterValue: Number(e.target.value) })
                  }
                  className="w-full rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2.5 py-1.5 text-xs font-bold text-emerald-300"
                >
                  <option value={250}>£250 / tile</option>
                  <option value={500}>£500 / tile</option>
                  <option value={750}>£750 / tile</option>
                  <option value={1000}>£1,000 / tile</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ autoNextRound: !settings.autoNextRound })
                }
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg bg-[#160524] hover:bg-[#1E0732] border border-white/10 text-left cursor-pointer transition-colors"
              >
                <div>
                  <div className="text-xs font-bold text-white">
                    Auto-Advance After Solve
                  </div>
                  <div className="text-[10px] text-[#B79AD4]">
                    Starts next puzzle automatically after a viewer solves it
                  </div>
                </div>
                <span
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                    settings.autoNextRound
                      ? 'bg-emerald-500 justify-end'
                      : 'bg-white/20 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>

              <div className="px-2.5 py-2 rounded-lg bg-rose-950/35 border border-rose-400/35 text-left">
                <div className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                  <span>🌹</span> Vowels Unlock via Roses Only
                </div>
                <div className="text-[10px] text-[#D1BEE8] mt-0.5 leading-snug">
                  Chat vowel voting (A, E, I, O, U) is disabled.{' '}
                  <strong className="text-[#FFE47A]">
                    {settings.roseSingleGoal} Roses
                  </strong>{' '}
                  from 1 viewer or{' '}
                  <strong className="text-[#FFE47A]">
                    {settings.roseCumulativeGoal} cumulative roses
                  </strong>{' '}
                  reveals a random vowel in the answer.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE] block mb-1">
                  Solve Bonus
                </label>
                <select
                  value={settings.roundSolveBonus}
                  onChange={(e) =>
                    onUpdateSettings({ roundSolveBonus: Number(e.target.value) })
                  }
                  className="w-full rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2.5 py-1.5 text-xs font-bold text-[#FFE47A]"
                >
                  <option value={500}>£500</option>
                  <option value={1000}>£1,000</option>
                  <option value={2000}>£2,000</option>
                  <option value={5000}>£5,000</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE] block mb-1">
                  Likes → Free Letter
                </label>
                <select
                  value={settings.likeGoalForFreeLetter}
                  onChange={(e) =>
                    onUpdateSettings({
                      likeGoalForFreeLetter: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg bg-[#140322] border border-[#5B2C82]/70 px-2.5 py-1.5 text-xs font-bold text-pink-300"
                >
                  <option value={0}>Never</option>
                  <option value={100}>100 Likes</option>
                  <option value={250}>250 Likes</option>
                  <option value={500}>500 Likes</option>
                  <option value={1000}>1,000 Likes</option>
                  <option value={2000}>2,000 Likes</option>
                </select>
              </div>
            </div>
          </section>

          {/* 5. Host Round Actions */}
          <section className="rounded-xl bg-[#220838] border border-[#5B2C82]/60 p-3.5 space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
              Round Controls
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCustomPuzzle();
                }}
                className="px-3 py-2 rounded-lg bg-[#340A54] hover:bg-[#45116E] border border-[#F6C915]/35 text-xs font-bold text-[#FFE47A] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Custom Puzzle
              </button>
              <button
                type="button"
                onClick={onRevealRandomLetter}
                className="px-3 py-2 rounded-lg bg-[#340A54] hover:bg-[#45116E] border border-emerald-400/35 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Free Letter
              </button>
              <button
                type="button"
                onClick={onSolveRevealBoard}
                className="px-3 py-2 rounded-lg bg-[#340A54] hover:bg-[#45116E] border border-sky-400/35 text-xs font-bold text-sky-300 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Reveal Answer
              </button>
              <button
                type="button"
                onClick={onNextRound}
                className="px-3 py-2 rounded-lg bg-[#340A54] hover:bg-[#45116E] border border-white/20 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" /> Next Puzzle
              </button>
            </div>
            <button
              type="button"
              onClick={onResetSessionScores}
              className="w-full py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/35 text-xs font-bold text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer mt-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Session Leaderboard
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
