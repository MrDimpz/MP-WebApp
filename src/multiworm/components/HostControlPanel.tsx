import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Flame,
  Mountain,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  MultiWormHostHudSnapshot,
  MultiWormSettings,
  MultiWormTeamCount,
} from '../types';

export type WsBridgeStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

interface HostControlPanelProps {
  hud: MultiWormHostHudSnapshot;
  liveHandle: string;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  onLiveHandleChange: (val: string) => void;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onForceReconnectLive: () => void;
  wsUrl: string;
  wsStatus: WsBridgeStatus;
  onWsUrlChange: (val: string) => void;
  onToggleWs: () => void;
  onStartAiming: () => void;
  onFireNow: () => void;
  onNextRound: () => void;
  onNewGame: () => void;
  onRegenTerrain: () => void;
  onAddBot: () => void;
  onAdd10Bots: () => void;
  onRandomizeAims: () => void;
  onClearLobby: () => void;
  onUpdateSettings: (patch: Partial<MultiWormSettings>) => void;
  onSimulateChat: (nickname: string, message: string) => void;
  onStartTutorial: () => void;
  onStopTutorial: () => void;
  onTutorialStep: (stepIndex: number) => void;
  onTutorialPrev: () => void;
  onTutorialNext: () => void;
  onTutorialReplay: () => void;
}

export const HostControlPanel: React.FC<HostControlPanelProps> = ({
  hud,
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
  onWsUrlChange,
  onToggleWs,
  onStartAiming,
  onFireNow,
  onNextRound,
  onNewGame,
  onRegenTerrain,
  onAddBot,
  onAdd10Bots,
  onRandomizeAims,
  onClearLobby,
  onUpdateSettings,
  onSimulateChat,
  onStartTutorial,
  onStopTutorial,
  onTutorialStep,
  onTutorialPrev,
  onTutorialNext,
  onTutorialReplay,
}) => {
  const [simUser, setSimUser] = useState('StreamAce');
  const [simMsg, setSimMsg] = useState('!join');
  const [activeFeedTab, setActiveFeedTab] = useState<'chat' | 'kills'>('chat');

  const { settings, phase, round, aliveCount, totalCount, aimedCount, wind } = hud;
  const isJoining = phase === 'JOINING';
  const isAiming = phase === 'AIMING';
  const isFiring = phase === 'FIRING';
  const isRoundOver = phase === 'ROUND_OVER';

  const handleSimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nick = simUser.trim() || 'StreamAce';
    const msg = simMsg.trim();
    if (!msg) return;
    onSimulateChat(nick, msg);
    setSimMsg('');
  };

  const handleQuickCmd = (cmd: string) => {
    const nick = simUser.trim() || 'StreamAce';
    setSimMsg(cmd);
    onSimulateChat(nick, cmd);
  };

  const varianceLabel =
    settings.terrainVariance === 0
      ? '0% (Flat)'
      : settings.terrainVariance <= 50
        ? `${settings.terrainVariance}% (Low)`
        : settings.terrainVariance >= 130
          ? `${settings.terrainVariance}% (Steep)`
          : `${settings.terrainVariance}%`;

  const trajectoryLabel =
    settings.trajectoryLength <= 20
      ? `${settings.trajectoryLength}% (Short)`
      : settings.trajectoryLength === 100
        ? '100% (Full)'
        : `${settings.trajectoryLength}%`;

  const wormSizeLabel =
    settings.wormSize === 100
      ? '100% (Default)'
      : settings.wormSize <= 85
        ? `${settings.wormSize}% (Compact)`
        : settings.wormSize >= 135
          ? `${settings.wormSize}% (Large)`
          : `${settings.wormSize}%`;

  const windText = !settings.windEnabled
    ? 'Wind Off'
    : Math.abs(wind) < 0.05
      ? 'Wind Calm'
      : wind > 0
        ? `Wind → ${wind.toFixed(1)}`
        : `Wind ← ${Math.abs(wind).toFixed(1)}`;

  return (
    <aside className="w-full lg:w-[372px] xl:w-[396px] shrink-0 lg:h-full flex flex-col bg-white dark:bg-[#1A062B] border-t lg:border-t-0 lg:border-l border-[#DFC9F4] dark:border-[#D4A437]/30 text-[#1D0830] dark:text-[#F5F3F7] lg:overflow-hidden">
      <div className="flex-1 lg:overflow-y-auto divide-y divide-[#ECE0F8] dark:divide-white/10">
        {/* 1. MATCH FLOW */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915]">
              Match Flow
            </h2>
            <div className="text-xs font-mono tabular-nums text-[#6B4A8A] dark:text-[#D6CBE2] flex items-center gap-2">
              <span>R{round}</span>
              <span aria-hidden="true">·</span>
              <span>
                {aliveCount}/{totalCount} alive
              </span>
              {isAiming && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9A6E00] dark:text-[#F6C915] font-bold">
                    {aimedCount} locked
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onStartAiming}
              disabled={Boolean(hud.tutorial?.active) || !isJoining || aliveCount < 2}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] disabled:opacity-40 disabled:cursor-not-allowed text-[#160524] font-extrabold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Start Aiming</span>
            </button>

            <button
              type="button"
              onClick={onFireNow}
              disabled={Boolean(hud.tutorial?.active) || !isAiming}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isAiming && settings.aimCountdown > 0 && hud.aimTimeLeft > 0 && !hud.tutorial?.active
                  ? `Fire Now (${Math.ceil(hud.aimTimeLeft)}s)`
                  : 'Fire Now'}
              </span>
            </button>

            <button
              type="button"
              onClick={onNextRound}
              disabled={Boolean(hud.tutorial?.active) || !isRoundOver || hud.hasWinner || hud.isDraw}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] disabled:opacity-40 disabled:cursor-not-allowed border border-[#D7C4EC] dark:border-[#D4A437]/35 text-[#2B0938] dark:text-[#F5F3F7] font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isRoundOver && !hud.hasWinner && !hud.isDraw && hud.nextRoundTimeLeft > 0
                  ? `Next Round (${Math.ceil(hud.nextRoundTimeLeft)}s)`
                  : 'Next Round'}
              </span>
            </button>

            <button
              type="button"
              onClick={hud.tutorial?.active ? onStopTutorial : onNewGame}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#D4A437]/35 text-[#2B0938] dark:text-[#F5F3F7] font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>New Game</span>
            </button>
          </div>

          {/* One-Click Interactive Tutorial Demo Launcher & Manual Step Switcher */}
          {!hud.tutorial?.active ? (
            <button
              type="button"
              onClick={onStartTutorial}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#5A2D82] to-[#7C3AED] hover:from-[#6B3699] hover:to-[#8B5CF6] text-white font-extrabold text-xs shadow-sm transition-all cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#F6C915]" />
              <span>Tutorial Demo (6-Step Walkthrough)</span>
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-[#F6EEFF] dark:bg-[#280A3D] border-2 border-[#7C3AED]/55 dark:border-[#F6C915]/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#F6C915] shrink-0" />
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915] truncate">
                    Tutorial · Step {hud.tutorial.stepIndex + 1}/{hud.tutorial.totalSteps}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onStopTutorial}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-[11px] font-bold cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" />
                  <span>Exit</span>
                </button>
              </div>

              <div className="space-y-1">
                <div className="text-sm font-extrabold text-[#1D0830] dark:text-white leading-snug">
                  {hud.tutorial.title}
                </div>
                <div className="text-xs font-mono font-extrabold text-[#6B4A8A] dark:text-[#F6C915]">
                  {hud.tutorial.command}
                </div>
                <div className="text-xs font-medium text-[#5A2D82] dark:text-[#EAE2F3] leading-snug">
                  {hud.tutorial.subtitle}
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: hud.tutorial.totalSteps }, (_, idx) => {
                  const active = idx === hud.tutorial?.stepIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onTutorialStep(idx)}
                      className={`py-1 rounded-lg font-mono text-xs font-black transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F6C915] text-[#160524] shadow-sm'
                          : 'bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-[#4C266D] dark:text-[#D6CBE2]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onTutorialPrev}
                  disabled={hud.tutorial.stepIndex === 0}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1A062B] hover:bg-[#EDE2FA] dark:hover:bg-[#3A0F4D] disabled:opacity-35 disabled:cursor-not-allowed border border-[#D7C4EC] dark:border-white/15 text-xs font-bold cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={onTutorialReplay}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#1A062B] hover:bg-[#EDE2FA] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-white/15 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Replay</span>
                </button>
                {hud.tutorial.stepIndex < hud.tutorial.totalSteps - 1 ? (
                  <button
                    type="button"
                    onClick={onTutorialNext}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#160524] text-xs font-extrabold cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStopTutorial}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#052e16] text-xs font-extrabold cursor-pointer"
                  >
                    <span>Finish</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {(hud.risingWaterActive ||
            hud.suddenDeathActive ||
            (hud.finalTwoRounds > 0 && aliveCount === 2 && !hud.hasWinner)) && (
            <div
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-between gap-2 ${
                hud.risingWaterActive
                  ? 'bg-sky-500/15 border-sky-400/55 text-sky-700 dark:text-sky-200'
                  : hud.suddenDeathActive
                    ? 'bg-rose-500/15 border-rose-500/45 text-rose-700 dark:text-rose-200'
                    : 'bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-200'
              }`}
            >
              <span>
                {hud.risingWaterActive
                  ? 'Rising Tide Sudden Death'
                  : hud.suddenDeathActive
                    ? 'Sudden Death Sky Mines'
                    : 'Final 2 Survival Countdown'}
              </span>
              <span className="font-mono tabular-nums">
                {hud.risingWaterActive
                  ? `+${hud.waterRiseLevel}px tide`
                  : hud.suddenDeathActive
                    ? `${hud.activeMineCount} mines · tide in ${Math.max(1, 5 - hud.finalTwoRounds)}R`
                    : settings.skyMinesEnabled
                      ? `${hud.finalTwoRounds}/3 mines · ${hud.finalTwoRounds}/5 tide`
                      : `${hud.finalTwoRounds}/5 tide`}
              </span>
            </div>
          )}
        </section>

        {/* 2. TIKTOK LIVE BRIDGE (BUILT-IN + EXTERNAL WEBSOCKET) */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915]">
              TikTok Live Chat
            </h2>
            <span className="text-[11px] font-semibold flex items-center gap-1.5 text-[#6B4A8A] dark:text-[#D6CBE2]">
              <span
                className={`w-2 h-2 rounded-full ${
                  isLiveConnected
                    ? 'bg-emerald-400 animate-pulse'
                    : isLiveConnecting
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-slate-400'
                }`}
              />
              <span>
                {isLiveConnected ? 'Connected' : isLiveConnecting ? 'Connecting...' : 'Offline'}
              </span>
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isLiveConnected) onDisconnectLive();
              else onConnectLive();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={liveHandle}
              onChange={(e) => onLiveHandleChange(e.target.value)}
              placeholder="@tiktokhandle"
              aria-label="TikTok LIVE username"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#F8F4FC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/15 text-xs font-mono text-[#1D0830] dark:text-white placeholder:text-[#8E7AA4] focus:outline-none focus:border-[#F6C915]"
            />
            {isLiveConnected ? (
              <>
                <button
                  type="button"
                  onClick={onForceReconnectLive}
                  title="Reconnect stream"
                  className="p-2 rounded-xl bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#D4A437]/35 text-[#4C266D] dark:text-[#F6C915] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/40 text-rose-700 dark:text-rose-200 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Disconnect
                </button>
              </>
            ) : (
              <button
                type="submit"
                disabled={isLiveConnecting || !liveHandle.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B0938] hover:bg-[#3D0D52] dark:bg-[#F6C915] dark:hover:bg-[#FFE047] disabled:opacity-45 text-[#F6C915] dark:text-[#160524] font-extrabold text-xs cursor-pointer whitespace-nowrap"
              >
                <Radio className="w-3.5 h-3.5 shrink-0" />
                <span>{isLiveConnecting ? 'Linking' : 'Connect'}</span>
              </button>
            )}
          </form>

          {liveError && (
            <p className="text-[11px] text-rose-600 dark:text-rose-300 leading-snug">{liveError}</p>
          )}

          {/* Optional External TikFinity / Local WebSocket Bridge */}
          <div className="pt-2 border-t border-[#ECE0F8] dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B4A8A] dark:text-[#B9A4CE]">
              <span className="font-semibold">TikFinity / Local WS Bridge</span>
              <span className="inline-flex items-center gap-1 font-mono">
                {wsStatus === 'CONNECTED' ? (
                  <Wifi className="w-3 h-3 text-emerald-500" />
                ) : (
                  <WifiOff className="w-3 h-3 text-slate-400" />
                )}
                <span>{wsStatus.toLowerCase()}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={wsUrl}
                onChange={(e) => onWsUrlChange(e.target.value)}
                placeholder="ws://localhost:21213/"
                aria-label="External WebSocket URL"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#F8F4FC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/15 text-[11px] font-mono text-[#1D0830] dark:text-slate-200 focus:outline-none focus:border-[#F6C915]"
              />
              <button
                type="button"
                onClick={onToggleWs}
                className="px-3 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#D4A437]/30 text-[11px] font-bold text-[#2B0938] dark:text-[#F6C915] cursor-pointer whitespace-nowrap"
              >
                {wsStatus === 'CONNECTED' || wsStatus === 'CONNECTING' ? 'Stop' : 'Connect'}
              </button>
            </div>
          </div>
        </section>

        {/* 3. RULES & DISPLAY */}
        <section className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915]">
              Rules &amp; Display
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-[#6B4A8A] dark:text-[#D6CBE2]">
              {windText}
            </span>
          </div>

          {/* Firing Mode Segmented Control */}
          <div
            role="group"
            aria-label="Firing Mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F4ECFC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/10"
          >
            <button
              type="button"
              onClick={() => onUpdateSettings({ sequentialFire: false })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                !settings.sequentialFire
                  ? 'bg-[#2B0938] dark:bg-[#F6C915] text-[#F6C915] dark:text-[#160524] shadow-xs'
                  : 'text-[#5A2D82] dark:text-[#C5B3D9] hover:text-[#1D0830] dark:hover:text-white'
              }`}
            >
              Simultaneous Fire
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ sequentialFire: true })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                settings.sequentialFire
                  ? 'bg-[#2B0938] dark:bg-[#F6C915] text-[#F6C915] dark:text-[#160524] shadow-xs'
                  : 'text-[#5A2D82] dark:text-[#C5B3D9] hover:text-[#1D0830] dark:hover:text-white'
              }`}
            >
              Sequential Fire
            </button>
          </div>

          {/* Team Division Mode Segmented Control */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Team Division</span>
              <span className="font-mono tabular-nums text-[11px] text-[#6B4A8A] dark:text-[#D6CBE2]">
                {settings.teamCount === 0
                  ? 'Free-For-All'
                  : `Even ${settings.teamCount}-Team Split`}
              </span>
            </div>
            <div
              role="group"
              aria-label="Team Division Mode"
              className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F4ECFC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/10"
            >
              {(
                [
                  { value: 0, label: 'FFA' },
                  { value: 2, label: '2 Teams' },
                  { value: 3, label: '3 Teams' },
                  { value: 4, label: '4 Teams' },
                ] as Array<{ value: MultiWormTeamCount; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateSettings({ teamCount: opt.value })}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    settings.teamCount === opt.value
                      ? 'bg-[#2B0938] dark:bg-[#F6C915] text-[#F6C915] dark:text-[#160524] shadow-xs'
                      : 'text-[#5A2D82] dark:text-[#C5B3D9] hover:text-[#1D0830] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-2.5 pt-0.5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-starting-health" className="font-semibold">
                  Worm Health
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {settings.startingHealth} HP
                </span>
              </div>
              <input
                id="mw-starting-health"
                type="range"
                min={25}
                max={300}
                step={25}
                value={settings.startingHealth}
                onChange={(e) =>
                  onUpdateSettings({ startingHealth: parseInt(e.target.value, 10) || 100 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-explosion-damage" className="font-semibold">
                  Explosion Damage
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {settings.explosionDamage} DMG
                  {settings.explosionDamage >= settings.startingHealth ? ' (1-Hit KO)' : ''}
                </span>
              </div>
              <input
                id="mw-explosion-damage"
                type="range"
                min={10}
                max={200}
                step={5}
                value={settings.explosionDamage}
                onChange={(e) =>
                  onUpdateSettings({ explosionDamage: parseInt(e.target.value, 10) || 50 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-aim-timer" className="font-semibold">
                  Aim Lock-In Timer
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {settings.aimCountdown === 0 ? 'Manual' : `${settings.aimCountdown}s`}
                </span>
              </div>
              <input
                id="mw-aim-timer"
                type="range"
                min={0}
                max={60}
                step={5}
                value={settings.aimCountdown}
                onChange={(e) =>
                  onUpdateSettings({ aimCountdown: parseInt(e.target.value, 10) || 0 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-explosion-radius" className="font-semibold">
                  Explosion Radius
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {settings.explosionRadius} px
                </span>
              </div>
              <input
                id="mw-explosion-radius"
                type="range"
                min={24}
                max={120}
                step={2}
                value={settings.explosionRadius}
                onChange={(e) =>
                  onUpdateSettings({ explosionRadius: parseInt(e.target.value, 10) || 56 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-terrain-variance" className="font-semibold">
                  Terrain Height Variance
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {varianceLabel}
                </span>
              </div>
              <input
                id="mw-terrain-variance"
                type="range"
                min={0}
                max={160}
                step={10}
                value={settings.terrainVariance}
                onChange={(e) =>
                  onUpdateSettings({ terrainVariance: parseInt(e.target.value, 10) || 0 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-trajectory-len" className="font-semibold">
                  Trajectory Length
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {trajectoryLabel}
                </span>
              </div>
              <input
                id="mw-trajectory-len"
                type="range"
                min={10}
                max={100}
                step={5}
                value={settings.trajectoryLength}
                onChange={(e) =>
                  onUpdateSettings({ trajectoryLength: parseInt(e.target.value, 10) || 30 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="mw-worm-size" className="font-semibold">
                  Worm Size
                </label>
                <span className="font-mono tabular-nums font-bold text-[#9A6E00] dark:text-[#F6C915]">
                  {wormSizeLabel}
                </span>
              </div>
              <input
                id="mw-worm-size"
                type="range"
                min={60}
                max={200}
                step={5}
                value={settings.wormSize}
                onChange={(e) =>
                  onUpdateSettings({ wormSize: parseInt(e.target.value, 10) || 100 })
                }
                className="w-full accent-[#F6C915] cursor-pointer"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2 pt-1">
            {settings.teamCount > 0 && (
              <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-tight">Friendly Fire</div>
                  <div className="text-[11px] text-[#6B4A8A] dark:text-[#B9A4CE] leading-tight mt-0.5">
                    Allow rockets to damage teammates
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.friendlyFire}
                  onChange={(e) => onUpdateSettings({ friendlyFire: e.target.checked })}
                  className="w-4 h-4 accent-[#F6C915] cursor-pointer shrink-0"
                />
              </label>
            )}
            {(
              [
                {
                  key: 'showTopRoster',
                  label: 'Top Player Roster',
                  sub: 'Avatars & tether lines across top',
                },
                {
                  key: 'showAimPreviews',
                  label: 'Show Aim Previews',
                  sub: 'Hide arcs during aiming for suspense',
                },
                {
                  key: 'windEnabled',
                  label: 'Wind Enabled',
                  sub: 'Stronger low-altitude wind (-5 to +5)',
                },
                {
                  key: 'skyMinesEnabled',
                  label: 'Sky Mines',
                  sub: 'Drop sky mines on Round 3 of Sudden Death',
                },
                {
                  key: 'selfDamage',
                  label: 'Self-Damage Enabled',
                  sub: 'Rockets can damage their own shooter',
                },
                {
                  key: 'keepLastAim',
                  label: 'Keep Last Turn Aim',
                  sub: 'Silent players reuse prior aim',
                },
                {
                  key: 'muted',
                  label: 'Mute Audio',
                  sub: 'Synthesized arcade sound effects',
                },
              ] as const
            ).map((item) => {
              const checked = settings[item.key];
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-tight flex items-center gap-1.5">
                      {item.key === 'muted' &&
                        (checked ? (
                          <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 text-[#9A6E00] dark:text-[#F6C915]" />
                        ))}
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[11px] text-[#6B4A8A] dark:text-[#B9A4CE] leading-tight mt-0.5">
                      {item.sub}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#F6C915] cursor-pointer shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </section>

        {/* 4. LOBBY & TESTING */}
        <section className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915]">
              Lobby &amp; Testing
            </h2>
            <button
              type="button"
              onClick={onRegenTerrain}
              disabled={isFiring}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5A2D82] dark:text-[#F6C915] hover:underline disabled:opacity-40 cursor-pointer"
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>Regen Terrain</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onAddBot}
              disabled={!isJoining}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] disabled:opacity-40 disabled:cursor-not-allowed border border-[#D7C4EC] dark:border-[#D4A437]/30 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span>Add Bot</span>
            </button>
            <button
              type="button"
              onClick={onAdd10Bots}
              disabled={!isJoining}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] disabled:opacity-40 disabled:cursor-not-allowed border border-[#D7C4EC] dark:border-[#D4A437]/30 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span>Fill +10 Bots</span>
            </button>
            <button
              type="button"
              onClick={onRandomizeAims}
              disabled={!isAiming && !isJoining}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] disabled:opacity-40 disabled:cursor-not-allowed border border-[#D7C4EC] dark:border-[#D4A437]/30 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Randomize Aims</span>
            </button>
            <button
              type="button"
              onClick={onClearLobby}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 text-rose-700 dark:text-rose-200 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Clear Lobby</span>
            </button>
          </div>
        </section>

        {/* 5. CHAT SIMULATOR */}
        <section className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915]">
              Chat Simulator
            </h2>
            <span className="text-[11px] font-mono text-[#6B4A8A] dark:text-[#B9A4CE]">
              !join · jump l/r · 45 80
            </span>
          </div>

          <form onSubmit={handleSimSubmit} className="space-y-2" autoComplete="off">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={simUser}
                onChange={(e) => setSimUser(e.target.value)}
                placeholder="nickname"
                aria-label="Simulated nickname"
                className="w-[40%] px-2.5 py-2 rounded-lg bg-[#F8F4FC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/15 text-xs text-[#1D0830] dark:text-white focus:outline-none focus:border-[#F6C915]"
              />
              <input
                type="text"
                value={simMsg}
                onChange={(e) => setSimMsg(e.target.value)}
                placeholder="45 80"
                aria-label="Simulated chat message"
                className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#F8F4FC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/15 text-xs font-mono text-[#1D0830] dark:text-white focus:outline-none focus:border-[#F6C915]"
              />
              <button
                type="submit"
                aria-label="Send simulated chat command"
                className="p-2 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#160524] font-bold cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {['!join', 'left', 'right', 'jump left', 'jump right', '45 80'].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleQuickCmd(cmd)}
                  className="px-2 py-1.5 rounded-lg bg-[#F4ECFC] dark:bg-[#2B0938] hover:bg-[#EADBF9] dark:hover:bg-[#3A0F4D] border border-[#D7C4EC] dark:border-[#D4A437]/25 font-mono text-[11px] font-bold text-[#2B0938] dark:text-[#F6C915] cursor-pointer whitespace-nowrap"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </form>
        </section>

        {/* 6. LIVE CHAT & KILL LOG */}
        <section className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5A2D82] dark:text-[#F6C915]">
              Live Feed
            </h2>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F4ECFC] dark:bg-[#12041E] border border-[#D7C4EC] dark:border-white/10">
              <button
                type="button"
                onClick={() => setActiveFeedTab('chat')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                  activeFeedTab === 'chat'
                    ? 'bg-[#2B0938] dark:bg-[#F6C915] text-[#F6C915] dark:text-[#160524]'
                    : 'text-[#6B4A8A] dark:text-[#C5B3D9]'
                }`}
              >
                Chat ({hud.chatLog.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFeedTab('kills')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                  activeFeedTab === 'kills'
                    ? 'bg-[#2B0938] dark:bg-[#F6C915] text-[#F6C915] dark:text-[#160524]'
                    : 'text-[#6B4A8A] dark:text-[#C5B3D9]'
                }`}
              >
                Kills ({hud.killFeed.length})
              </button>
            </div>
          </div>

          <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
            {activeFeedTab === 'chat' ? (
              hud.chatLog.length === 0 ? (
                <p className="text-[11px] text-[#6B4A8A] dark:text-[#B9A4CE] py-2">
                  Waiting for viewer commands (!join, left, right, jump left/right, 45 80)…
                </p>
              ) : (
                hud.chatLog.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-baseline gap-1.5 px-2 py-1 rounded-lg bg-[#F8F4FC] dark:bg-white/5 leading-snug"
                  >
                    <span className="font-bold text-[#5A2D82] dark:text-[#F6C915] shrink-0">
                      {item.nickname}
                    </span>
                    <span className="text-[#1D0830] dark:text-[#EAE2F3] break-words">
                      {item.message}
                    </span>
                  </div>
                ))
              )
            ) : hud.killFeed.length === 0 ? (
              <p className="text-[11px] text-[#6B4A8A] dark:text-[#B9A4CE] py-2">
                No eliminations yet this match.
              </p>
            ) : (
              hud.killFeed.map((item) => (
                <div
                  key={item.id}
                  className="px-2 py-1 rounded-lg bg-[#F8F4FC] dark:bg-white/5 font-semibold leading-snug"
                  style={{ color: item.color }}
                >
                  {item.text}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </aside>
  );
};
