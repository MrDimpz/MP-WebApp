import React from 'react';
import { Award, Check, CheckCircle2, Clock, Crown, Lock, Skull, Sparkles, Trophy, X } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type { PointlessOverlaySnapshot } from '../types/game';
import { PointlessTower } from './PointlessTower';
import { GameSynopsisModal, RedXOverlay } from './BroadcastModals';

interface OverlayStageProps {
  snapshot: PointlessOverlaySnapshot;
  isTransparent: boolean;
}

export const OverlayStage: React.FC<OverlayStageProps> = ({
  snapshot,
  isTransparent,
}) => {
  const isGuessing =
    snapshot.phase === 'GUESSING' || snapshot.phase === 'FINAL_GUESSING';
  const timerPct =
    snapshot.maxTimer > 0
      ? Math.max(0, Math.min(100, (snapshot.timeLeft / snapshot.maxTimer) * 100))
      : 0;
  const isUrgent = isGuessing && snapshot.timeLeft <= 5 && snapshot.timeLeft > 0;

  const isBoardKind =
    snapshot.questionKind === 'BOARD' || snapshot.questionKind === 'HEAD_TO_HEAD';
  const isFinalKind = snapshot.questionKind === 'FINAL';

  const sortedPlayers = [...snapshot.contestants].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.roundScore !== b.roundScore) return a.roundScore - b.roundScore;
    if (snapshot.questionKind === 'HEAD_TO_HEAD' && a.h2hWins !== b.h2hWins) {
      return b.h2hWins - a.h2hWins;
    }
    if (a.totalScore !== b.totalScore) return a.totalScore - b.totalScore;
    return b.pointlessCount - a.pointlessCount;
  });

  const activeCount = snapshot.contestants.filter((c) => !c.eliminated).length;

  return (
    <div
      className={`pointless-root relative w-full h-dvh flex items-center justify-center p-2 overflow-hidden ${
        isTransparent ? 'bg-transparent' : 'pl-stage-dark'
      }`}
    >
      <div className="relative w-full max-w-[695px] h-full max-h-[744px] rounded-2xl border border-[#F6C915]/45 bg-gradient-to-b from-[#23063B]/95 via-[#170428]/96 to-[#10021C]/98 p-2.5 flex flex-col gap-2 text-white shadow-[0_20px_50px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Top Broadcast Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 rounded-lg object-contain bg-[#2B0944] p-0.5 border border-[#F6C915]/50 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="font-pl-display text-base font-bold uppercase tracking-wider text-white truncate">
                POINTLESS <span className="text-[#F6C915]">LIVE</span>
              </div>
              <div className="text-[10px] font-semibold text-[#C8B2DE] truncate">
                {snapshot.isLiveConnected && snapshot.liveHandle
                  ? `@${snapshot.liveHandle} · Everyone in Chat Plays`
                  : 'The Missing Piece · Lowest Score Wins'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-[#2B0944] border border-[#F6C915]/45 font-pl-mono text-xs font-extrabold text-[#F6C915] tabular-nums">
              £{snapshot.jackpot.toLocaleString()}
            </div>
            <div
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-pl-mono text-sm font-bold tabular-nums ${
                isUrgent
                  ? 'bg-red-950/80 border-red-400 text-red-200 animate-pulse'
                  : isGuessing
                    ? 'bg-[#2B0944] border-[#F6C915]/60 text-[#FFE47A]'
                    : 'bg-[#1D0630] border-white/15 text-[#C8B2DE]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{String(snapshot.timeLeft).padStart(2, '0')}s</span>
            </div>
          </div>
        </div>

        {/* Full-Width Question Prompt Banner */}
        <div className="shrink-0 rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 px-3 py-1.5 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#FFE47A]">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Crown className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              <span className="truncate">
                {snapshot.roundLabel}
                {!isFinalKind && snapshot.questionKind
                  ? ` · ${
                      snapshot.questionKind === 'HEAD_TO_HEAD'
                        ? `Board ${Math.min(snapshot.passNumber, 3)}/3`
                        : '1 Guess'
                    }`
                  : ''}
              </span>
            </span>
            <span className="text-[#C8B2DE] shrink-0">{snapshot.category}</span>
          </div>

          <h2 className="font-pl-display text-base sm:text-lg font-bold uppercase tracking-wide text-white leading-tight line-clamp-2">
            {snapshot.prompt || 'Pointless Live — Type your obscure answer in chat!'}
          </h2>

          <div className="w-full h-1.5 rounded-full bg-black/55 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-linear ${
                isUrgent
                  ? 'bg-red-500'
                  : isFinalKind
                    ? 'bg-gradient-to-r from-emerald-400 to-[#F6C915]'
                    : 'bg-gradient-to-r from-[#D4A437] to-[#FFE47A]'
              }`}
              style={{ width: isGuessing ? `${timerPct}%` : '0%' }}
            />
          </div>
        </div>

        {/* Full-Width Question Board (Column is HIDDEN until active!) */}
        <div className="shrink-0 pl-gold-bezel rounded-xl p-[2px]">
          <div className="relative rounded-[10px] bg-gradient-to-b from-[#26073F] via-[#19052B] to-[#0E0218] p-2.5 flex flex-col gap-1.5 overflow-hidden">
            <img
              src="/assets/aistudio/3d_logo_944e5372.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute -right-6 -bottom-6 w-32 h-32 object-contain opacity-[0.06]"
            />

            <div className="relative z-10 text-[10px] font-bold uppercase tracking-wider text-[#FFE47A]/90 flex items-center justify-between gap-2">
              <span className="truncate">{snapshot.title || 'Studio Board'}</span>
              <span className="text-[#C8B2DE] shrink-0">
                {snapshot.questionKind === 'OPEN'
                  ? 'Open Floor · Type 1 Answer in Chat'
                  : isFinalKind
                    ? '3 Shots · Hit 0 to Win Jackpot'
                    : 'Clue Board · Lowest Score Wins'}
              </span>
            </div>

            {/* BOARD / H2H: Clean 2-column grid */}
            {isBoardKind && (
              <div className="relative z-10 grid grid-cols-2 gap-1.5">
                {snapshot.boardTiles.slice(0, 6).map((tile, idx) => {
                  const isZero = tile.revealed && tile.score === 0;
                  return (
                    <div
                      key={tile.id}
                      className={`rounded-lg px-2.5 py-2 border flex items-center justify-between gap-2 ${
                        isZero
                          ? 'pl-tile-pointless border-[#F6C915]'
                          : tile.revealed
                            ? 'pl-tile-revealed border-[#F6C915]/50'
                            : 'pl-tile-front border-[#F6C915]/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded bg-[#12031E] border border-[#F6C915]/40 text-[#FFE47A] font-pl-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <div className="font-pl-display text-sm font-bold uppercase tracking-wide text-white truncate">
                            {tile.revealed ? tile.text : tile.clue}
                          </div>
                          {tile.revealed && tile.claimedByName && (
                            <div className="text-[9px] text-[#E9D5FF] truncate">
                              {tile.claimedByName}
                            </div>
                          )}
                        </div>
                      </div>
                      {tile.revealed ? (
                        <span
                          className={`px-2 py-0.5 rounded font-pl-mono text-xs font-extrabold tabular-nums shrink-0 ${
                            isZero
                              ? 'bg-[#F6C915] text-[#220636]'
                              : 'bg-[#12031E] text-[#FFE47A] border border-[#F6C915]/40'
                          }`}
                        >
                          {tile.score}
                        </span>
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#D5BEEB]/45 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* OPEN ROUND */}
            {snapshot.questionKind === 'OPEN' && (
              <div className="relative z-10">
                {snapshot.claimedOpenAnswers.length === 0 ? (
                  <div className="py-5 flex flex-col items-center justify-center text-center px-4 rounded-lg bg-[#12031E]/75 border border-[#F6C915]/20">
                    <Sparkles className="w-5 h-5 text-[#F6C915] mb-1" />
                    <div className="font-pl-display text-sm font-bold uppercase text-white">
                      Open Floor — Everyone in Chat Type 1 Obscure Answer!
                    </div>
                    <div className="text-[11px] text-[#C8B2DE] mt-0.5">
                      Lowest 100-person score wins · 0 is Pointless (+£250)
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {snapshot.claimedOpenAnswers.slice(-6).map((item) => {
                      const isZero = item.score === 0;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 border ${
                            isZero
                              ? 'bg-[#78350F]/50 border-[#F6C915]'
                              : 'bg-[#2B0944]/85 border-[#F6C915]/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-pl-display text-sm font-bold uppercase text-white truncate">
                              {item.text}
                            </div>
                            <div className="text-[10px] text-[#D5BEEB] truncate">
                              {item.contestantName}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded font-pl-mono text-xs font-extrabold tabular-nums shrink-0 ${
                              isZero
                                ? 'bg-[#F6C915] text-[#220636]'
                                : 'bg-[#12031E] text-[#FFE47A] border border-[#F6C915]/40'
                            }`}
                          >
                            {item.score}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* FINAL ROUND */}
            {isFinalKind && (
              <div className="relative z-10 space-y-1.5">
                <div className="text-[11px] font-bold text-[#FFE47A] flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                  <span className="truncate">
                    {snapshot.finalistName || 'Finalist'} ·{' '}
                    {snapshot.phase === 'FINAL_GUESSING'
                      ? 'Type First 3 Answers'
                      : '3 Shots'}{' '}
                    at £{snapshot.jackpot.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {snapshot.finalSlots.map((slot) => (
                    <div
                      key={slot.index}
                      className={`rounded-lg px-2.5 py-2 border flex flex-col justify-between gap-1 ${
                        slot.revealed && slot.isPointless
                          ? 'pl-tile-pointless border-[#F6C915]'
                          : slot.revealed && slot.isCorrect
                            ? 'pl-tile-revealed border-[#F6C915]/55'
                            : slot.revealed
                              ? 'bg-red-950/55 border-red-500/60'
                              : 'bg-[#12031E]/85 border-[#F6C915]/25'
                      }`}
                    >
                      <div className="text-[9px] font-bold uppercase text-[#C8B2DE]">
                        Shot #{slot.index + 1}
                      </div>
                      <div className="font-pl-display text-sm font-bold uppercase text-white truncate">
                        {slot.matchedAnswerText || slot.guess || 'Pending…'}
                      </div>
                      <div>
                        {slot.revealed ? (
                          slot.isPointless ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#F6C915] text-[#220636] font-pl-mono text-[11px] font-extrabold">
                              0 · WIN!
                            </span>
                          ) : slot.isCorrect ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600/35 text-emerald-200 font-pl-mono text-[11px] font-extrabold">
                              <Check className="w-3 h-3" /> {slot.score}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600 text-white font-pl-mono text-[11px] font-extrabold">
                              <X className="w-3 h-3" /> 100
                            </span>
                          )
                        ) : slot.guess ? (
                          <span className="text-[10px] font-bold text-[#FFE47A]">Locked</span>
                        ) : (
                          <span className="text-[10px] text-[#9E7FBC]">—</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SETUP / IDLE STATE */}
            {!snapshot.questionKind && (
              <div className="relative z-10 py-6 flex flex-col items-center justify-center text-center px-4">
                <img
                  src="/brand-logo.png"
                  alt="The Missing Piece"
                  className="w-10 h-10 rounded-xl object-contain mb-1.5"
                />
                <div className="font-pl-display text-lg font-bold uppercase tracking-wider text-white">
                  Pointless <span className="text-[#F6C915]">Live</span>
                </div>
                <div className="text-xs text-[#C8B2DE] mt-0.5">
                  Waiting for next studio show to begin…
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Full-Width & Full-Height Live Scoreboard (Top 10 Lowest Scores) */}
        <div className="flex-1 min-h-0 flex flex-col rounded-xl bg-[#140322]/90 border border-[#F6C915]/30 p-2.5 gap-1.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#FFE47A] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Live Scoreboard (Lowest Wins)</span>
            </span>
            <span className="text-[10px] text-[#C8B2DE] font-pl-mono flex items-center gap-2">
              <span>{activeCount} ACTIVE</span>
              <span className="text-emerald-300">
                {snapshot.questionKind === 'HEAD_TO_HEAD' ? 'H2H' : 'RND'}
              </span>
              <span>/</span>
              <span className="text-[#F6C915]">TOT</span>
            </span>
          </div>

          {sortedPlayers.length === 0 ? (
            <div className="flex-1 min-h-0 flex items-center justify-center rounded-lg border border-white/5 bg-[#1B052D]/60">
              <p className="text-sm font-semibold text-[#B39AC9]">
                Waiting for chat answers…
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-5 grid-flow-col gap-x-2.5 gap-y-1.5">
              {Array.from({ length: 10 }, (_, idx) => {
                const p = sortedPlayers[idx];
                if (!p) {
                  return (
                    <div
                      key={`empty-rank-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 rounded-lg bg-[#1A052C]/45 border border-white/5 text-xs text-[#6E4D8E]"
                    >
                      <span className="font-black text-[11px] w-6 shrink-0">#{idx + 1}</span>
                      <span className="flex-1 text-[11px] opacity-40">—</span>
                    </div>
                  );
                }

                const isTopThree = idx < 3 && !p.eliminated;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-1.5 px-2 rounded-lg border min-w-0 ${
                      p.eliminated
                        ? 'bg-[#12031E]/60 border-white/5 opacity-50'
                        : idx === 0
                          ? 'bg-[#360E57]/90 border-[#F6C915]/60 shadow-[inset_0_0_12px_rgba(246,201,21,0.12)]'
                          : isTopThree
                            ? 'bg-[#260840]/85 border-[#F6C915]/30'
                            : 'bg-[#1D0632]/80 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className={`font-black text-[11px] w-5 shrink-0 tabular-nums ${
                          p.eliminated
                            ? 'text-[#7E609C]'
                            : idx === 0
                              ? 'text-[#F6C915]'
                              : idx === 1
                                ? 'text-slate-200'
                                : idx === 2
                                  ? 'text-amber-400'
                                  : 'text-[#B39AC9]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <DecoratedAvatar
                        handle={p.username || p.name}
                        displayName={p.name}
                        src={p.avatarUrl}
                        alt={p.name}
                        className="w-5 h-5 border border-[#F6C915]/55 shrink-0"
                        fallbackClassName="text-[9px] font-black text-white"
                        fallbackStyle={{ backgroundColor: p.avatarColor }}
                      />
                      <span className="truncate text-xs font-bold text-white">
                        {p.name}
                      </span>
                      {!p.eliminated && isGuessing && p.hasSubmitted && (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      )}
                    </div>

                    {p.eliminated ? (
                      <div className="flex items-center gap-1.5 shrink-0 font-pl-mono text-[10px] tabular-nums">
                        <span className="font-extrabold text-red-300">OUT</span>
                        <span className="text-[#9E7FBC] pl-1 border-l border-white/15">
                          T:{p.totalScore}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0 font-pl-mono tabular-nums">
                        <span className="text-xs font-extrabold text-emerald-300">
                          {p.roundScore}
                        </span>
                        <span className="text-[11px] font-extrabold text-[#F6C915] pl-1.5 border-l border-white/15">
                          {p.totalScore}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* All-Time Hall of Fame Strip */}
        {snapshot.hofTop3.length > 0 && (
          <div className="shrink-0 rounded-xl bg-[#140322]/90 border border-[#F6C915]/25 px-2.5 py-1.5 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FFE47A] shrink-0">
              <Crown className="w-3 h-3 text-[#F6C915]" />
              <span>HOF</span>
            </span>
            <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-0">
              {snapshot.hofTop3.slice(0, 3).map((entry, idx) => (
                <div
                  key={`${entry.key || entry.name}_${idx}`}
                  className="flex items-center justify-between gap-1 px-2 py-0.5 rounded-lg bg-[#24073D]/85 border border-[#F6C915]/25 min-w-0"
                >
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[10px] font-black text-[#F6C915] shrink-0">
                      #{idx + 1}
                    </span>
                    <DecoratedAvatar
                      handle={entry.key || entry.name}
                      displayName={entry.name}
                      src={entry.avatarUrl}
                      alt={entry.name}
                      className="w-4 h-4 border border-[#F6C915]/55"
                      fallbackClassName="bg-[#3D1260] text-[8px] font-black text-[#FFE47A]"
                    />
                    <span className="text-[10px] font-bold text-white truncate">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-pl-mono text-[10px] font-extrabold text-emerald-300 shrink-0 tabular-nums">
                    {entry.wins}W
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Full-Overlay Enlarged Pointless Column (ONLY visible when column is in use!) */}
        <PointlessTower
          columnOverlay={snapshot.columnOverlay}
          jackpot={snapshot.jackpot}
          contained
        />

        {/* Contained Red X Overlay */}
        <RedXOverlay
          visible={snapshot.redXVisible}
          label={snapshot.redXLabel || '100 POINTS'}
          contained
        />

        {/* Contained Pre-Game Synopsis Popup */}
        {snapshot.phase === 'INTRO_SYNOPSIS' && (
          <GameSynopsisModal
            secondsLeft={snapshot.synopsisSecondsLeft ?? null}
            contained
            readOnly
          />
        )}

        {/* Contained All-Eliminations Overlay Card */}
        {snapshot.phase === 'ELIMINATION' &&
          !snapshot.columnOverlay?.active &&
          (snapshot.lastEliminated?.length ?? 0) > 0 && (
            <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#0B0115]/85 backdrop-blur-sm">
              <div className="pl-pop-in w-full max-w-lg max-h-[90%] rounded-2xl bg-gradient-to-b from-[#2B0944] to-[#12031E] border-2 border-red-400/70 shadow-2xl overflow-hidden flex flex-col text-white">
                <div className="bg-red-950/60 border-b border-red-500/35 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Skull className="w-5 h-5 text-red-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-red-300">
                        {snapshot.roundNumber === 3
                          ? 'End of Head-to-Head (3 Boards)'
                          : `End of Round ${snapshot.roundNumber}`}
                      </div>
                      <h3 className="font-pl-display text-xl font-bold uppercase tracking-wide truncate">
                        {snapshot.lastEliminated!.length}{' '}
                        {snapshot.lastEliminated!.length === 1 ? 'Player' : 'Players'} Eliminated
                      </h3>
                    </div>
                  </div>
                  <span className="font-pl-mono text-[10px] font-bold uppercase text-red-200/80 shrink-0">
                    {snapshot.roundNumber === 3 ? 'H2H' : 'RND'} · TOT
                  </span>
                </div>

                <div className="p-3.5 grid grid-cols-2 gap-2 overflow-y-auto pl-scroll">
                  {snapshot.lastEliminated!.map((player) => (
                    <div
                      key={player.id}
                      className="rounded-lg bg-[#140322]/90 border border-red-500/35 px-2.5 py-2 flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <DecoratedAvatar
                          handle={player.username || player.name}
                          displayName={player.name}
                          src={player.avatarUrl}
                          alt={player.name}
                          className="w-6 h-6 border border-red-400/70 shrink-0"
                          fallbackClassName="text-[9px] font-black text-white"
                          fallbackStyle={{ backgroundColor: player.avatarColor }}
                        />
                        <span className="text-xs font-bold truncate text-white">
                          {player.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-pl-mono text-xs tabular-nums shrink-0">
                        <span className="font-extrabold text-red-400">
                          {player.roundScore}
                        </span>
                        <span className="text-[10px] font-bold text-[#C8B2DE] pl-1 border-l border-white/15">
                          {player.totalScore}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        {/* Contained Game Over Celebration Banner */}
        {snapshot.phase === 'GAME_OVER' && !snapshot.columnOverlay?.active && (
          <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#0B0115]/85 backdrop-blur-sm">
            <div className="pl-pop-in w-full max-w-md rounded-2xl bg-gradient-to-b from-[#2B0944] to-[#12031E] border-2 border-[#F6C915] p-5 text-center shadow-2xl space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F6C915] text-[#220636] text-xs font-extrabold uppercase tracking-wider">
                <Trophy className="w-3.5 h-3.5" />
                {snapshot.jackpotWon ? 'Pointless Jackpot Won!' : 'Pointless Champion'}
              </div>
              <h3 className="font-pl-display text-3xl font-bold uppercase text-white">
                {snapshot.jackpotWon
                  ? `${snapshot.finalistName || 'Champion'} Wins £${snapshot.jackpot.toLocaleString()}!`
                  : `${snapshot.finalistName || 'Champion'} Takes the Trophy!`}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {snapshot.finalSlots.map((slot) => (
                  <div
                    key={slot.index}
                    className={`rounded-lg p-2 border ${
                      slot.isPointless
                        ? 'bg-[#78350F]/50 border-[#F6C915]'
                        : slot.isCorrect
                          ? 'bg-[#22073A] border-[#F6C915]/30'
                          : 'bg-red-950/50 border-red-500/40'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase truncate text-white">
                      {slot.matchedAnswerText || slot.guess || '—'}
                    </div>
                    <div className="font-pl-mono text-base font-extrabold text-[#F6C915] mt-0.5">
                      {slot.isPointless ? '0!' : slot.score ?? 100}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
