import React, { useMemo } from 'react';
import {
  Crown,
  Heart,
  Radio,
  Zap,
  Timer,
  Pause,
  Vote,
} from 'lucide-react';
import { layoutPuzzleToGrid, isVowel } from '@/grandwheel/data/puzzles';
import { PuzzleBoard } from '@/grandwheel/components/PuzzleBoard';
import { ConfettiOverlay } from '@/grandwheel/components/ConfettiOverlay';
import { GwIntOverlaySnapshot } from '../types';
import { VoteTickerPill } from './VoteTickerPill';
import { SolvePopupModal } from './SolvePopupModal';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { OverlayAllTimeScoreboard } from '@/components/interactive-games/overlay-all-time-scoreboard';
import { LeaderboardPopupModal } from './LeaderboardPopupModal';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface OverlayStageProps {
  snapshot: GwIntOverlaySnapshot;
  isTransparent: boolean;
}

export const OverlayStage: React.FC<OverlayStageProps> = ({
  snapshot,
  isTransparent,
}) => {
  const grid = useMemo(
    () => layoutPuzzleToGrid(snapshot.phrase || 'THE MISSING PIECE').grid,
    [snapshot.phrase]
  );

  const revealedSet = useMemo(
    () => new Set(snapshot.revealedPositions),
    [snapshot.revealedPositions]
  );
  const highlightedSet = useMemo(
    () => new Set(snapshot.highlightedPositions),
    [snapshot.highlightedPositions]
  );
  const guessedSet = useMemo(
    () => new Set(snapshot.guessedLetters),
    [snapshot.guessedLetters]
  );

  const voteCountByLetter = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of snapshot.topVotedLetters || []) {
      map[item.letter] = item.count;
    }
    return map;
  }, [snapshot.topVotedLetters]);

  const leadingVote =
    snapshot.topVotedLetters && snapshot.topVotedLetters.length > 0
      ? snapshot.topVotedLetters[0]
      : null;

  const likePct = Math.min(
    100,
    Math.round((snapshot.likeProgress / Math.max(1, snapshot.likeGoal)) * 100)
  );

  const totalDur = Math.max(1, snapshot.voteDurationSec || 20);
  const timePct = Math.max(
    0,
    Math.min(100, (snapshot.voteTimeRemaining / totalDur) * 100)
  );
  const isLowTime = snapshot.phase === 'PLAYING' && snapshot.voteTimeRemaining <= 3;
  const isMidTime =
    snapshot.phase === 'PLAYING' &&
    snapshot.voteTimeRemaining <= 5 &&
    !isLowTime;

  const ringRadius = 37;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - timePct / 100);
  const ringColor = isLowTime ? '#FB7185' : isMidTime ? '#FBBF24' : '#F6C915';

  return (
    <div
      className={`grandwheel-root relative h-dvh w-full flex items-center justify-center overflow-hidden select-none p-1 ${
        isTransparent ? 'bg-transparent' : 'bg-[#061710]'
      }`}
      style={
        isTransparent
          ? undefined
          : {
              backgroundImage:
                'radial-gradient(circle at 50% 18%, rgba(185, 28, 28, 0.36) 0%, rgba(11, 43, 29, 0.94) 55%, #05120C 100%)',
            }
      }
    >
      {/* Missing Piece Tiled Background Pattern (matches site-wide brand canvas) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-25"
        style={{
          backgroundImage:
            "image-set(url('/3d_logo_bg.webp') type('image/webp'), url('/assets/aistudio/3d_logo_944e5372.png') type('image/png'))",
          backgroundRepeat: 'repeat',
          backgroundSize: '84px 84px',
        }}
      />

      <ConfettiOverlay active={snapshot.phase === 'ROUND_WON'} />

      {/* Broadcast Container — maximizes board area and eliminates dead space */}
      <div
        className={`relative z-10 w-full max-w-[760px] h-full flex flex-col justify-between px-2 py-1.5 gap-1.5 overflow-hidden rounded-2xl border-2 border-[#F6C915]/55 shadow-[0_18px_50px_rgba(0,0,0,0.65)] ${
          isTransparent
            ? 'bg-gradient-to-b from-[#0E3121]/94 via-[#092116]/96 to-[#05140D]/98'
            : 'bg-gradient-to-b from-[#0E3121] via-[#092116] to-[#05140D]'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 z-20 h-[3px] bg-gradient-to-r from-[#B91C1C] via-[#F6C915] to-[#15803D]"
        />
        {/* Centered Missing Piece 3D Emblem Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 overflow-hidden"
        >
          <img
            src="/assets/aistudio/3d_logo_944e5372.png"
            alt=""
            className="w-[78%] max-w-[360px] object-contain opacity-[0.18]"
          />
        </div>

        {/* 1. Compact Studio Top Brand & Hall of Fame Bar */}
        <div className="relative z-10 shrink-0 space-y-1">
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#1C0530]/92 border border-[#F6C915]/40 shadow-lg backdrop-blur-sm">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                className="w-7 h-7 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/45 shrink-0"
              />
              <div className="leading-tight min-w-0">
                <div className="font-gw-display text-base font-bold tracking-[0.12em] uppercase text-[#FFE47A] truncate">
                  GRAND WHEEL <span className="text-emerald-400">LIVE</span>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D1BEE8] truncate">
                  {snapshot.category}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Vote Counter Pill (replaces Round & £/tile pill) */}
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#2B0944] border border-[#F6C915]/60 font-gw-display text-xs font-bold tracking-wider text-[#FFE47A] tabular-nums">
                <Vote className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>
                  {snapshot.totalVotes}{' '}
                  {snapshot.totalVotes === 1 ? 'VOTE' : 'VOTES'}
                </span>
                {leadingVote && (
                  <span className="ml-0.5 px-1 rounded bg-[#F6C915] text-[#1D0830] text-[10px] font-extrabold">
                    #{leadingVote.letter}
                  </span>
                )}
              </div>
              {snapshot.autoMode && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6C915]/20 border border-[#F6C915]/60 text-[10px] font-extrabold text-[#FFE47A]">
                  <Zap className="w-2.5 h-2.5 fill-[#FFE47A]" /> AUTO
                </span>
              )}
              {snapshot.isLiveConnected && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-extrabold text-emerald-300">
                  <Radio className="w-2.5 h-2.5 animate-pulse" /> LIVE
                </span>
              )}
            </div>
          </div>

          {/* Mini Hall of Fame Strip */}
          {snapshot.hofTop3.length > 0 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1A052C]/88 border border-[#F6C915]/25">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#F6C915] shrink-0">
                <Crown className="w-3 h-3" /> HOF
              </span>
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {snapshot.hofTop3.slice(0, 3).map((entry, idx) => (
                  <div
                    key={entry.name}
                    className="flex items-center gap-1 min-w-0 text-[11px] font-bold text-[#FAF7FF]"
                  >
                    <span className="text-[#F6C915]">#{idx + 1}</span>
                    <DecoratedAvatar
                      src={entry.avatarUrl}
                      handle={entry.key || entry.name}
                      displayName={entry.name}
                      sizeClass="w-4 h-4"
                      borderClass="border border-[#F6C915]/50"
                      fallbackClass="bg-[#3B0764] text-[8px] font-black text-[#FFE47A]"
                      hatScale={1.15}
                    />
                    <span className="truncate max-w-[125px]">{entry.name}</span>
                    <span className="text-emerald-300 text-[10px] shrink-0">
                      {entry.wins}W
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. Maximized Studio Puzzle Board (no blank squares — tiles expand to fill full available area) */}
        <div className="relative z-10 flex-1 min-h-[190px] w-full flex flex-col">
          <PuzzleBoard
            grid={grid}
            category={snapshot.category}
            revealedPositions={revealedSet}
            highlightedPositions={highlightedSet}
            puzzleKey={`${snapshot.puzzleSeq ?? 0}-${snapshot.phrase}`}
            compact
            darkMode
            expandTiles
            fillHeight
          />
          <div className="shrink-0 flex justify-center -mt-1">
            <div className="px-4 py-0.5 rounded-b-lg bg-gradient-to-b from-[#340A54] to-[#1B052C] border-x border-b border-[#F6C915]/60 font-gw-display text-xs font-bold tracking-[0.16em] uppercase text-[#FFE47A] shadow-md">
              {snapshot.category}
            </div>
          </div>
        </div>

        {/* 3. Live Scrolling Votes Pill, Most-Voted Right Pill & Vote Result Pop-Up */}
        <div className="relative z-10 shrink-0">
          <VoteTickerPill
            phase={snapshot.phase}
            recentVotes={snapshot.recentVotes || []}
            totalVotes={snapshot.totalVotes}
            leadingVote={leadingVote}
            voteResultPopup={snapshot.voteResultPopup || null}
            bannerText={snapshot.bannerText}
            bannerTone={snapshot.bannerTone}
            lastActionViewer={snapshot.lastActionViewer}
            darkMode
            compact
          />
        </div>

        {/* 4. Compact Letter Choice Timer & Live Vote Tally */}
        <div className="relative z-10 shrink-0 flex flex-col items-center justify-center px-0.5">
          <div className="flex items-center justify-center gap-2.5 w-full">
            {/* Compact Circular Letter Choice Countdown Clock */}
            <div className="relative flex items-center justify-center shrink-0">
              <svg
                width="86"
                height="86"
                viewBox="0 0 92 92"
                className="drop-shadow-[0_0_16px_rgba(246,201,21,0.22)]"
              >
                <circle
                  cx="46"
                  cy="46"
                  r="42"
                  fill="rgba(7, 29, 20, 0.94)"
                  stroke="rgba(246, 201, 21, 0.36)"
                  strokeWidth="1.5"
                />
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.1)"
                  strokeWidth="7"
                />
                <circle
                  cx="46"
                  cy="46"
                  r={ringRadius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 46 46)"
                  className="transition-[stroke-dashoffset,stroke] duration-500 ease-linear"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="inline-flex items-center gap-0.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-[#D1BEE8]">
                  {snapshot.timerPaused ? (
                    <>
                      <Pause className="w-2 h-2 text-amber-300" /> PAUSE
                    </>
                  ) : (
                    <>
                      <Timer className="w-2 h-2 text-[#F6C915]" /> VOTE
                    </>
                  )}
                </span>
                <span
                  className={`font-gw-display text-2xl font-bold leading-none mt-0.5 tabular-nums ${
                    isLowTime
                      ? 'text-rose-400 animate-pulse'
                      : isMidTime
                      ? 'text-amber-300'
                      : 'text-[#FFE47A]'
                  }`}
                >
                  {Math.max(0, Math.ceil(snapshot.voteTimeRemaining))}s
                </span>
                <span className="mt-0.5 text-[8px] font-extrabold uppercase tracking-wider text-emerald-300">
                  {leadingVote ? `#${leadingVote.letter}` : 'A–Z'}
                </span>
              </div>
            </div>

            {/* Live Democratic Ballot Leaderboard */}
            <div className="flex-1 min-w-0 rounded-xl bg-[#1A052C]/92 border border-[#F6C915]/30 p-2 space-y-1 shadow-lg">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
                <span className="inline-flex items-center gap-1 text-[#FFE47A]">
                  <Vote className="w-3 h-3 text-emerald-400" /> Top Letter Votes
                </span>
                <span className="text-emerald-300 tabular-nums">
                  {snapshot.totalVotes}{' '}
                  {snapshot.totalVotes === 1 ? 'vote' : 'votes'}
                </span>
              </div>

              {snapshot.topVotedLetters && snapshot.topVotedLetters.length > 0 ? (
                <div className="space-y-1">
                  {snapshot.topVotedLetters.slice(0, 3).map((item, idx) => (
                    <div key={item.letter} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10.5px] font-extrabold">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-4.5 h-4.5 rounded flex items-center justify-center font-gw-display text-[11px] font-bold ${
                              idx === 0
                                ? 'bg-[#F6C915] text-[#1D0830]'
                                : 'bg-[#360E57] text-[#FFE47A] border border-[#F6C915]/35'
                            }`}
                          >
                            {item.letter}
                          </span>
                          <span className="text-white/90">
                            {idx === 0 ? 'Leading' : `#${idx + 1}`}
                          </span>
                        </span>
                        <span className="text-[#FFE47A] tabular-nums">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            idx === 0
                              ? 'bg-gradient-to-r from-[#F6C915] to-emerald-400'
                              : 'bg-[#9333EA]'
                          }`}
                          style={{ width: `${Math.max(8, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-2 text-center text-[11px] font-bold text-[#D1BEE8]">
                  Waiting for chat votes…
                  <span className="text-[10px] font-semibold text-[#FFE47A] ml-1">
                    Top letter wins!
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 5. Bottom Compact Telemetry: Likes Meter + A-Z Tracker + Top Viewers + Chat Prompt */}
        <div className="relative z-10 shrink-0 space-y-1.5">
          {/* Likes-to-Free-Letter Bar (hidden when set to Never) */}
          {snapshot.likeGoal > 0 && (
            <div className="px-2.5 py-1 rounded-lg bg-[#1A052C]/92 border border-pink-500/35 flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 text-pink-400 shrink-0 fill-pink-400" />
              <div className="flex-1 h-2 rounded-full bg-black/50 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-pink-500 via-[#F6C915] to-emerald-400 transition-all duration-300"
                  style={{ width: `${likePct}%` }}
                />
              </div>
              <span className="text-[10px] font-extrabold text-pink-200 whitespace-nowrap">
                {snapshot.likeProgress}/{snapshot.likeGoal} → FREE LETTER
              </span>
            </div>
          )}

          {/* Compact A-Z Letter Status Grid */}
          <div className="px-2 py-1.5 rounded-xl bg-[#1A052C]/92 border border-[#F6C915]/25">
            <div className="grid grid-cols-13 gap-1">
              {ALPHABET.map((letter) => {
                const used = guessedSet.has(letter);
                const vowel = isVowel(letter);
                const votes = voteCountByLetter[letter] || 0;
                const isTop = leadingVote?.letter === letter && votes > 0;
                return (
                  <div
                    key={letter}
                    className={`relative h-6 rounded flex items-center justify-center font-gw-display text-xs font-bold transition-all ${
                      used
                        ? 'bg-black/40 text-white/20 line-through border border-white/5'
                        : isTop
                        ? 'bg-[#F6C915] text-[#1D0830] border border-white shadow-[0_0_8px_rgba(246,201,21,0.75)]'
                        : votes > 0
                        ? 'bg-emerald-500/30 text-emerald-100 border border-emerald-400/70'
                        : vowel
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/45'
                        : 'bg-[#360E57] text-[#FFE47A] border border-[#F6C915]/35'
                    }`}
                  >
                    {letter}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top 3 Session Leaders Strip */}
          {snapshot.topViewers.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5">
              {snapshot.topViewers.slice(0, 3).map((v, i) => (
                <div
                  key={v.key}
                  className="px-2 py-1 rounded-lg bg-[#1F0735]/92 border border-[#F6C915]/30 flex items-center gap-1.5 min-w-0"
                >
                  <span className="text-[10px] font-black text-[#F6C915] shrink-0">
                    #{i + 1}
                  </span>
                  <DecoratedAvatar
                    src={v.avatarUrl}
                    handle={v.username || v.key}
                    displayName={v.nickname}
                    sizeClass="w-5 h-5"
                    borderClass="border border-[#F6C915]/50"
                    fallbackClass="bg-[#3B0764] text-[9px] font-black text-[#FFE47A]"
                    hatScale={1.15}
                  />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="text-[10px] font-bold text-white truncate">
                      {v.nickname}
                    </div>
                    <div className="text-[10px] font-extrabold text-emerald-300">
                      £{v.totalBank.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All-Time Leaderboard Strip (live Hostinger MySQL + host snapshot) */}
          <OverlayAllTimeScoreboard
            gameId="grandwheelint"
            variant="inline"
            fallbackEntries={snapshot.hofTop10 || snapshot.hofTop3}
          />

          {/* Chat How-To-Play Ticker */}
          <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2B0944]/95 via-[#3B0F5E]/95 to-[#2B0944]/95 border border-[#F6C915]/50 text-center shadow-lg">
            <p className="text-[11px] font-extrabold tracking-wide text-[#FFE47A]">
              CHAT: Vote a <span className="text-white">LETTER</span> (top vote
              wins!) or type the <span className="text-emerald-300">FULL PHRASE</span>!
            </p>
          </div>
        </div>

        {/* 6. Dramatic Round Winner Pop-Up Card (shows all solvers credited within 4s grace) */}
        {snapshot.phase === 'ROUND_WON' && snapshot.winner && (
          <SolvePopupModal
            winner={snapshot.winner}
            autoNextCountdown={snapshot.autoNextCountdown}
            compact
          />
        )}

        {/* 7. Synced Host Leaderboard Pop-Up (Top 10 Session / Top 10 All Time) */}
        {snapshot.leaderboardPopupPage && (
          <LeaderboardPopupModal
            page={snapshot.leaderboardPopupPage}
            sessionPlayers={snapshot.topViewers || []}
            allTimePlayers={snapshot.hofTop10 || snapshot.hofTop3 || []}
            compact
            readOnly
          />
        )}
      </div>
    </div>
  );
};
