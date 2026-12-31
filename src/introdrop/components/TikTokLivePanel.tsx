import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  Flame,
  MessageSquare,
  PlugZap,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  Trophy,
  Unplug,
  Zap,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { WinTallyBadge } from '@/components/interactive-games/win-tally-badge';
import {
  getInteractiveAllTimeLeaderboard,
  hydrateInteractiveAllTimeFromMysql,
  subscribeInteractiveAllTime,
} from '@/lib/interactive-all-time';
import type { TikTokRoomSnapshot, TikTokScoringConfig } from '../types/tiktok';
import type { LiveTimerPhase } from '../types/quiz';

interface TikTokLivePanelProps {
  snapshot: TikTokRoomSnapshot;
  onConnect: (username: string) => void;
  onDisconnect: () => void;
  onReconnect: () => void;
  onSendLocalChat: (username: string, comment: string) => void;
  onUpdateConfig: (patch: Partial<TikTokScoringConfig>) => void;
  onResetLeaderboard: () => void;
  onOpenAllTime: () => void;
  liveGuessSeconds: number;
  liveGuessLeft: number | null;
  liveTimerPhase: LiveTimerPhase;
  firstCorrectDelayLeft?: number | null;
  compact?: boolean;
}

type PanelSubTab = 'chat' | 'leaderboard' | 'rules';

const SpeedBonusReadout: React.FC<{
  isOpen: boolean;
  startedAt: number | null;
  speedWindowSec: number;
  maxSpeedBonus: number;
}> = React.memo(({ isOpen, startedAt, speedWindowSec, maxSpeedBonus }) => {
  const [elapsedTick, setElapsedTick] = useState(0);

  useEffect(() => {
    if (!isOpen || !startedAt) {
      setElapsedTick(0);
      return;
    }
    setElapsedTick(Date.now() - startedAt);
    const id = window.setInterval(() => {
      setElapsedTick(Date.now() - startedAt);
    }, 500);
    return () => window.clearInterval(id);
  }, [isOpen, startedAt]);

  if (!isOpen) {
    return <span className="text-[#B89FD4]">Press Play to open chat guessing</span>;
  }

  const speedWindowMs = Math.max(1000, speedWindowSec * 1000);
  const speedRatio = startedAt ? Math.max(0, 1 - elapsedTick / speedWindowMs) : 1;
  const currentSpeedBonus = Math.round(maxSpeedBonus * speedRatio);

  return (
    <span className="font-semibold text-[#F5F3F7]">
      Speed Bonus:{' '}
      <span className="text-[#FFE47A] font-mono font-bold">+{currentSpeedBonus}</span>
    </span>
  );
});

export const TikTokLivePanel: React.FC<TikTokLivePanelProps> = React.memo(({
  snapshot,
  onConnect,
  onDisconnect,
  onReconnect,
  onSendLocalChat,
  onUpdateConfig,
  onResetLeaderboard,
  onOpenAllTime,
  liveGuessSeconds,
  liveGuessLeft,
  liveTimerPhase,
  firstCorrectDelayLeft = null,
  compact = false,
}) => {
  const [subTab, setSubTab] = useState<PanelSubTab>('chat');
  const [usernameInput, setUsernameInput] = useState(snapshot.channelUsername || '');
  const [simUser, setSimUser] = useState('GuestViewer');
  const [simMessage, setSimMessage] = useState('');
  const [overallBoard, setOverallBoard] = useState<
    ReturnType<typeof getInteractiveAllTimeLeaderboard>
  >(() => getInteractiveAllTimeLeaderboard('introdrop', 'points'));
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (snapshot.channelUsername && !usernameInput) {
      setUsernameInput(snapshot.channelUsername);
    }
  }, [snapshot.channelUsername, usernameInput]);

  const lastChatId = snapshot.chatFeed[snapshot.chatFeed.length - 1]?.id ?? '';

  // Keep Overall Scoreboard synced live
  useEffect(() => {
    const refresh = () => setOverallBoard(getInteractiveAllTimeLeaderboard('introdrop', 'points'));
    refresh();
    void hydrateInteractiveAllTimeFromMysql('introdrop').then(refresh).catch(() => {});
    return subscribeInteractiveAllTime(refresh);
  }, []);

  // Reliable chat autoscroll even past the 120-message rolling buffer (without scrolling the outer window)
  useEffect(() => {
    if (subTab !== 'chat') return;
    const raf = window.requestAnimationFrame(() => {
      const el = chatContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [lastChatId, snapshot.chatFeed.length, subTab]);

  const isConnected = snapshot.connectionStatus === 'connected';
  const isConnecting = snapshot.connectionStatus === 'connecting';

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    onConnect(usernameInput.trim());
  };

  const handleSimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simMessage.trim()) return;
    onSendLocalChat(simUser.trim() || 'GuestViewer', simMessage.trim());
    setSimMessage('');
  };

  return (
    <div className="rounded-2xl bg-[#1B052E]/95 border border-[#D4A437]/30 shadow-[0_12px_36px_rgba(0,0,0,0.45)] flex flex-col overflow-hidden">
      {/* Header & TikTok LIVE Connection Bar */}
      <div className="p-3.5 border-b border-[#D4A437]/20 bg-gradient-to-r from-[#23063A] via-[#1B052E] to-[#23063A] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isConnected
                  ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] animate-pulse'
                  : isConnecting
                    ? 'bg-[#F6C915] animate-pulse'
                    : 'bg-[#7A5999]'
              }`}
            />
            <Radio className="w-4 h-4 text-[#F6C915] shrink-0" />
            <h3 className="text-sm font-black tracking-wide text-white truncate">
              TikTok LIVE Chat
            </h3>
          </div>

          <div className="flex items-center gap-1.5">
            {isConnected && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                @{snapshot.channelUsername}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenAllTime}
              className="px-2 py-1 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/35 text-[11px] font-bold text-[#FFE47A] flex items-center gap-1 transition-colors cursor-pointer"
              title="Open All-Time Scoreboard"
            >
              <Trophy className="w-3 h-3 text-[#F6C915]" />
              <span>All-Time</span>
            </button>
          </div>
        </div>

        {/* Connect Form */}
        <form onSubmit={handleConnectSubmit} className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4A437]">
              @
            </span>
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="tiktok_username"
              disabled={isConnecting}
              className="w-full pl-6 pr-2.5 py-1.5 rounded-lg bg-[#11031D] border border-[#D4A437]/25 focus:border-[#F6C915] focus:outline-none text-xs text-white placeholder-[#8D6EAE]"
            />
          </div>
          {isConnected ? (
            <>
              <button
                type="button"
                onClick={onReconnect}
                className="p-1.5 rounded-lg bg-[#2B0948] hover:bg-[#3A0E61] border border-[#D4A437]/30 text-[#FFE47A] transition-colors cursor-pointer"
                title="Reconnect stream"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </>
          ) : (
            <button
              type="submit"
              disabled={isConnecting || !usernameInput.trim()}
              className="px-3 py-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-50 text-[#1D0830] text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <PlugZap className="w-3.5 h-3.5" />
              <span>{isConnecting ? 'Joining…' : 'Connect'}</span>
            </button>
          )}
        </form>

        {snapshot.errorMessage && (
          <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-2.5 py-1.5">
            {snapshot.errorMessage}
          </p>
        )}

        {/* Active Round Live Speed Bonus & Guess Timer Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#11031D]/80 border border-[#D4A437]/20 text-[11px]">
          <div className="flex items-center gap-1.5">
            <Zap
              className={`w-3.5 h-3.5 ${
                snapshot.round.isOpen ? 'text-[#F6C915]' : 'text-[#7A5999]'
              }`}
            />
            <SpeedBonusReadout
              isOpen={snapshot.round.isOpen}
              startedAt={snapshot.round.startedAt}
              speedWindowSec={snapshot.config.speedWindowSec}
              maxSpeedBonus={snapshot.config.maxSpeedBonus}
            />
          </div>

          {firstCorrectDelayLeft !== null ? (
            <div className="flex items-center gap-1 font-mono font-black text-[#F6C915] animate-pulse">
              <Crown className="w-3.5 h-3.5" />
              <span>Lag window: {firstCorrectDelayLeft}s</span>
            </div>
          ) : liveGuessSeconds > 0 ? (
            <div className="flex items-center gap-1 font-mono font-bold">
              <Timer className="w-3.5 h-3.5 text-[#F6C915]" />
              {liveTimerPhase === 'playing_intro' ? (
                <span className="text-[#FFE47A]">Intro playing…</span>
              ) : liveGuessLeft !== null ? (
                <span className={liveGuessLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-emerald-300'}>
                  {liveGuessLeft}s left
                </span>
              ) : (
                <span className="text-[#A88FC4]">{liveGuessSeconds}s timer</span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 border-b border-[#D4A437]/20 bg-[#160524] text-xs font-bold">
        <button
          type="button"
          onClick={() => setSubTab('chat')}
          className={`py-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            subTab === 'chat'
              ? 'border-[#F6C915] text-[#FFE47A] bg-[#23063A]/60'
              : 'border-transparent text-[#B89FD4] hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Chat</span>
          <span className="text-[10px] font-mono opacity-80">({snapshot.chatFeed.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('leaderboard')}
          className={`py-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            subTab === 'leaderboard'
              ? 'border-[#F6C915] text-[#FFE47A] bg-[#23063A]/60'
              : 'border-transparent text-[#B89FD4] hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Board</span>
          <span className="text-[10px] font-mono opacity-80">({snapshot.leaderboard.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('rules')}
          className={`py-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            subTab === 'rules'
              ? 'border-[#F6C915] text-[#FFE47A] bg-[#23063A]/60'
              : 'border-transparent text-[#B89FD4] hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Scoring</span>
        </button>
      </div>

      {/* Tab Body */}
      <div
        ref={chatContainerRef}
        className={`flex-1 overflow-y-auto p-3 space-y-2 ${compact ? 'max-h-72' : 'min-h-[300px] max-h-[430px]'}`}
      >
        {subTab === 'chat' && (
          <>
            {snapshot.chatFeed.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4 text-[#B89FD4]">
                <MessageSquare className="w-8 h-8 text-[#D4A437]/40 mb-2" />
                <p className="text-xs font-semibold text-[#E5DBF0]">Waiting for viewer guesses</p>
                <p className="text-[11px] mt-1 text-[#A88FC4]">
                  Connect your TikTok LIVE above or send a simulated test guess below.
                </p>
              </div>
            ) : (
              snapshot.chatFeed.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 p-2 rounded-xl border text-xs transition-colors ${
                    msg.isCorrect
                      ? 'bg-emerald-500/15 border-emerald-400/40'
                      : msg.isClose
                        ? 'bg-[#F6C915]/10 border-[#F6C915]/35'
                        : 'bg-[#23063A]/55 border-[#D4A437]/10'
                  }`}
                >
                  <DecoratedAvatar
                    handle={msg.uniqueId}
                    displayName={msg.nickname}
                    src={msg.avatarUrl}
                    sizeClass="w-7 h-7"
                    className="shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-[#FFE47A] truncate">
                        {msg.nickname}
                        {msg.source === 'local' && (
                          <span className="ml-1 text-[9px] uppercase tracking-wider text-[#B89FD4] font-semibold">
                            (test)
                          </span>
                        )}
                      </span>
                      {msg.isCorrect && msg.pointsAwarded ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 text-[10px] font-black font-mono shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          #{msg.rank} +{msg.pointsAwarded}
                        </span>
                      ) : msg.isClose ? (
                        <span className="px-1.5 py-0.5 rounded bg-[#F6C915]/20 text-[#FFE47A] text-[10px] font-bold shrink-0">
                          Close!
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`text-xs break-words mt-0.5 ${
                        msg.masked ? 'italic text-emerald-200' : 'text-[#F5F3F7]'
                      }`}
                    >
                      {msg.displayComment}
                    </p>
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </>
        )}

        {subTab === 'leaderboard' && (
          <div className="space-y-3">
            {/* 1. Song Winner */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#FFE47A] px-1">
                <span className="flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5 text-[#F6C915]" />
                  Song Winner
                </span>
                {snapshot.round.winners.length > 0 && (
                  <span className="font-mono text-[10px] text-emerald-300">
                    {snapshot.round.winners.length} scored
                  </span>
                )}
              </div>
              {snapshot.round.winners.length > 0 ? (
                (() => {
                  const songWinner = snapshot.round.winners[0];
                  return (
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gradient-to-r from-[#F6C915]/20 to-[#2B0948] border border-[#F6C915]/55">
                      <DecoratedAvatar
                        handle={songWinner.uniqueId}
                        displayName={songWinner.nickname}
                        src={songWinner.avatarUrl}
                        sizeClass="w-8 h-8"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-white truncate">
                          {songWinner.nickname}
                        </div>
                        <div className="text-[10px] font-mono text-[#C8B2DE]">
                          {(songWinner.elapsedMs / 1000).toFixed(2)}s
                          {snapshot.round.winners.length > 1
                            ? ` · +${snapshot.round.winners.length - 1} others scored`
                            : ''}
                        </div>
                      </div>
                      <span className="text-xs font-black font-mono text-[#FFE47A] shrink-0">
                        +{songWinner.totalPointsAwarded}
                      </span>
                    </div>
                  );
                })()
              ) : (
                <div className="px-2.5 py-2 rounded-xl bg-[#11031D]/70 border border-[#D4A437]/15 text-[11px] text-[#A88FC4] text-center">
                  No winner for this track yet.
                </div>
              )}
            </div>

            {/* 2. Session Leader (Set of 10 — resets each set) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] px-1">
                <span className="font-black uppercase tracking-wider text-[#FFE47A] flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
                  Session Leader (Set of 10)
                </span>
                {snapshot.leaderboard.length > 0 && (
                  <button
                    type="button"
                    onClick={onResetLeaderboard}
                    className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 font-semibold cursor-pointer text-[10px]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Set
                  </button>
                )}
              </div>

              {snapshot.leaderboard.length === 0 ? (
                <div className="px-2.5 py-4 rounded-xl bg-[#11031D]/60 border border-[#D4A437]/15 text-center text-[#B89FD4] text-[11px]">
                  Session Leader resets after each set of 10 songs.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {snapshot.leaderboard.slice(0, 12).map((player, idx) => (
                    <div
                      key={player.uniqueId}
                      className={`flex items-center gap-2 p-2 rounded-xl border ${
                        idx === 0
                          ? 'bg-gradient-to-r from-[#F6C915]/20 to-[#2B0948] border-[#F6C915]/50'
                          : 'bg-[#23063A]/60 border-[#D4A437]/15'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                          idx === 0
                            ? 'bg-[#F6C915] text-[#1D0830]'
                            : idx === 1
                              ? 'bg-slate-200 text-[#1D0830]'
                              : idx === 2
                                ? 'bg-amber-600 text-white'
                                : 'bg-[#160524] text-[#C8B2DE]'
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <DecoratedAvatar
                        handle={player.uniqueId}
                        displayName={player.nickname}
                        src={player.avatarUrl}
                        sizeClass="w-7 h-7"
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-white truncate">
                            {player.nickname}
                          </span>
                          {player.currentStreak >= 2 && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#F6C915]">
                              <Flame className="w-3 h-3" />
                              {player.currentStreak}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#C8B2DE] font-mono">
                          {player.correctCount} right
                          {player.fastestMs != null && ` · best ${(player.fastestMs / 1000).toFixed(1)}s`}
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-0.5">
                        <div className="text-xs font-black font-mono text-[#FFE47A]">
                          {player.totalPoints.toLocaleString()}
                        </div>
                        {idx === 0 && (
                          <WinTallyBadge
                            gameId="introdrop"
                            winnerName={player.nickname}
                            compact
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Overall Scoreboard */}
            <div className="space-y-1.5 pt-1 border-t border-[#D4A437]/20">
              <div className="flex items-center justify-between text-[11px] px-1">
                <span className="font-black uppercase tracking-wider text-[#FFE47A]">
                  Overall Scoreboard
                </span>
                <button
                  type="button"
                  onClick={onOpenAllTime}
                  className="text-[10px] font-bold text-[#C8B2DE] hover:text-[#FFE47A] underline cursor-pointer"
                >
                  Open Full
                </button>
              </div>
              {overallBoard.length === 0 ? (
                <div className="px-2.5 py-3 rounded-xl bg-[#11031D]/60 border border-[#D4A437]/15 text-center text-[#A88FC4] text-[11px]">
                  Overall standings appear as players score.
                </div>
              ) : (
                <div className="space-y-1">
                  {overallBoard.slice(0, 8).map((entry, idx) => (
                    <div
                      key={entry.key}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#11031D]/75 border border-[#D4A437]/15 text-[11px]"
                    >
                      <span className="w-5 font-mono font-black text-[#F6C915] shrink-0">
                        #{idx + 1}
                      </span>
                      <DecoratedAvatar
                        handle={entry.name}
                        displayName={entry.name}
                        src={entry.avatarUrl}
                        sizeClass="w-6 h-6"
                        className="shrink-0"
                      />
                      <span className="font-bold text-white truncate flex-1">{entry.name}</span>
                      <span className="font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                        {entry.wins}W
                      </span>
                      <span className="font-mono font-black text-[#FFE47A] shrink-0">
                        {entry.points.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {subTab === 'rules' && (
          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-[#23063A]/70 border border-[#D4A437]/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#FFE47A] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Anti-Spoiler Chat Masking
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig({ maskWinningChat: !snapshot.config.maskWinningChat })
                  }
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    snapshot.config.maskWinningChat
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      : 'bg-[#11031D] text-[#B89FD4] border border-[#D4A437]/20'
                  }`}
                >
                  {snapshot.config.maskWinningChat ? (
                    <>
                      <EyeOff className="w-3 h-3" /> Mask On
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3" /> Mask Off
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#C8B2DE]">
                Hides winning song titles in the on-screen chat feed until the track is revealed so
                other viewers can still earn podium points.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="p-2.5 rounded-xl bg-[#23063A]/60 border border-[#D4A437]/15 space-y-1">
                <span className="text-[11px] text-[#C8B2DE] block">Base Points</span>
                <input
                  type="number"
                  min={10}
                  max={500}
                  step={10}
                  value={snapshot.config.basePoints}
                  onChange={(e) => onUpdateConfig({ basePoints: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded bg-[#11031D] border border-[#D4A437]/25 text-white font-mono text-xs"
                />
              </label>

              <label className="p-2.5 rounded-xl bg-[#23063A]/60 border border-[#D4A437]/15 space-y-1">
                <span className="text-[11px] text-[#C8B2DE] block">Max Speed Bonus</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={10}
                  value={snapshot.config.maxSpeedBonus}
                  onChange={(e) => onUpdateConfig({ maxSpeedBonus: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded bg-[#11031D] border border-[#D4A437]/25 text-white font-mono text-xs"
                />
              </label>

              <label className="p-2.5 rounded-xl bg-[#23063A]/60 border border-[#D4A437]/15 space-y-1">
                <span className="text-[11px] text-[#C8B2DE] block">Speed Window (s)</span>
                <input
                  type="number"
                  min={5}
                  max={60}
                  step={5}
                  value={snapshot.config.speedWindowSec}
                  onChange={(e) => onUpdateConfig({ speedWindowSec: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded bg-[#11031D] border border-[#D4A437]/25 text-white font-mono text-xs"
                />
              </label>

              <div className="p-2.5 rounded-xl bg-[#23063A]/60 border border-[#D4A437]/15 space-y-1">
                <span className="text-[11px] text-[#C8B2DE] block">Scorers / Song</span>
                <div className="px-2 py-1 rounded bg-[#11031D] border border-emerald-400/30 text-emerald-300 font-mono text-xs font-bold">
                  ALL Correct
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#11031D]/70 border border-[#D4A437]/15 text-[11px] text-[#C8B2DE] space-y-1">
              <p className="font-bold text-[#FFE47A]">IntroDrop Live Scoring Rules</p>
              <p>Unlimited guesses per viewer — every player who gets it right scores points (no top-5 cap).</p>
              <p>In Heardle mode, 1st right wins the song &amp; triggers a 4s lag window so delayed chat guesses still count.</p>
              <p>1st: +{snapshot.config.firstPlaceBonus} · 2nd: +{snapshot.config.secondPlaceBonus} · 3rd: +{snapshot.config.thirdPlaceBonus} · Streak +15 (max +60).</p>
              <p className="text-emerald-300 font-semibold">1 Win is awarded only to the Session Winner of each full set of 10 songs.</p>
            </div>
          </div>
        )}
      </div>

      {/* Local Test Chat Simulator Footer */}
      <form
        onSubmit={handleSimSubmit}
        className="p-2.5 border-t border-[#D4A437]/20 bg-[#160524] flex items-center gap-1.5"
      >
        <input
          type="text"
          value={simUser}
          onChange={(e) => setSimUser(e.target.value)}
          placeholder="Name"
          aria-label="Test viewer name"
          className="w-24 px-2 py-1.5 rounded-lg bg-[#11031D] border border-[#D4A437]/20 text-[11px] text-[#FFE47A] focus:border-[#F6C915] focus:outline-none"
        />
        <input
          type="text"
          value={simMessage}
          onChange={(e) => setSimMessage(e.target.value)}
          placeholder="Test a chat guess…"
          aria-label="Test chat guess"
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#11031D] border border-[#D4A437]/20 text-xs text-white placeholder-[#8D6EAE] focus:border-[#F6C915] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!simMessage.trim()}
          className="p-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-40 text-[#1D0830] transition-colors cursor-pointer shrink-0"
          title="Send test guess"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
});
