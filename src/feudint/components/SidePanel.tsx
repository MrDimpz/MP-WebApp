import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Crown,
  MessageSquare,
  Send,
  Trophy,
  Users,
} from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import type {
  ChatSubmission,
  FeudHofEntry,
  GameMode,
  GamePhase,
  Player,
} from '../types/game';

interface SidePanelProps {
  mode: GameMode;
  phase: GamePhase;
  tryNumber: 1 | 2 | 3;
  threshold: number;
  players: Player[];
  hofEntries: FeudHofEntry[];
  submissions: ChatSubmission[];
  humanPlayer: Player | undefined;
  humanSubmittedThisTry: boolean;
  humanLastGuess: string | null;
  darkMode: boolean;
  isLeaderboardPopupOpen: boolean;
  onToggleLeaderboardPopup: () => void;
  onHumanSubmit: (guess: string) => void;
  onHostSubmitSingle: (playerName: string, guess: string) => void;
  onHostSubmitBulk: (rawText: string) => number;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  mode,
  phase,
  tryNumber,
  threshold,
  players,
  hofEntries,
  submissions,
  humanPlayer,
  humanSubmittedThisTry,
  humanLastGuess,
  darkMode,
  isLeaderboardPopupOpen,
  onToggleLeaderboardPopup,
  onHumanSubmit,
  onHostSubmitSingle,
  onHostSubmitBulk,
}) => {
  const [mobileTab, setMobileTab] = useState<'chat' | 'leaderboard'>('chat');
  const [lbTab, setLbTab] = useState<'session' | 'hof'>('session');
  const [guessInput, setGuessInput] = useState('');
  const [hostPlayerName, setHostPlayerName] = useState('Viewer1');
  const [hostGuessInput, setHostGuessInput] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [submissions.length]);

  const isGuessingActive = phase === 'MAIN_GUESSING' || phase === 'FINAL_GUESSING';
  const hideFinalSpoilers = phase === 'FINAL_GUESSING';
  const isFinal =
    phase === 'FINAL_TRANSITION' ||
    phase === 'FINAL_GUESSING' ||
    phase === 'FINAL_REVEALING' ||
    phase === 'FINAL_WINNER_CELEBRATION' ||
    phase === 'GAME_OVER';

  const handleSimulatedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessInput.trim();
    if (!trimmed || !isGuessingActive) return;
    onHumanSubmit(trimmed);
    setGuessInput('');
  };

  const handleHostSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = hostPlayerName.trim() || 'Viewer';
    const cleanedGuess = hostGuessInput.trim();
    if (!cleanedGuess || !isGuessingActive) return;
    onHostSubmitSingle(cleanedName, cleanedGuess);
    setHostGuessInput('');
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkText.trim() || !isGuessingActive) return;
    const count = onHostSubmitBulk(bulkText);
    setBulkText('');
    setBulkFeedback(`Added ${count} ${count === 1 ? 'guess' : 'guesses'}`);
    setTimeout(() => setBulkFeedback(null), 2400);
  };

  const sortedPlayers = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name);
  });
  const finalists = sortedPlayers.filter((p) => p.isFinalist);
  const remainingChat = sortedPlayers.filter((p) => !p.isFinalist);
  const remainingChatFinalTotal = remainingChat.reduce((sum, p) => sum + p.finalRoundScore, 0);

  const cardBg = darkMode
    ? 'bg-[#1A052C]/92 border-[#F6C915]/25 text-white'
    : 'bg-white border-[#DFCEEE] text-[#220636] shadow-sm';
  const subBarBg = darkMode
    ? 'bg-[#12031E] border-white/10'
    : 'bg-[#F8F3FD] border-[#E3D4F4]';

  const chatSection = (
    <div className="flex-1 flex flex-col min-h-0">
      <div
        className={`hidden lg:flex items-center justify-between px-4 py-2.5 border-b shrink-0 ${subBarBg}`}
      >
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
          <span>Live Chat Feed</span>
        </div>
        <span
          className={`font-feud-mono text-xs tabular-nums ${
            darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
          }`}
        >
          {submissions.length} guesses
        </span>
      </div>

      {/* Submission Feed */}
      <div
        ref={chatScrollRef}
        className="flex-1 overflow-y-auto feud-scroll px-3.5 py-2.5 space-y-2 min-h-0"
      >
        {submissions.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6">
            <MessageSquare
              className={`w-7 h-7 mb-2 ${darkMode ? 'text-[#6E4D8E]' : 'text-[#B59ACE]'}`}
            />
            <p className="text-sm font-bold">
              {isGuessingActive ? 'Submissions are open!' : 'Waiting for the next try'}
            </p>
            <p
              className={`text-xs mt-1 ${darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'}`}
            >
              {phase === 'FINAL_GUESSING'
                ? 'Fire as many guesses as you can! Results stay hidden until time is up.'
                : mode === 'tiktok'
                ? 'TikTok viewers: type your survey guess in chat!'
                : mode === 'simulated'
                ? 'Type your survey guess below before time runs out.'
                : 'Enter guesses manually or bulk-paste chat lines below.'}
            </p>
          </div>
        ) : (
          submissions.map((sub) => {
            const isHit = !hideFinalSpoilers && sub.status === 'hit';
            const isDup = !hideFinalSpoilers && sub.status === 'duplicate';
            const isMiss = !hideFinalSpoilers && sub.status === 'miss';
            return (
              <div
                key={sub.id}
                className={`px-3 py-2 rounded-xl border text-xs transition-colors ${
                  isHit
                    ? darkMode
                      ? 'bg-emerald-950/55 border-emerald-400/45'
                      : 'bg-emerald-50 border-emerald-300'
                    : isDup
                    ? darkMode
                      ? 'bg-amber-950/45 border-[#F6C915]/40'
                      : 'bg-amber-50 border-amber-300'
                    : isMiss
                    ? darkMode
                      ? 'bg-[#220739]/75 border-white/8 opacity-75'
                      : 'bg-slate-50 border-slate-200 opacity-80'
                    : darkMode
                    ? 'bg-[#280842]/85 border-white/10'
                    : 'bg-[#FAF6FE] border-[#E3D4F4]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {sub.avatarUrl ? (
                      <DecoratedAvatar
                        displayName={sub.playerName}
                        src={sub.avatarUrl}
                        alt=""
                        className="w-5 h-5 border border-[#F6C915]/45"
                      />
                    ) : null}
                    <div className="min-w-0 break-words">
                      <span
                        className={`font-bold mr-1.5 ${
                          sub.isHuman
                            ? darkMode
                              ? 'text-[#FFE47A]'
                              : 'text-[#8B5A00]'
                            : sub.isFinalist
                            ? darkMode
                              ? 'text-amber-300'
                              : 'text-amber-700'
                            : darkMode
                            ? 'text-emerald-300'
                            : 'text-emerald-700'
                        }`}
                      >
                        {sub.playerName}
                      </span>
                      <span>{sub.guess}</span>
                    </div>
                  </div>
                  {isHit && sub.pointsAwarded ? (
                    <span className="font-feud-mono text-xs font-bold text-emerald-500 dark:text-emerald-300 whitespace-nowrap shrink-0 tabular-nums">
                      +{sub.pointsAwarded}
                    </span>
                  ) : hideFinalSpoilers ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C8B2DE] shrink-0">
                      Locked
                    </span>
                  ) : null}
                </div>
                {(isHit || isDup || isMiss) && (
                  <div className="mt-0.5 text-[11px]">
                    {isHit && (
                      <span className="text-emerald-600 dark:text-emerald-300 font-semibold">
                        Matched: {sub.matchedAnswerText}
                      </span>
                    )}
                    {isDup && (
                      <span className="text-amber-700 dark:text-[#FFE47A]">
                        Already counted ({sub.matchedAnswerText})
                      </span>
                    )}
                    {isMiss && (
                      <span className={darkMode ? 'text-[#B39AC9]' : 'text-[#6B4A8A]'}>
                        Not on the board
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Input Footer */}
      <div className={`p-3 border-t shrink-0 ${subBarBg}`}>
        {mode === 'simulated' ? (
          <div className="space-y-1.5">
            {phase === 'MAIN_GUESSING' && humanSubmittedThisTry ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/45 text-xs text-emerald-700 dark:text-emerald-200">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    Try {tryNumber} locked: <strong>{humanLastGuess}</strong>
                  </span>
                </div>
                <span className="font-bold whitespace-nowrap shrink-0">Locked</span>
              </div>
            ) : (
              <form onSubmit={handleSimulatedSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={guessInput}
                  onChange={(e) => setGuessInput(e.target.value)}
                  disabled={!isGuessingActive}
                  placeholder={
                    phase === 'FINAL_GUESSING'
                      ? 'Unlimited Top 10 guesses (hidden until end)...'
                      : isGuessingActive
                      ? `Your Try ${tryNumber} guess...`
                      : 'Revealing answers...'
                  }
                  className={`flex-1 min-w-0 px-3 py-2 rounded-lg border text-sm focus:outline-none focus:border-[#F6C915] disabled:opacity-50 ${
                    darkMode
                      ? 'bg-[#260740] border-white/15 text-white placeholder-[#A589C2]'
                      : 'bg-white border-[#D7C4EC] text-[#220636] placeholder-[#8E70AB]'
                  }`}
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={!isGuessingActive || !guessInput.trim()}
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-extrabold text-sm hover:brightness-105 disabled:opacity-40 transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            )}
            <div
              className={`flex items-center justify-between text-[11px] px-0.5 ${
                darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
              }`}
            >
              <span>
                You: <strong>{humanPlayer?.name ?? 'You'}</strong>
              </span>
              <span>
                {phase === 'FINAL_GUESSING'
                  ? 'Unlimited guesses · Revealed at 0s'
                  : '1 guess per try · TV-show fuzzy match'}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">
                {bulkOpen
                  ? 'Bulk Paste Chat'
                  : mode === 'tiktok'
                  ? 'Host Manual / Test Guess'
                  : 'Host Manual Entry'}
              </span>
              <button
                type="button"
                onClick={() => setBulkOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#D97706] dark:text-[#FFE47A] hover:underline cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>{bulkOpen ? 'Single Entry' : 'Bulk Paste'}</span>
              </button>
            </div>

            {!bulkOpen ? (
              <form onSubmit={handleHostSingleSubmit} className="space-y-2">
                <div className="grid grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={hostPlayerName}
                    onChange={(e) => setHostPlayerName(e.target.value)}
                    disabled={!isGuessingActive}
                    placeholder="Player"
                    className={`col-span-2 px-2.5 py-1.5 rounded-lg border text-xs sm:text-sm focus:outline-none focus:border-[#F6C915] disabled:opacity-50 ${
                      darkMode
                        ? 'bg-[#260740] border-white/15 text-white placeholder-[#A589C2]'
                        : 'bg-white border-[#D7C4EC] text-[#220636] placeholder-[#8E70AB]'
                    }`}
                  />
                  <input
                    type="text"
                    value={hostGuessInput}
                    onChange={(e) => setHostGuessInput(e.target.value)}
                    disabled={!isGuessingActive}
                    placeholder="Survey guess..."
                    className={`col-span-3 px-2.5 py-1.5 rounded-lg border text-xs sm:text-sm focus:outline-none focus:border-[#F6C915] disabled:opacity-50 ${
                      darkMode
                        ? 'bg-[#260740] border-white/15 text-white placeholder-[#A589C2]'
                        : 'bg-white border-[#D7C4EC] text-[#220636] placeholder-[#8E70AB]'
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={!isGuessingActive || !hostGuessInput.trim()}
                  className="w-full py-1.5 px-4 rounded-lg bg-gradient-to-b from-[#FFE47A] via-[#F6C915] to-[#D4A437] text-[#1D0830] font-extrabold text-xs sm:text-sm hover:brightness-105 disabled:opacity-40 transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  Add Guess
                </button>
              </form>
            ) : (
              <form onSubmit={handleBulkSubmit} className="space-y-2">
                <textarea
                  rows={3}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  disabled={!isGuessingActive}
                  placeholder={'Alex: batteries\nJordan: rubber bands\nSam: tape'}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none focus:border-[#F6C915] disabled:opacity-50 resize-none font-feud-mono ${
                    darkMode
                      ? 'bg-[#260740] border-white/15 text-white placeholder-[#A589C2]'
                      : 'bg-white border-[#D7C4EC] text-[#220636] placeholder-[#8E70AB]'
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                    {bulkFeedback ?? 'Format: Name: Guess'}
                  </span>
                  <button
                    type="submit"
                    disabled={!isGuessingActive || !bulkText.trim()}
                    className="py-1.5 px-3 rounded-lg bg-[#F6C915] text-[#1D0830] font-extrabold text-xs hover:brightness-105 disabled:opacity-40 cursor-pointer"
                  >
                    Import
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const leaderboardSection = (
    <div className="flex-1 flex flex-col min-h-0">
      <div
        className={`flex items-center justify-between gap-1.5 px-3.5 py-2.5 border-b shrink-0 ${subBarBg}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Trophy className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
          <span className="text-xs font-extrabold uppercase tracking-wider truncate">
            {lbTab === 'session' ? `Standings (${threshold})` : 'Hall of Fame'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleLeaderboardPopup}
            title="Pop up Top 10 Leaderboard over the main board"
            className={`px-2 py-1 rounded-md border text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
              isLeaderboardPopupOpen
                ? 'bg-[#F6C915] border-[#FFE47A] text-[#1D0830]'
                : darkMode
                ? 'bg-[#2B0944] hover:bg-[#3A0F5C] border-[#F6C915]/40 text-[#FFE47A]'
                : 'bg-[#F4ECFC] hover:bg-[#EADBF9] border-[#D7C4EC] text-[#4C266D]'
            }`}
          >
            Pop Up
          </button>

          <div className="flex rounded-md overflow-hidden border border-[#F6C915]/35 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setLbTab('session')}
              className={`px-2 py-1 cursor-pointer ${
                lbTab === 'session'
                  ? 'bg-[#F6C915] text-[#1D0830]'
                  : darkMode
                  ? 'bg-[#2B0944] text-[#D8C5EC]'
                  : 'bg-[#F4ECFC] text-[#4C266D]'
              }`}
            >
              Session
            </button>
            <button
              type="button"
              onClick={() => setLbTab('hof')}
              className={`px-2 py-1 cursor-pointer ${
                lbTab === 'hof'
                  ? 'bg-[#F6C915] text-[#1D0830]'
                  : darkMode
                  ? 'bg-[#2B0944] text-[#D8C5EC]'
                  : 'bg-[#F4ECFC] text-[#4C266D]'
              }`}
            >
              HOF
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto feud-scroll px-3.5 py-2.5 space-y-2 min-h-0">
        {lbTab === 'hof' ? (
          hofEntries.length === 0 ? (
            <p
              className={`text-xs py-6 text-center ${
                darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'
              }`}
            >
              Finish a Top 10 Final Round to crown the first Feud Live Champion!
            </p>
          ) : (
            hofEntries.map((entry, idx) => (
              <div
                key={`${entry.key || entry.name}_${idx}`}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                  darkMode
                    ? 'bg-[#24083B] border-[#F6C915]/25'
                    : 'bg-[#FAF6FE] border-[#E3D4F4]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Crown className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                  <span className="text-xs font-black text-[#F6C915]">#{idx + 1}</span>
                  {entry.avatarUrl && (
                    <DecoratedAvatar
                      handle={entry.key || entry.name}
                      displayName={entry.name}
                      src={entry.avatarUrl}
                      alt=""
                      className="w-6 h-6 border border-[#F6C915]/50"
                    />
                  )}
                  <span className="text-xs font-bold truncate">{entry.name}</span>
                </div>
                <span className="text-xs font-extrabold text-emerald-500 dark:text-emerald-300 shrink-0">
                  {entry.wins} {entry.wins === 1 ? 'Win' : 'Wins'}
                </span>
              </div>
            ))
          )
        ) : sortedPlayers.length === 0 ? (
          <p
            className={`text-xs py-6 text-center ${
              darkMode ? 'text-[#B79AD4]' : 'text-[#6B4A8A]'
            }`}
          >
            Players appear here as soon as they join or submit a survey guess!
          </p>
        ) : !isFinal ? (
          sortedPlayers.map((player, idx) => {
            const progress = Math.min(100, Math.round((player.score / threshold) * 100));
            const qualified = player.score >= threshold;
            return (
              <div
                key={player.id}
                className={`px-3 py-2 rounded-xl border transition-colors ${
                  player.isHuman
                    ? darkMode
                      ? 'bg-[#360E59]/85 border-[#F6C915]/60'
                      : 'bg-amber-50 border-amber-400'
                    : qualified
                    ? darkMode
                      ? 'bg-emerald-950/55 border-emerald-400/45'
                      : 'bg-emerald-50 border-emerald-300'
                    : darkMode
                    ? 'bg-[#24083B]/80 border-white/8'
                    : 'bg-[#FAF6FE] border-[#E3D4F4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-feud-mono text-[11px] font-bold text-[#F6C915] w-5 tabular-nums shrink-0">
                      #{idx + 1}
                    </span>
                    {player.avatarUrl ? (
                      <DecoratedAvatar
                        handle={player.username || player.name}
                        displayName={player.name}
                        src={player.avatarUrl}
                        alt=""
                        className="w-5 h-5 border border-[#F6C915]/45"
                      />
                    ) : null}
                    <span className="text-xs sm:text-sm font-bold truncate">{player.name}</span>
                    {qualified && (
                      <Crown
                        className="w-3.5 h-3.5 text-[#F6C915] shrink-0"
                        aria-label="Qualified"
                      />
                    )}
                  </div>
                  <div className="flex items-baseline gap-1.5 shrink-0">
                    {player.lastRoundDelta > 0 && (
                      <span className="font-feud-mono text-[11px] font-bold text-emerald-500 dark:text-emerald-300 tabular-nums">
                        +{player.lastRoundDelta}
                      </span>
                    )}
                    <span className="font-feud-mono text-xs sm:text-sm font-bold tabular-nums">
                      {player.score}
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div
                    className={`flex-1 h-1.5 rounded-full overflow-hidden ${
                      darkMode ? 'bg-[#12031E]' : 'bg-[#E5D7F4]'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        qualified
                          ? 'bg-emerald-400'
                          : progress >= 70
                          ? 'bg-[#F6C915]'
                          : 'bg-purple-400'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-feud-mono tabular-nums whitespace-nowrap ${
                      darkMode ? 'text-[#C8B2DE]' : 'text-[#6B4A8A]'
                    }`}
                  >
                    {qualified ? 'Finalist' : `${Math.max(0, threshold - player.score)} left`}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#D97706] dark:text-[#FFE47A]">
                <span className="inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  Finalists ({finalists.length})
                </span>
                <span className="font-feud-mono tabular-nums">Total (+Top 10)</span>
              </div>
              {finalists.map((p, idx) => (
                <div
                  key={p.id}
                  className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                    p.isHuman
                      ? darkMode
                        ? 'bg-[#3D1260] border-[#F6C915]'
                        : 'bg-amber-50 border-amber-400'
                      : darkMode
                      ? 'bg-[#2B0944] border-[#F6C915]/35'
                      : 'bg-[#FAF6FE] border-[#DFCEEE]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-feud-mono text-[11px] text-[#F6C915] w-4 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="text-xs sm:text-sm font-bold truncate">{p.name}</span>
                  </div>
                  <div className="font-feud-mono text-xs tabular-nums flex items-center gap-1.5 shrink-0">
                    <span className="font-bold">{p.score}</span>
                    <span className="text-[#D97706] dark:text-[#FFE47A]">
                      (+{p.finalRoundScore})
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Remaining Chat ({remainingChat.length})
                </span>
                <span className="font-feud-mono tabular-nums">
                  Team: +{remainingChatFinalTotal}
                </span>
              </div>
              {remainingChat.map((p) => (
                <div
                  key={p.id}
                  className={`px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 ${
                    darkMode
                      ? 'bg-[#210638] border-white/10'
                      : 'bg-[#F8F3FD] border-[#E3D4F4]'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{p.name}</span>
                  <div className="font-feud-mono text-xs tabular-nums flex items-center gap-1.5 shrink-0">
                    <span>{p.score}</span>
                    {p.finalRoundScore > 0 && (
                      <span className="text-emerald-500 dark:text-emerald-300 font-bold">
                        (+{p.finalRoundScore})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <aside className="flex flex-col gap-4">
      {/* Mobile Tab Switcher (< lg) */}
      <div className={`lg:hidden border rounded-2xl flex flex-col h-[500px] overflow-hidden ${cardBg}`}>
        <div className={`p-2 border-b grid grid-cols-2 gap-1.5 shrink-0 ${subBarBg}`}>
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              mobileTab === 'chat'
                ? 'bg-[#340A54] text-[#FFE47A] border border-[#F6C915]/55'
                : darkMode
                ? 'text-[#C8B2DE] hover:text-white'
                : 'text-[#6B4A8A] hover:text-[#220636]'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>Live Chat ({submissions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('leaderboard')}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              mobileTab === 'leaderboard'
                ? 'bg-[#340A54] text-[#FFE47A] border border-[#F6C915]/55'
                : darkMode
                ? 'text-[#C8B2DE] hover:text-white'
                : 'text-[#6B4A8A] hover:text-[#220636]'
            }`}
          >
            <Trophy className="w-4 h-4 text-[#F6C915]" />
            <span>Leaderboard ({players.length})</span>
          </button>
        </div>
        {mobileTab === 'chat' ? chatSection : leaderboardSection}
      </div>

      {/* Desktop Dual Stacked Panels (lg+) */}
      <div className="hidden lg:flex lg:flex-col gap-3.5 h-[calc(100vh-116px)] min-h-[580px] max-h-[820px]">
        <div className={`flex-[1.15] min-h-0 border rounded-2xl overflow-hidden flex flex-col ${cardBg}`}>
          {chatSection}
        </div>
        <div className={`flex-[0.85] min-h-0 border rounded-2xl overflow-hidden flex flex-col ${cardBg}`}>
          {leaderboardSection}
        </div>
      </div>
    </aside>
  );
};
