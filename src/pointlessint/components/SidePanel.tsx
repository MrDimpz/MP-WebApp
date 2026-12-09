import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Radio,
  Send,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type {
  Contestant,
  FinalGuessSlot,
  GameMode,
  GamePhase,
  HallOfFameEntry,
  PointlessAnswer,
  RoundKind,
} from '../types/game';

interface PersistentWinEntry {
  key: string;
  name: string;
  avatarUrl?: string;
  wins: number;
}

interface SidePanelProps {
  mode: GameMode;
  phase: GamePhase;
  roundKind: RoundKind | null;
  contestants: Contestant[];
  hofEntries: HallOfFameEntry[];
  persistentHof: PersistentWinEntry[];
  humanContestant: Contestant | undefined;
  selectedClue: PointlessAnswer | null;
  requiresClueSelection: boolean;
  isFinalistInteractive: boolean;
  isLiveConnected: boolean;
  liveHandle: string;
  darkMode: boolean;
  finalistName?: string | null;
  finalSlots?: FinalGuessSlot[];
  onHumanSubmit: (guess: string) => void;
  onSubmitFinalAnswers: (answers: [string, string, string]) => void;
}

type ScoreboardTab = 'scoreboard' | 'hof';

export const SidePanel: React.FC<SidePanelProps> = ({
  mode,
  phase,
  roundKind,
  contestants,
  hofEntries,
  persistentHof,
  humanContestant,
  selectedClue,
  requiresClueSelection,
  isFinalistInteractive,
  isLiveConnected,
  liveHandle,
  darkMode,
  finalistName,
  finalSlots,
  onHumanSubmit,
  onSubmitFinalAnswers,
}) => {
  const [tab, setTab] = useState<ScoreboardTab>('scoreboard');
  const [guessInput, setGuessInput] = useState('');
  const [finalAnswers, setFinalAnswers] = useState<[string, string, string]>(['', '', '']);

  useEffect(() => {
    if (phase === 'FINAL_GUESSING') {
      setFinalAnswers(['', '', '']);
      setTab('scoreboard');
    }
  }, [phase]);

  const panelBg = darkMode
    ? 'bg-[#1A052D]/95 border-[#F6C915]/25 text-white'
    : 'bg-white/95 border-[#D8C5EC] text-[#220636]';

  const mutedText = darkMode ? 'text-[#C8B2DE]' : 'text-[#6A458C]';
  const inputBg = darkMode
    ? 'bg-[#12031E] border-[#F6C915]/30 text-white placeholder-[#8B6BA8]'
    : 'bg-[#FAF5FF] border-[#D2BAE8] text-[#220636] placeholder-[#8B6BA8]';

  const handleHumanFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessInput.trim();
    if (!trimmed) return;
    onHumanSubmit(trimmed);
    setGuessInput('');
  };

  const lockedFinalChatCount =
    finalSlots?.filter((s) => s.guess.trim().length > 0).length ?? 0;

  const handleFinalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolved: [string, string, string] = [
      finalAnswers[0].trim() || finalSlots?.[0]?.guess.trim() || '',
      finalAnswers[1].trim() || finalSlots?.[1]?.guess.trim() || '',
      finalAnswers[2].trim() || finalSlots?.[2]?.guess.trim() || '',
    ];
    if (!resolved.some((a) => a.length > 0)) return;
    onSubmitFinalAnswers(resolved);
  };

  const sortedScoreboard = [...contestants].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.roundScore !== b.roundScore) return a.roundScore - b.roundScore;
    if (roundKind === 'HEAD_TO_HEAD' && a.h2hWins !== b.h2hWins) {
      return b.h2hWins - a.h2hWins;
    }
    if (a.totalScore !== b.totalScore) return a.totalScore - b.totalScore;
    return b.pointlessCount - a.pointlessCount;
  });

  const activeCount = contestants.filter((c) => !c.eliminated).length;
  const submittedCount = contestants.filter((c) => !c.eliminated && c.hasSubmitted).length;

  return (
    <div
      className={`rounded-2xl border shadow-xl flex flex-col h-full min-h-[520px] overflow-hidden ${panelBg}`}
    >
      {/* Scoreboard / Hall of Fame Header */}
      <div
        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border-b ${
          darkMode ? 'border-[#F6C915]/20 bg-[#12031E]/85' : 'border-[#E6D6F5] bg-[#F6EEFD]'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('scoreboard')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-all ${
              tab === 'scoreboard'
                ? darkMode
                  ? 'bg-[#360E57] text-[#FFE47A] border border-[#F6C915]/45'
                  : 'bg-white text-[#2B0944] border border-[#D8C5EC]'
                : `${mutedText} hover:opacity-80`
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Scoreboard ({activeCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('hof')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-all ${
              tab === 'hof'
                ? darkMode
                  ? 'bg-[#360E57] text-[#FFE47A] border border-[#F6C915]/45'
                  : 'bg-white text-[#2B0944] border border-[#D8C5EC]'
                : `${mutedText} hover:opacity-80`
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Hall of Fame</span>
          </button>
        </div>

        {phase === 'GUESSING' && (
          <span className="font-pl-mono text-[11px] font-bold text-emerald-400 shrink-0">
            {submittedCount} locked
          </span>
        )}
      </div>

      {/* Compact Action Strip (TikTok LIVE open-chat indicator, Solo input, or Final 3-shot input) */}
      {tab === 'scoreboard' && (
        <div
          className={`px-3.5 py-2.5 border-b ${
            darkMode ? 'border-[#F6C915]/20 bg-[#22073A]/55' : 'border-[#E6D6F5] bg-[#FAF5FF]'
          }`}
        >
          {phase === 'FINAL_GUESSING' && isFinalistInteractive ? (
            <form onSubmit={handleFinalSubmit} className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold uppercase tracking-wider text-[#F6C915] truncate">
                  {mode === 'tiktok'
                    ? `${finalistName || 'Finalist'}'s First 3 Chat Answers`
                    : 'Final 3 Answers'}
                </span>
                {mode === 'tiktok' && (
                  <span className="font-pl-mono text-[11px] font-extrabold text-emerald-400 shrink-0">
                    {lockedFinalChatCount}/3 locked
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {[0, 1, 2].map((idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={finalAnswers[idx]}
                    onChange={(e) => {
                      const next: [string, string, string] = [...finalAnswers] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      setFinalAnswers(next);
                    }}
                    placeholder={
                      finalSlots?.[idx]?.guess
                        ? `Locked from chat: ${finalSlots[idx].guess}`
                        : `Final Answer #${idx + 1}...`
                    }
                    className={`w-full px-3 py-1.5 rounded-lg border text-sm font-medium focus:outline-none focus:border-[#F6C915] ${inputBg}`}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-gradient-to-r from-[#F6C915] via-[#FFE47A] to-[#D4A437] text-[#220636] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Lock In 3 Final Answers</span>
              </button>
            </form>
          ) : mode === 'simulated' ? (
            <form onSubmit={handleHumanFormSubmit} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">
                  {humanContestant?.eliminated
                    ? 'You were eliminated — watching round'
                    : humanContestant?.hasSubmitted
                      ? `Locked in: "${humanContestant.pendingGuess}"`
                      : 'Your Answer'}
                </span>
                {selectedClue && (
                  <span className="text-[11px] font-bold text-[#F6C915] truncate max-w-[150px]">
                    Clue: {selectedClue.clue}
                  </span>
                )}
              </div>
              {phase === 'GUESSING' &&
              humanContestant &&
              !humanContestant.eliminated &&
              !humanContestant.hasSubmitted ? (
                <>
                  {requiresClueSelection && !selectedClue && (
                    <div className="text-[11px] text-[#FFE47A]">
                      Click a clue tile on the board or type any valid answer.
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={guessInput}
                      onChange={(e) => setGuessInput(e.target.value)}
                      placeholder={
                        selectedClue
                          ? `Answer for "${selectedClue.clue}"...`
                          : 'Type your most obscure answer...'
                      }
                      className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium focus:outline-none focus:border-[#F6C915] ${inputBg}`}
                    />
                    <button
                      type="submit"
                      disabled={!guessInput.trim()}
                      className="px-3.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE47A] disabled:opacity-40 text-[#220636] font-extrabold cursor-pointer"
                      aria-label="Submit Answer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </>
              ) : null}
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Radio
                  className={`w-4 h-4 shrink-0 ${
                    isLiveConnected ? 'text-emerald-400 animate-pulse' : 'text-[#F6C915]'
                  }`}
                />
                <span className="font-semibold truncate">
                  {isLiveConnected && liveHandle
                    ? `Everyone in @${liveHandle} chat can type 1 answer!`
                    : 'Open TikTok LIVE Chat — type an answer to join the scoreboard!'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: LIVE SCOREBOARD (Unlimited Players, Ranked Lowest Score First) */}
      {tab === 'scoreboard' && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {sortedScoreboard.length > 0 && (
            <div
              className={`shrink-0 px-4 py-1.5 border-b flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider ${
                darkMode
                  ? 'border-[#F6C915]/15 bg-[#12031E]/65 text-[#C8B2DE]'
                  : 'border-[#E6D6F5] bg-[#FAF5FF] text-[#6A458C]'
              }`}
            >
              <span>Player ({activeCount} Active)</span>
              <div className="flex items-center gap-3 shrink-0 font-pl-mono">
                <span className="w-14 text-right">
                  {roundKind === 'HEAD_TO_HEAD' ? 'H2H PTS' : 'ROUND'}
                </span>
                <span className="w-14 text-right text-[#F6C915]">TOTAL</span>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto pl-scroll p-3 space-y-2">
            {sortedScoreboard.length === 0 ? (
              <div className={`py-14 text-center space-y-2 px-4 ${mutedText}`}>
                <Users className="w-8 h-8 text-[#F6C915] mx-auto opacity-80" />
                <div className="font-pl-display text-lg font-bold uppercase text-white">
                  Waiting for Chat Players…
                </div>
                <p className="text-xs">
                  Anyone who types an answer in TikTok LIVE chat automatically joins the
                  scoreboard. Lowest score wins!
                </p>
              </div>
            ) : (
              sortedScoreboard.map((c, idx) => {
                const isLeader = !c.eliminated && idx === 0;
                return (
                  <div
                    key={c.id}
                    className={`pl-pop-in rounded-xl px-3 py-2 border flex items-center justify-between gap-2 transition-all ${
                      c.eliminated
                        ? darkMode
                          ? 'bg-[#12031E]/60 border-white/5 opacity-55'
                          : 'bg-[#F3E8FD]/60 border-[#E6D6F5] opacity-60'
                        : isLeader
                          ? darkMode
                            ? 'bg-[#360E57]/90 border-[#F6C915]/65 shadow-[inset_0_0_16px_rgba(246,201,21,0.12)]'
                            : 'bg-[#FFF9E3] border-[#D4A437]'
                          : darkMode
                            ? 'bg-[#22073A]/85 border-[#F6C915]/20'
                            : 'bg-white border-[#E6D6F5]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`w-6 text-center font-pl-mono text-xs font-extrabold shrink-0 ${
                          c.eliminated
                            ? 'text-[#7E609C]'
                            : idx === 0
                              ? 'text-[#F6C915]'
                              : idx === 1
                                ? 'text-slate-200'
                                : idx === 2
                                  ? 'text-amber-400'
                                  : 'text-[#B89AD4]'
                        }`}
                      >
                        #{idx + 1}
                      </span>

                      <DecoratedAvatar
                        handle={c.username || c.name}
                        displayName={c.name}
                        src={c.avatarUrl}
                        alt={c.name}
                        className="w-8 h-8 border border-[#F6C915]/55 shrink-0"
                        fallbackClassName="text-xs font-extrabold text-white"
                        fallbackStyle={{ backgroundColor: c.avatarColor }}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold truncate flex items-center gap-1.5">
                          <span className="truncate">{c.name}</span>
                          {isLeader && (
                            <Crown className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                          )}
                          {!c.eliminated && phase === 'GUESSING' && c.hasSubmitted && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className={`text-[10.5px] flex items-center gap-2 ${mutedText}`}>
                          {c.eliminated ? (
                            <span className="text-red-300 font-semibold">
                              Eliminated R{c.eliminatedRound ?? '?'}
                            </span>
                          ) : (
                            <>
                              {roundKind === 'HEAD_TO_HEAD' && c.h2hWins > 0 && (
                                <span className="text-[#FFE47A] font-bold font-pl-mono">
                                  {c.h2hWins} Board {c.h2hWins === 1 ? 'Win' : 'Wins'}
                                </span>
                              )}
                              {c.pointlessCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[#F6C915] font-bold">
                                  <Sparkles className="w-3 h-3" /> {c.pointlessCount}×0
                                </span>
                              )}
                              {roundKind !== 'HEAD_TO_HEAD' && c.pointlessCount === 0 && (
                                <span>
                                  {phase === 'GUESSING'
                                    ? c.hasSubmitted
                                      ? 'Answer locked'
                                      : 'Waiting…'
                                    : `${c.passHistory.length} ${c.passHistory.length === 1 ? 'rd' : 'rds'}`}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Explicit Round/H2H + Total Score Columns */}
                    <div className="flex items-center gap-3 shrink-0 font-pl-mono tabular-nums">
                      <div className="w-14 text-right">
                        <div
                          className={`text-lg font-extrabold leading-none ${
                            c.eliminated
                              ? 'text-[#7E609C]'
                              : isLeader
                                ? 'text-emerald-400'
                                : darkMode
                                  ? 'text-white'
                                  : 'text-[#2B0944]'
                          }`}
                        >
                          {c.roundScore}
                        </div>
                        <div className="text-[9px] font-bold uppercase text-[#A485C4] mt-0.5">
                          {roundKind === 'HEAD_TO_HEAD' ? 'H2H' : 'RND'}
                        </div>
                      </div>

                      <div
                        className={`w-14 text-right pl-2.5 border-l ${
                          darkMode ? 'border-white/10' : 'border-[#E6D6F5]'
                        }`}
                      >
                        <div
                          className={`text-lg font-extrabold leading-none ${
                            c.eliminated
                              ? 'text-[#7E609C]'
                              : darkMode
                                ? 'text-[#F6C915]'
                                : 'text-[#8A5A00]'
                          }`}
                        >
                          {c.totalScore}
                        </div>
                        <div className="text-[9px] font-bold uppercase text-[#C8B2DE] mt-0.5">
                          TOTAL
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HALL OF FAME */}
      {tab === 'hof' && (
        <div className="flex-1 overflow-y-auto pl-scroll p-3.5 space-y-3">
          {persistentHof.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#F6C915]">
                <Crown className="w-3.5 h-3.5" />
                <span>All-Time Pointless Champions</span>
              </div>
              {persistentHof.slice(0, 10).map((entry, idx) => (
                <div
                  key={`${entry.key}_${idx}`}
                  className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    idx === 0
                      ? darkMode
                        ? 'bg-[#360E57]/90 border-[#F6C915]/60'
                        : 'bg-[#FFF9E3] border-[#D4A437]'
                      : darkMode
                        ? 'bg-[#22073A]/85 border-[#F6C915]/20'
                        : 'bg-white border-[#E6D6F5]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-pl-mono text-xs font-extrabold text-[#F6C915] w-6">
                      #{idx + 1}
                    </span>
                    <DecoratedAvatar
                      handle={entry.key || entry.name}
                      displayName={entry.name}
                      src={entry.avatarUrl}
                      alt={entry.name}
                      className="w-6 h-6 border border-[#F6C915]/50"
                      fallbackClassName="bg-[#3D1260] text-[10px] font-black text-[#FFE47A]"
                    />
                    <span className="text-xs font-bold truncate">{entry.name}</span>
                  </div>
                  <span className="font-pl-mono text-xs font-extrabold text-emerald-400 shrink-0">
                    {entry.wins}W
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFE47A]">
              <Trophy className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Studio Jackpot Records</span>
            </div>

            {hofEntries.length === 0 ? (
              <div className={`py-8 text-center text-xs ${mutedText}`}>
                Complete a show to record Pointless trophies, zero-point answers, and jackpots
                won.
              </div>
            ) : (
              hofEntries.map((entry, idx) => (
                <div
                  key={entry.name}
                  className={`rounded-xl p-3 border flex items-center justify-between gap-2 ${
                    darkMode
                      ? 'bg-[#22073A]/80 border-[#F6C915]/20'
                      : 'bg-white border-[#E6D6F5]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-md font-pl-mono text-xs font-extrabold flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[#F6C915] text-[#220636]'
                          : 'bg-[#360E57] text-[#E9D5FF]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <DecoratedAvatar
                      handle={entry.key || entry.name}
                      displayName={entry.name}
                      src={entry.avatarUrl}
                      alt={entry.name}
                      className="w-7 h-7 border border-[#F6C915]/45"
                      fallbackClassName="bg-[#3D1260] text-[10px] font-black text-[#FFE47A]"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{entry.name}</div>
                      <div className={`text-[11px] flex items-center gap-2 ${mutedText}`}>
                        <span className="inline-flex items-center gap-0.5">
                          <Award className="w-3 h-3 text-[#F6C915]" /> {entry.trophies} trophies
                        </span>
                        <span>· {entry.pointlessAnswers} zeros</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-pl-mono text-sm font-extrabold text-[#F6C915] tabular-nums">
                      £{entry.totalJackpotWon.toLocaleString()}
                    </div>
                    <div className={`text-[10px] ${mutedText}`}>{entry.gamesPlayed} shows</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
