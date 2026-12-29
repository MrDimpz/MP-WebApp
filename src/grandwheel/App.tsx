import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Heart,
  HelpCircle,
  LogIn,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Ticket,
  Trophy,
  Volume2,
  VolumeX,
  Menu,
  X,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UnifiedAuthModal } from '@/components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { CLOUD_HYDRATED_EVENT } from '@/lib/cloud-progress';
import {
  getLondonTodayDateStr,
  recordDailyPuzzleSolved,
  useDailyStreak,
} from '@/lib/daily-streak';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getCleanDisplayName,
  saveUnifiedLeaderboardScore,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import {
  PUZZLE_BANK,
  PUZZLE_CATEGORIES,
  PuzzleCategory,
  PuzzleItem,
  layoutPuzzleToGrid,
  normalizeForSolve,
  isVowel,
  getUniqueLettersInPhrase,
} from './data/puzzles';
import {
  WheelWedge,
  VOWEL_COST,
  SOLO_MAX_LIVES,
} from './data/wheelConfig';
import { soundEngine } from './utils/soundEngine';
import {
  GrandWheelStats,
  loadGrandWheelPrefs,
  loadGrandWheelStats,
  recordGrandWheelGameStart,
  recordGrandWheelRoundWin,
  saveGrandWheelPrefs,
} from './utils/storage';
import { PuzzleBoard } from './components/PuzzleBoard';
import { SpinningWheel, SpinningWheelHandle } from './components/SpinningWheel';
import { Scoreboard, Player, formatGBP } from './components/Scoreboard';
import {
  ActionButtons,
  LetterKeyboard,
  TurnPhase,
} from './components/ControlDeck';
import { StartScreen, GameStartConfig } from './components/StartScreen';
import {
  SolveModal,
  CustomPuzzleModal,
  FreeSpinModal,
  RoundEndModal,
  HowToPlayModal,
} from './components/Modals';
import { ConfettiOverlay } from './components/ConfettiOverlay';
import './index.css';

type BannerTone = 'neutral' | 'gold' | 'teal' | 'danger';

interface StatusBanner {
  headline: string;
  detail: string;
  tone: BannerTone;
}

interface PendingFreeSpin {
  reason: string;
  costLifeInSolo: boolean;
}

export default function GrandWheelApp() {
  const { user } = useUnifiedAuth();
  const { darkMode, toggleDarkMode } = useSiteTheme();
  const todayDateKey = useMemo(() => getLondonTodayDateStr(), []);

  const [screen, setScreen] = useState<'START' | 'GAME'>('START');
  const [muted, setMuted] = useState<boolean>(() => {
    const initialMuted = !loadGrandWheelPrefs().soundEnabled;
    soundEngine.setMuted(initialMuted);
    return initialMuted;
  });

  // Persistent stats + cloud hydration
  const [stats, setStats] = useState<GrandWheelStats>(() => loadGrandWheelStats());

  useEffect(() => {
    const refreshFromStorage = () => {
      setStats(loadGrandWheelStats());
    };
    refreshFromStorage();
    window.addEventListener(CLOUD_HYDRATED_EVENT, refreshFromStorage);
    window.addEventListener('unified-auth-updated', refreshFromStorage);
    window.addEventListener('mp-site-auth-updated', refreshFromStorage);
    return () => {
      window.removeEventListener(CLOUD_HYDRATED_EVENT, refreshFromStorage);
      window.removeEventListener('unified-auth-updated', refreshFromStorage);
      window.removeEventListener('mp-site-auth-updated', refreshFromStorage);
    };
  }, [user?.uid]);

  const solvedToday = useMemo(
    () =>
      stats.lastSolvedDate === todayDateKey ||
      stats.solvedDates.includes(todayDateKey),
    [stats.lastSolvedDate, stats.solvedDates, todayDateKey]
  );

  const dailyStreak = useDailyStreak('grandwheel', todayDateKey, solvedToday);

  // Unified Account & Leaderboard modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('leaderboards');
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsCompactMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const openAuthModal = useCallback((tab: 'account' | 'leaderboards') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  // Game session state
  const [players, setPlayers] = useState<Player[]>([
    { id: 0, name: 'Solo Contestant', roundBank: 0, totalScore: 0, freeSpins: 0 },
  ]);
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [categoryFilter, setCategoryFilter] = useState<PuzzleCategory | 'ALL'>('ALL');
  const [usedPuzzleIds, setUsedPuzzleIds] = useState<string[]>([]);

  // Solo mode state
  const [soloLives, setSoloLives] = useState<number>(SOLO_MAX_LIVES);
  const [isNewHighScore, setIsNewHighScore] = useState<boolean>(false);

  // Active puzzle state
  const [currentPuzzle, setCurrentPuzzle] = useState<PuzzleItem>(PUZZLE_BANK[0]);
  const [guessedLetters, setGuessedLetters] = useState<Set<string>>(() => new Set());
  const [revealedPositions, setRevealedPositions] = useState<Set<string>>(() => new Set());
  const [highlightedPositions, setHighlightedPositions] = useState<Set<string>>(() => new Set());

  // Turn state
  const [phase, setPhase] = useState<TurnPhase>('CHOOSE_ACTION');
  const [activeWedge, setActiveWedge] = useState<WheelWedge | null>(null);
  const [banner, setBanner] = useState<StatusBanner>({
    headline: 'Ready to Spin',
    detail: 'Spin the wheel, drag it directly, or solve the puzzle.',
    tone: 'neutral',
  });

  // Modals & celebration
  const [solveOpen, setSolveOpen] = useState<boolean>(false);
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);
  const [pendingStartConfig, setPendingStartConfig] = useState<GameStartConfig | null>(null);
  const [pendingFreeSpin, setPendingFreeSpin] = useState<PendingFreeSpin | null>(null);
  const [lastRoundBanked, setLastRoundBanked] = useState<number>(0);
  const [roundWinner, setRoundWinner] = useState<Player | null>(null);
  const [confettiActive, setConfettiActive] = useState<boolean>(false);

  const wheelRef = useRef<SpinningWheelHandle | null>(null);
  const timersRef = useRef<number[]>([]);
  const roundTokenRef = useRef<number>(0);

  const isSoloMode = players.length === 1;
  const activePlayer = players[activePlayerIndex] ?? players[0];
  const soloHighScore = stats.bestScore;

  const clearScheduledTimers = useCallback(() => {
    roundTokenRef.current += 1;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const token = roundTokenRef.current;
    const id = window.setTimeout(() => {
      if (roundTokenRef.current !== token) return;
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearScheduledTimers();
  }, [clearScheduledTimers]);

  // Compute grid layout for current puzzle
  const boardLayout = useMemo(
    () => layoutPuzzleToGrid(currentPuzzle.phrase),
    [currentPuzzle.phrase]
  );

  // Track remaining unguessed consonants and vowels in the puzzle
  const { hasRemainingConsonants, hasRemainingVowels, allLetterKeys } = useMemo(() => {
    const unique = getUniqueLettersInPhrase(currentPuzzle.phrase);
    let remCons = false;
    let remVow = false;
    unique.forEach((ch) => {
      if (!guessedLetters.has(ch)) {
        if (isVowel(ch)) remVow = true;
        else remCons = true;
      }
    });

    const keys: string[] = [];
    boardLayout.grid.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (cell.isLetter) {
          keys.push(`${r}-${c}`);
        }
      });
    });

    return {
      hasRemainingConsonants: remCons,
      hasRemainingVowels: remVow,
      allLetterKeys: keys,
    };
  }, [currentPuzzle.phrase, guessedLetters, boardLayout.grid]);

  // Pick a fresh puzzle from the built-in bank
  const pickNextPuzzle = useCallback(
    (filter: PuzzleCategory | 'ALL', alreadyUsed: string[]): { puzzle: PuzzleItem; nextUsed: string[] } => {
      const pool =
        filter === 'ALL'
          ? PUZZLE_BANK
          : PUZZLE_BANK.filter((p) => p.category === filter);

      let available = pool.filter((p) => !alreadyUsed.includes(p.id));
      let updatedUsed = [...alreadyUsed];

      if (available.length === 0) {
        available = pool;
        updatedUsed = [];
      }

      const chosen = available[Math.floor(Math.random() * available.length)];
      updatedUsed.push(chosen.id);
      return { puzzle: chosen, nextUsed: updatedUsed };
    },
    []
  );

  // Initialize a round with a specific puzzle
  const startRoundWithPuzzle = useCallback(
    (
      puzzle: PuzzleItem,
      nextRoundNum: number,
      startingPlayerIdx: number,
      playerList: Player[]
    ) => {
      clearScheduledTimers();
      setCurrentPuzzle(puzzle);
      setRoundNumber(nextRoundNum);
      setGuessedLetters(new Set());
      setRevealedPositions(new Set());
      setHighlightedPositions(new Set());
      setActiveWedge(null);
      setPhase('CHOOSE_ACTION');
      setSolveOpen(false);
      setPendingFreeSpin(null);
      setRoundWinner(null);
      setConfettiActive(false);
      setIsNewHighScore(false);
      setActivePlayerIndex(startingPlayerIdx);

      setPlayers(playerList.map((p) => ({ ...p, roundBank: 0 })));

      const starterName = playerList[startingPlayerIdx]?.name ?? 'Player 1';
      setBanner({
        headline: `${starterName}'s Turn`,
        detail: 'Spin the wheel or solve the puzzle to begin the round.',
        tone: 'neutral',
      });
    },
    [clearScheduledTimers]
  );

  // Start a new game from StartScreen
  const handleStartGame = useCallback(
    (config: GameStartConfig, customPuzzle?: PuzzleItem) => {
      soundEngine.unlock();
      setStats(recordGrandWheelGameStart());

      const freshPlayers: Player[] = config.playerNames.map((name, idx) => ({
        id: idx,
        name,
        roundBank: 0,
        totalScore: 0,
        freeSpins: 0,
      }));

      setCategoryFilter(config.selectedCategory);
      setSoloLives(SOLO_MAX_LIVES);

      if (customPuzzle) {
        setUsedPuzzleIds([]);
        setScreen('GAME');
        startRoundWithPuzzle(customPuzzle, 1, 0, freshPlayers);
      } else {
        const { puzzle, nextUsed } = pickNextPuzzle(config.selectedCategory, []);
        setUsedPuzzleIds(nextUsed);
        setScreen('GAME');
        startRoundWithPuzzle(puzzle, 1, 0, freshPlayers);
      }
    },
    [pickNextPuzzle, startRoundWithPuzzle]
  );

  // Advance turn (or deduct life in Solo mode)
  const applyTurnPenalty = useCallback(
    (reasonText: string, costLifeInSolo: boolean) => {
      setActiveWedge(null);
      if (isSoloMode) {
        if (costLifeInSolo) {
          setSoloLives((prev) => {
            const remaining = Math.max(0, prev - 1);
            if (remaining === 0) {
              setRevealedPositions(new Set(allLetterKeys));
              setPhase('SOLO_GAME_OVER');
              setBanner({
                headline: 'Out of Lives',
                detail: 'The full puzzle has been revealed.',
                tone: 'danger',
              });
              const finalScore = players[0]?.totalScore ?? 0;
              if (user && finalScore > 0) {
                void saveUnifiedLeaderboardScore({
                  user,
                  gameId: 'grandwheel',
                  puzzleId: 'solo_career_best',
                  puzzleTitle: 'Grand Wheel Solo Run',
                  score: finalScore,
                  metricLabel: `${formatGBP(finalScore)} banked`,
                  subMetricLabel: `Solo Run · ${roundNumber} Round${roundNumber === 1 ? '' : 's'}`,
                });
              }
            } else {
              setPhase('CHOOSE_ACTION');
              setBanner({
                headline: `${reasonText} · ${remaining} ${remaining === 1 ? 'life' : 'lives'} left`,
                detail: 'Spin again, buy a vowel, or solve the puzzle.',
                tone: 'danger',
              });
            }
            return remaining;
          });
        } else {
          setPhase('CHOOSE_ACTION');
          setBanner({
            headline: reasonText,
            detail: 'Round bank reset to £0. Spin again to rebuild!',
            tone: 'danger',
          });
        }
      } else {
        const nextIdx = (activePlayerIndex + 1) % players.length;
        const nextName = players[nextIdx].name;
        setActivePlayerIndex(nextIdx);
        setPhase('CHOOSE_ACTION');
        setBanner({
          headline: `${reasonText} · ${nextName}'s Turn`,
          detail: `${nextName}, spin the wheel or solve the puzzle.`,
          tone: 'neutral',
        });
      }
    },
    [isSoloMode, allLetterKeys, activePlayerIndex, players, user, roundNumber]
  );

  // Trigger round victory celebration
  const triggerRoundWin = useCallback(
    (winningPlayerIdx: number, updatedPlayers: Player[]) => {
      clearScheduledTimers();
      const winner = updatedPlayers[winningPlayerIdx];
      const earned = winner.roundBank;
      const newTotal = winner.totalScore + earned;

      const finalPlayers = updatedPlayers.map((p, idx) =>
        idx === winningPlayerIdx
          ? { ...p, totalScore: newTotal, roundBank: 0 }
          : { ...p, roundBank: 0 }
      );

      setPlayers(finalPlayers);
      setRoundWinner(finalPlayers[winningPlayerIdx]);
      setLastRoundBanked(earned);
      setRevealedPositions(new Set(allLetterKeys));
      setHighlightedPositions(new Set());
      setActiveWedge(null);
      setSolveOpen(false);
      setPhase('ROUND_WON');
      setConfettiActive(true);
      soundEngine.playVictoryFanfare();

      const soloRun = updatedPlayers.length === 1;
      const { stats: updatedStats, isNewBest } = recordGrandWheelRoundWin({
        roundBank: earned,
        newSoloTotal: soloRun ? newTotal : null,
        todayDateKey,
      });
      setStats(updatedStats);
      recordDailyPuzzleSolved('grandwheel', todayDateKey);

      if (soloRun) {
        setSoloLives((prev) => Math.min(SOLO_MAX_LIVES, prev + 1));
        if (isNewBest) {
          setIsNewHighScore(true);
        }
        if (user && newTotal > 0) {
          void saveUnifiedLeaderboardScore({
            user,
            gameId: 'grandwheel',
            puzzleId: 'solo_career_best',
            puzzleTitle: 'Grand Wheel Solo Run',
            score: newTotal,
            metricLabel: `${formatGBP(newTotal)} banked`,
            subMetricLabel: `Round ${roundNumber} · ${currentPuzzle.category}`,
          });
        }
      }

      setBanner({
        headline: `${winner.name} Solved the Puzzle!`,
        detail: `Banked ${formatGBP(earned)} into total score.`,
        tone: 'gold',
      });
    },
    [clearScheduledTimers, allLetterKeys, todayDateKey, user, roundNumber, currentPuzzle.category]
  );

  // Wheel spin lifecycle
  const canSpin =
    screen === 'GAME' && phase === 'CHOOSE_ACTION' && hasRemainingConsonants;

  const canBuyVowel =
    screen === 'GAME' &&
    phase === 'CHOOSE_ACTION' &&
    activePlayer.roundBank >= VOWEL_COST &&
    hasRemainingVowels;

  const canSolve =
    screen === 'GAME' &&
    (phase === 'CHOOSE_ACTION' || phase === 'PICK_VOWEL');

  const handleSpinButton = useCallback(() => {
    if (!canSpin) return;
    wheelRef.current?.spin();
  }, [canSpin]);

  const handleWheelSpinStart = useCallback(() => {
    setPhase('SPINNING');
    setActiveWedge(null);
    setBanner({
      headline: `${activePlayer.name} is Spinning...`,
      detail: 'Good luck!',
      tone: 'gold',
    });
  }, [activePlayer.name]);

  const handleWheelSpinComplete = useCallback(
    (wedge: WheelWedge) => {
      setActiveWedge(wedge);

      if (wedge.type === 'bankrupt') {
        soundEngine.playBankrupt();
        setPlayers((prev) =>
          prev.map((p, idx) =>
            idx === activePlayerIndex ? { ...p, roundBank: 0 } : p
          )
        );

        if (activePlayer.freeSpins > 0 && !isSoloMode) {
          setPendingFreeSpin({
            reason: 'You landed on BANKRUPT (round bank reset to £0).',
            costLifeInSolo: false,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          setBanner({
            headline: 'BANKRUPT!',
            detail: `${activePlayer.name} loses their round bank.`,
            tone: 'danger',
          });
          scheduleTimer(() => {
            applyTurnPenalty('BANKRUPT', false);
          }, 900);
        }
        return;
      }

      if (wedge.type === 'lose_turn') {
        soundEngine.playLoseTurn();
        if (activePlayer.freeSpins > 0) {
          setPendingFreeSpin({
            reason: 'You landed on LOSE A TURN.',
            costLifeInSolo: true,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          setBanner({
            headline: 'LOSE A TURN',
            detail: isSoloMode
              ? 'Tough break — 1 life lost.'
              : `${activePlayer.name}'s turn ends.`,
            tone: 'danger',
          });
          scheduleTimer(() => {
            applyTurnPenalty('Lose a Turn', true);
          }, 850);
        }
        return;
      }

      if (wedge.type === 'free_spin') {
        soundEngine.playFreeSpin();
        setPlayers((prev) =>
          prev.map((p, idx) =>
            idx === activePlayerIndex
              ? { ...p, freeSpins: p.freeSpins + 1 }
              : p
          )
        );
        setPhase('CHOOSE_ACTION');
        setBanner({
          headline: 'FREE SPIN Earned!',
          detail: `${activePlayer.name} collected a Free Spin token. Spin again!`,
          tone: 'teal',
        });
        return;
      }

      if (wedge.isTopValue) {
        soundEngine.playFreeSpin();
      }
      setPhase('PICK_CONSONANT');
      setBanner({
        headline: `${wedge.label} per Consonant`,
        detail: `${activePlayer.name}, pick any available consonant.`,
        tone: 'gold',
      });
    },
    [
      activePlayerIndex,
      activePlayer.freeSpins,
      activePlayer.name,
      isSoloMode,
      scheduleTimer,
      applyTurnPenalty,
    ]
  );

  // Handle letter pick (consonant after spin OR vowel after Buy a Vowel)
  const handleSelectLetter = useCallback(
    (rawLetter: string) => {
      const letter = rawLetter.toUpperCase();
      if (guessedLetters.has(letter)) return;
      if (phase !== 'PICK_CONSONANT' && phase !== 'PICK_VOWEL') return;

      const isBuyingVowel = phase === 'PICK_VOWEL';
      if (isBuyingVowel && !isVowel(letter)) return;
      if (!isBuyingVowel && isVowel(letter)) return;

      soundEngine.unlock();

      const nextGuessed = new Set(guessedLetters);
      nextGuessed.add(letter);
      setGuessedLetters(nextGuessed);

      let workingPlayers = players;
      if (isBuyingVowel) {
        workingPlayers = players.map((p, idx) =>
          idx === activePlayerIndex
            ? { ...p, roundBank: Math.max(0, p.roundBank - VOWEL_COST) }
            : p
        );
        setPlayers(workingPlayers);
      }

      const matchingKeys: string[] = [];
      boardLayout.grid.forEach((row, r) => {
        row.forEach((cell, c) => {
          if (cell.isLetter && cell.char === letter) {
            matchingKeys.push(`${r}-${c}`);
          }
        });
      });

      if (matchingKeys.length === 0) {
        soundEngine.playBuzzer();
        const currentP = workingPlayers[activePlayerIndex];
        if (currentP.freeSpins > 0) {
          setPendingFreeSpin({
            reason: `There is no "${letter}" in the puzzle.`,
            costLifeInSolo: true,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          setPhase('REVEALING');
          setBanner({
            headline: `No "${letter}" on the Board`,
            detail: isSoloMode ? 'Wrong guess — 1 life lost.' : 'Passing turn...',
            tone: 'danger',
          });
          scheduleTimer(() => {
            applyTurnPenalty(`No "${letter}"`, true);
          }, 750);
        }
        return;
      }

      setPhase('REVEALING');
      const count = matchingKeys.length;
      const earned =
        !isBuyingVowel && activeWedge ? activeWedge.value * count : 0;

      setBanner({
        headline:
          count === 1
            ? `1 "${letter}" Found!${earned > 0 ? ` +${formatGBP(earned)}` : ''}`
            : `${count} "${letter}"s Found!${earned > 0 ? ` +${formatGBP(earned)}` : ''}`,
        detail: 'Revealing tiles on the board...',
        tone: isBuyingVowel ? 'teal' : 'gold',
      });

      setHighlightedPositions(new Set(matchingKeys));

      matchingKeys.forEach((key, index) => {
        scheduleTimer(() => {
          soundEngine.playTileChime(index);
          setRevealedPositions((prev) => {
            const next = new Set(prev);
            next.add(key);
            return next;
          });
          setHighlightedPositions((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
        }, 180 + index * 260);
      });

      const finishDelay = 180 + matchingKeys.length * 260 + 260;
      scheduleTimer(() => {
        let updatedPlayers = workingPlayers;
        if (earned > 0) {
          updatedPlayers = workingPlayers.map((p, idx) =>
            idx === activePlayerIndex
              ? { ...p, roundBank: p.roundBank + earned }
              : p
          );
          setPlayers(updatedPlayers);
        }

        const nextRevealed = new Set(revealedPositions);
        matchingKeys.forEach((k) => nextRevealed.add(k));
        const allSolved = allLetterKeys.every((k) => nextRevealed.has(k));

        if (allSolved) {
          triggerRoundWin(activePlayerIndex, updatedPlayers);
        } else {
          const unique = getUniqueLettersInPhrase(currentPuzzle.phrase);
          let consLeft = false;
          unique.forEach((ch) => {
            if (!isVowel(ch) && !nextGuessed.has(ch)) consLeft = true;
          });

          setPhase('CHOOSE_ACTION');
          setBanner({
            headline: `${updatedPlayers[activePlayerIndex].name} Keeps Their Turn`,
            detail: !consLeft
              ? 'All consonants revealed — Buy a Vowel or Solve the puzzle!'
              : 'Spin again, buy a vowel, or solve the puzzle.',
            tone: 'neutral',
          });
        }
      }, finishDelay);
    },
    [
      guessedLetters,
      phase,
      players,
      activePlayerIndex,
      boardLayout.grid,
      activeWedge,
      isSoloMode,
      scheduleTimer,
      applyTurnPenalty,
      revealedPositions,
      allLetterKeys,
      triggerRoundWin,
      currentPuzzle.phrase,
    ]
  );

  // Handle Solve submission
  const handleSubmitSolve = useCallback(
    (guess: string) => {
      soundEngine.unlock();
      const normalizedGuess = normalizeForSolve(guess);
      const normalizedAnswer = normalizeForSolve(currentPuzzle.phrase);

      if (normalizedGuess === normalizedAnswer) {
        triggerRoundWin(activePlayerIndex, players);
      } else {
        soundEngine.playBuzzer();
        setSolveOpen(false);
        if (activePlayer.freeSpins > 0) {
          setPendingFreeSpin({
            reason: `"${guess.toUpperCase()}" was not correct.`,
            costLifeInSolo: true,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          applyTurnPenalty('Incorrect Solve', true);
        }
      }
    },
    [
      currentPuzzle.phrase,
      triggerRoundWin,
      activePlayerIndex,
      players,
      activePlayer.freeSpins,
      applyTurnPenalty,
    ]
  );

  // Free Spin modal handlers
  const handleUseFreeSpin = useCallback(() => {
    soundEngine.playFreeSpin();
    setPlayers((prev) =>
      prev.map((p, idx) =>
        idx === activePlayerIndex
          ? { ...p, freeSpins: Math.max(0, p.freeSpins - 1) }
          : p
      )
    );
    setPendingFreeSpin(null);
    setPhase('CHOOSE_ACTION');
    setBanner({
      headline: `Free Spin Used · ${activePlayer.name} Keeps Turn`,
      detail: 'Spin the wheel, buy a vowel, or solve the puzzle.',
      tone: 'teal',
    });
  }, [activePlayerIndex, activePlayer.name]);

  const handleDeclineFreeSpin = useCallback(() => {
    const info = pendingFreeSpin;
    setPendingFreeSpin(null);
    applyTurnPenalty('Turn Passed', info?.costLifeInSolo ?? true);
  }, [pendingFreeSpin, applyTurnPenalty]);

  // Next round handler
  const handleNextRound = useCallback(() => {
    const { puzzle, nextUsed } = pickNextPuzzle(categoryFilter, usedPuzzleIds);
    setUsedPuzzleIds(nextUsed);
    const nextStarter = isSoloMode ? 0 : roundNumber % players.length;
    startRoundWithPuzzle(puzzle, roundNumber + 1, nextStarter, players);
  }, [
    pickNextPuzzle,
    categoryFilter,
    usedPuzzleIds,
    isSoloMode,
    roundNumber,
    players,
    startRoundWithPuzzle,
  ]);

  // Solo Play Again handler
  const handlePlayAgainSolo = useCallback(() => {
    setStats(recordGrandWheelGameStart());
    const resetPlayers = players.map((p) => ({
      ...p,
      roundBank: 0,
      totalScore: 0,
      freeSpins: 0,
    }));
    setSoloLives(SOLO_MAX_LIVES);
    const { puzzle, nextUsed } = pickNextPuzzle(categoryFilter, usedPuzzleIds);
    setUsedPuzzleIds(nextUsed);
    startRoundWithPuzzle(puzzle, 1, 0, resetPlayers);
  }, [players, pickNextPuzzle, categoryFilter, usedPuzzleIds, startRoundWithPuzzle]);

  // Custom puzzle loader
  const handleLoadCustomPuzzle = useCallback(
    (category: string, phrase: string) => {
      const customItem: PuzzleItem = {
        id: `custom-${Date.now()}`,
        category,
        phrase,
      };
      setCustomModalOpen(false);

      if (screen === 'START' && pendingStartConfig) {
        const cfg = pendingStartConfig;
        setPendingStartConfig(null);
        handleStartGame(cfg, customItem);
      } else {
        const nextRoundNum = phase === 'ROUND_WON' ? roundNumber + 1 : roundNumber;
        startRoundWithPuzzle(customItem, nextRoundNum, activePlayerIndex, players);
      }
    },
    [
      screen,
      pendingStartConfig,
      handleStartGame,
      phase,
      roundNumber,
      startRoundWithPuzzle,
      activePlayerIndex,
      players,
    ]
  );

  // Mute toggle
  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      saveGrandWheelPrefs({ soundEnabled: !next });
      return next;
    });
  }, []);

  // Physical keyboard shortcuts
  useEffect(() => {
    if (
      screen !== 'GAME' ||
      solveOpen ||
      customModalOpen ||
      pendingFreeSpin ||
      authModalOpen ||
      howToPlayOpen
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (e.code === 'Space' && canSpin) {
        e.preventDefault();
        wheelRef.current?.spin();
        return;
      }

      if (e.key === 'Escape' && phase === 'PICK_VOWEL') {
        setPhase('CHOOSE_ACTION');
        setBanner({
          headline: `${activePlayer.name}'s Turn`,
          detail: 'Spin the wheel, buy a vowel, or solve the puzzle.',
          tone: 'neutral',
        });
        return;
      }

      if (
        (phase === 'PICK_CONSONANT' || phase === 'PICK_VOWEL') &&
        /^[a-zA-Z]$/.test(e.key)
      ) {
        const upper = e.key.toUpperCase();
        if (phase === 'PICK_CONSONANT' && !isVowel(upper)) {
          handleSelectLetter(upper);
        } else if (phase === 'PICK_VOWEL' && isVowel(upper)) {
          handleSelectLetter(upper);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    solveOpen,
    customModalOpen,
    pendingFreeSpin,
    authModalOpen,
    howToPlayOpen,
    canSpin,
    phase,
    activePlayer.name,
    handleSelectLetter,
  ]);

  const bannerStyles: Record<BannerTone, { box: string; detail: string }> = darkMode
    ? {
        neutral: {
          box: 'bg-[#1F0634]/95 border-[#5B2C82] text-[#FAF7FF]',
          detail: 'text-[#D6CBE2]',
        },
        gold: {
          box: 'bg-[#340A54]/95 border-[#F6C915]/80 text-[#FFE47A]',
          detail: 'text-[#FAF0C8]',
        },
        teal: {
          box: 'bg-[#0F2F2A]/95 border-[#10B981]/80 text-[#6EE7B7]',
          detail: 'text-[#D1FAE5]',
        },
        danger: {
          box: 'bg-[#3A0C24]/95 border-[#F43F5E]/80 text-[#FDA4AF]',
          detail: 'text-[#FFE4E6]',
        },
      }
    : {
        neutral: {
          box: 'bg-white/95 border-[#D9C6EC] text-[#220636]',
          detail: 'text-[#5E3A73]',
        },
        gold: {
          box: 'bg-[#FFFBEF] border-[#D4A437] text-[#8C5E00]',
          detail: 'text-[#5E3A73]',
        },
        teal: {
          box: 'bg-[#ECFDF5] border-[#10B981] text-[#065F46]',
          detail: 'text-[#047857]',
        },
        danger: {
          box: 'bg-[#FFF1F2] border-[#FB7185] text-[#9F1239]',
          detail: 'text-[#BE123C]',
        },
      };

  const defaultPlayerName = user ? getCleanDisplayName(user) : undefined;

  return (
    <div
      className={`grandwheel-root ${
        screen === 'GAME' && isCompactMobile
          ? 'h-dvh overflow-hidden'
          : 'min-h-dvh lg:h-dvh lg:overflow-hidden'
      } flex flex-col transition-colors ${
        darkMode ? 'gw-stage-dark' : 'gw-stage-light'
      }`}
    >
      {/* Mobile Floating Menu Button (< 768px, Start screen only — docked inline in top bar during gameplay) */}
      {screen !== 'GAME' && (
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open menu"
          className="md:hidden fixed top-2 right-2 z-40 inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#F6C915]/65 bg-[#1B052C]/90 text-[#F6C915] shadow-lg backdrop-blur-md cursor-pointer active:scale-95 transition-transform"
        >
          <Menu className="w-4 h-4" />
        </button>
      )}

      {/* Top Missing Piece Studio Header (Desktop/Tablet only — moved to Mobile Menu Drawer on < 768px) */}
      <header
        data-mobile-header-custom="true"
        className={`hidden md:block w-full shrink-0 border-b backdrop-blur-md transition-colors ${
          darkMode
            ? 'border-[#D4A437]/40 bg-[#1B052C]/95 text-[#FAF7FF]'
            : 'border-[#D4A437]/50 bg-white/95 text-[#220636]'
        }`}
      >
        <div className="mx-auto flex min-h-12 max-w-[1440px] items-center justify-between gap-2 px-2.5 py-1.5 sm:min-h-14 sm:gap-3 sm:px-5 sm:py-2">
          {/* Left: Back to Solo Games + Missing Piece Brand Lockup */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/solo-games"
              aria-label="Back to Solo Games"
              title="Back to Solo Games"
              className={`inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 sm:w-auto sm:px-2.5 ${
                darkMode
                  ? 'border-[#D4A437]/45 bg-[#2B0944] text-[#F6C915] hover:bg-[#380C59]'
                  : 'border-[#D4A437]/60 bg-[#2B0938] text-[#F6C915] hover:bg-[#3D0D52]'
              }`}
            >
              <ArrowLeft className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Solo Games</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                clearScheduledTimers();
                setScreen('START');
              }}
              className="flex items-center gap-2 text-left cursor-pointer shrink-0 sm:gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C915] rounded-lg"
            >
              <img
                src="/brand-logo.png"
                alt="The Missing Piece"
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full border border-[#F6C915] object-contain shadow-xs shrink-0 bg-[#1D0830] sm:h-8 sm:w-8"
              />
              <div>
                <div className="font-gw-display text-base font-bold tracking-[0.06em] uppercase leading-none sm:text-xl">
                  Grand <span className="text-[#D4A437] dark:text-[#F6C915]">Wheel</span>
                </div>
                <p
                  className={`hidden sm:block text-[10px] font-bold tracking-wider uppercase ${
                    darkMode ? 'text-[#D6CBE2]' : 'text-[#5E3A73]'
                  }`}
                >
                  Studio Prize Wheel
                </p>
              </div>
            </button>
          </div>

          {/* Center: Contextual Game Info / Actions (Desktop lg+) */}
          {screen === 'GAME' ? (
            <nav className="hidden lg:flex items-center gap-4 text-xs font-bold">
              <span
                className={`whitespace-nowrap shrink-0 ${
                  darkMode ? 'text-[#FFE47A]' : 'text-[#8C5E00]'
                }`}
              >
                Round {roundNumber} · {currentPuzzle.category}
              </span>
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  darkMode
                    ? 'border-[#5B2C82] bg-[#2B0944]/80 text-[#FAF7FF] hover:border-[#F6C915]'
                    : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Host Puzzle</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearScheduledTimers();
                  setScreen('START');
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  darkMode
                    ? 'border-[#5B2C82] bg-[#2B0944]/80 text-[#D6CBE2] hover:text-white hover:border-[#F6C915]'
                    : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#4A1C63] hover:text-[#220636] hover:border-[#2B0938]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Game</span>
              </button>
            </nav>
          ) : (
            <div
              className={`hidden xl:block text-xs font-semibold whitespace-nowrap ${
                darkMode ? 'text-[#C6B4D9]' : 'text-[#5E3A73]'
              }`}
            >
              {PUZZLE_BANK.length} Puzzles · {PUZZLE_CATEGORIES.length} Categories · 1–3 Players &amp; Custom Host Mode
            </div>
          )}

          {/* Right: Missing Piece Utilities */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <DailyStreakBadge
              streak={dailyStreak.streak}
              solvedToday={dailyStreak.solvedToday}
              variant={darkMode ? 'gold' : 'amber-light'}
            />

            <button
              type="button"
              onClick={() => openAuthModal('leaderboards')}
              title="Leaderboards"
              aria-label="Leaderboards"
              className={`inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer xl:w-auto xl:px-2.5 ${
                darkMode
                  ? 'border-[#D4A437]/45 bg-[#2B0944] text-[#F6C915] hover:bg-[#380C59]'
                  : 'border-[#D4A437]/60 bg-[#2B0938] text-[#F6C915] hover:bg-[#3D0D52]'
              }`}
            >
              <Trophy className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="hidden xl:inline">Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={() => openAuthModal('account')}
              title={user ? `Signed in as ${getCleanDisplayName(user)}` : 'Sign In / Account'}
              aria-label={user ? `Account: ${getCleanDisplayName(user)}` : 'Sign In'}
              className={`inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer md:w-auto md:px-2.5 ${
                user
                  ? darkMode
                    ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60'
                    : 'border-emerald-600/40 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : darkMode
                    ? 'border-[#D4A437]/40 bg-white/10 text-[#FAF7FF] hover:bg-white/15'
                    : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:bg-[#EADBF6]'
              }`}
            >
              {user ? (
                <>
                  <UserProfileIcon
                    user={user}
                    size={16}
                    imgClassName="w-4 h-4 rounded-full object-cover shrink-0 border border-[#F6C915]"
                  />
                  <span className="hidden md:inline max-w-[96px] truncate">
                    {getCleanDisplayName(user)}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4 shrink-0 text-[#D4A437] dark:text-[#F6C915] sm:h-3.5 sm:w-3.5" />
                  <span className="hidden md:inline">Sign In</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Enable sound effects' : 'Mute sound effects'}
              aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
              className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF] hover:border-[#F6C915]'
                  : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
              }`}
            >
              {muted ? <VolumeX className="h-4 w-4 opacity-60" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#F6C915] hover:border-[#F6C915]'
                  : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
              }`}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setHowToPlayOpen(true)}
              title="How to Play"
              aria-label="How to Play"
              className={`hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
                darkMode
                  ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF] hover:border-[#F6C915]'
                  : 'border-[#D9C6EC] bg-[#F5EFFA] text-[#2B0938] hover:border-[#2B0938]'
              }`}
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Sub-bar for Game Controls & Compact Utilities */}
        <div
          className={`border-t px-2.5 py-1.5 sm:px-5 lg:hidden ${
            darkMode ? 'border-[#D4A437]/25 bg-[#140322]' : 'border-[#E5D8F2] bg-[#F8F4FC]'
          }`}
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2">
            {screen === 'GAME' ? (
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-xs font-bold truncate ${
                    darkMode ? 'text-[#FFE47A]' : 'text-[#8C5E00]'
                  }`}
                >
                  Rd {roundNumber} · {currentPuzzle.category}
                </span>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(true)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    darkMode
                      ? 'border-[#5B2C82] bg-[#2B0944] text-[#FAF7FF]'
                      : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3 text-[#10B981]" />
                  <span>Host</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearScheduledTimers();
                    setScreen('START');
                  }}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    darkMode
                      ? 'border-[#5B2C82] bg-[#2B0944] text-[#D6CBE2]'
                      : 'border-[#D9C6EC] bg-white text-[#4A1C63]'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>New</span>
                </button>
              </div>
            ) : (
              <span
                className={`text-[11px] font-semibold truncate ${
                  darkMode ? 'text-[#C6B4D9]' : 'text-[#5E3A73]'
                }`}
              >
                {PUZZLE_BANK.length} Puzzles · 1–3 Players &amp; Host Mode
              </span>
            )}

            {/* Mobile-only compact utility icons */}
            <div className="flex items-center gap-1 shrink-0 sm:hidden">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Enable sound effects' : 'Mute sound effects'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  darkMode
                    ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF]'
                    : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                }`}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 opacity-60" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  darkMode
                    ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#F6C915]'
                    : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                }`}
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setHowToPlayOpen(true)}
                aria-label="How to Play"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  darkMode
                    ? 'border-[#D4A437]/35 bg-[#2B0944]/80 text-[#FAF7FF]'
                    : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {screen === 'START' ? (
        <StartScreen
          soloHighScore={soloHighScore}
          roundsSolved={stats.roundsSolved}
          defaultPlayerName={defaultPlayerName}
          darkMode={darkMode}
          onStartGame={(cfg) => handleStartGame(cfg)}
          onOpenCustomPuzzle={(cfg) => {
            setPendingStartConfig(cfg);
            setCustomModalOpen(true);
          }}
          onOpenLeaderboard={() => openAuthModal('leaderboards')}
        />
      ) : isCompactMobile ? (
        /* MOBILE / PORTRAIT ALL-AT-ONCE ZERO-SCROLL COCKPIT */
        <main className="flex-1 min-h-0 w-full max-w-[640px] mx-auto px-2 pt-[max(0.375rem,env(safe-area-inset-top))] pb-[max(0.375rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-1.5 overflow-hidden">
          {/* Row 1: Ultra-compact Top Status Strip with inline mobile Menu button (never overlaps Row 0 of the board) */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1 flex items-center justify-between gap-2 ${
              darkMode
                ? 'bg-[#1F0634]/95 border-[#D4A437]/50 text-[#FAF7FF]'
                : 'bg-white/95 border-[#D4A437]/65 text-[#220636]'
            }`}
          >
            {isSoloMode ? (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="leading-none">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#C6B4D9]">
                      Round {roundNumber}
                    </div>
                    <div
                      className={`font-gw-display text-base font-bold tabular-nums leading-tight ${
                        darkMode ? 'text-[#F6C915]' : 'text-[#9A6700]'
                      }`}
                    >
                      {formatGBP(activePlayer.roundBank)}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[#D4A437]/30 shrink-0" />
                  <div className="leading-none">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#C6B4D9]">
                      Total
                    </div>
                    <div className="font-gw-display text-sm font-bold tabular-nums leading-tight">
                      {formatGBP(activePlayer.totalScore)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activePlayer.freeSpins > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-emerald-400">
                      <Ticket className="w-3.5 h-3.5" />
                      {activePlayer.freeSpins}
                    </span>
                  )}
                  <div className="flex items-center gap-0.5" aria-label={`${soloLives} of ${SOLO_MAX_LIVES} lives remaining`}>
                    {Array.from({ length: SOLO_MAX_LIVES }, (_, idx) => (
                      <Heart
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < soloLives
                            ? 'text-[#F43F5E] fill-[#F43F5E]'
                            : darkMode
                              ? 'text-[#4B2866]'
                              : 'text-[#DECBE9]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-1.5 flex-1 min-w-0">
                {players.map((p, idx) => {
                  const isAct = idx === activePlayerIndex;
                  return (
                    <div
                      key={p.id}
                      className={`flex-1 min-w-0 rounded-lg px-2 py-0.5 border ${
                        isAct
                          ? 'bg-[#340A54] border-[#F6C915] text-white'
                          : darkMode
                            ? 'bg-[#160426] border-[#4B216E]/60 text-[#C6B4D9]'
                            : 'bg-[#F5EFFA] border-[#D9C6EC] text-[#5E3A73]'
                      }`}
                    >
                      <div className="text-[9px] font-bold truncate">{p.name}</div>
                      <div className="font-gw-display text-xs font-bold tabular-nums text-[#F6C915]">
                        {formatGBP(p.roundBank)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className={`md:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border shrink-0 cursor-pointer active:scale-95 transition-transform ${
                darkMode
                  ? 'border-[#F6C915]/55 bg-[#2B0944] text-[#F6C915]'
                  : 'border-[#D4A437]/70 bg-[#2B0938] text-[#F6C915]'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {/* Row 2: Expanded Phrase Board + High-Contrast Category Banner */}
          <div className="flex-[1.35] min-h-[175px] w-full flex flex-col">
            <PuzzleBoard
              grid={boardLayout.grid}
              category={currentPuzzle.category}
              revealedPositions={revealedPositions}
              highlightedPositions={highlightedPositions}
              puzzleKey={`${roundNumber}-${currentPuzzle.id}`}
              compact
              showCategoryBanner
              darkMode={darkMode}
              expandTiles
              fillHeight
            />
          </div>

          {/* Row 3: Middle Cockpit — Interactive Wheel + Banner & Action Buttons side-by-side */}
          <div className="flex-1 min-h-[126px] grid grid-cols-[minmax(118px,41%)_1fr] gap-2 items-center overflow-hidden">
            <div className="h-full min-h-0 flex items-center justify-center overflow-hidden">
              <SpinningWheel
                ref={wheelRef}
                canSpin={canSpin}
                darkMode={darkMode}
                minSize={108}
                maxSize={164}
                onSpinStart={handleWheelSpinStart}
                onSpinComplete={handleWheelSpinComplete}
              />
            </div>

            <div className="min-w-0 flex flex-col justify-center gap-1.5">
              {/* Compact Live Readout Banner */}
              <div
                aria-live="polite"
                className={`w-full rounded-xl border px-2 py-1 text-center transition-colors duration-200 ${bannerStyles[banner.tone].box}`}
              >
                <div className="font-gw-display text-xs sm:text-sm font-bold tracking-wide uppercase leading-tight truncate">
                  {banner.headline}
                </div>
                <div
                  className={`text-[10px] mt-0.5 leading-snug line-clamp-2 ${bannerStyles[banner.tone].detail}`}
                >
                  {banner.detail}
                </div>
              </div>

              {/* Stacked Action Buttons right beside the wheel */}
              <ActionButtons
                phase={phase}
                canSpin={canSpin}
                canBuyVowel={canBuyVowel}
                canSolve={canSolve}
                hasRemainingConsonants={hasRemainingConsonants}
                hasRemainingVowels={hasRemainingVowels}
                playerRoundBank={activePlayer.roundBank}
                darkMode={darkMode}
                vertical
                onSpin={handleSpinButton}
                onBuyVowel={() => {
                  setPhase('PICK_VOWEL');
                  setBanner({
                    headline: `Buy Vowel · £${VOWEL_COST}`,
                    detail: 'Tap A, E, I, O, or U below.',
                    tone: 'teal',
                  });
                }}
                onCancelVowel={() => {
                  setPhase('CHOOSE_ACTION');
                  setBanner({
                    headline: `${activePlayer.name}'s Turn`,
                    detail: 'Spin the wheel, buy a vowel, or solve.',
                    tone: 'neutral',
                  });
                }}
                onSolve={() => setSolveOpen(true)}
              />
            </div>
          </div>

          {/* Row 4: Compact Full A–Z Keyboard */}
          <div className="shrink-0">
            <LetterKeyboard
              phase={phase}
              guessedLetters={guessedLetters}
              onSelectLetter={handleSelectLetter}
              activeWedgeValue={activeWedge?.type === 'cash' ? activeWedge.value : null}
              darkMode={darkMode}
              compact
            />
          </div>
        </main>
      ) : (
        <main className="flex-1 min-h-0 w-full max-w-[1560px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 lg:py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* LEFT STAGE COLUMN: Interactive 24-Wedge Wheel + Turn Banner + Action Buttons */}
          <section className="lg:col-span-4 flex flex-col items-center justify-between gap-2.5 min-h-0 order-2 lg:order-1">
            <SpinningWheel
              ref={wheelRef}
              canSpin={canSpin}
              darkMode={darkMode}
              minSize={220}
              maxSize={380}
              onSpinStart={handleWheelSpinStart}
              onSpinComplete={handleWheelSpinComplete}
            />

            <div className="w-full max-w-md space-y-2.5 shrink-0">
              {/* Live Stage Readout Banner */}
              <div
                aria-live="polite"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-center transition-colors duration-200 ${bannerStyles[banner.tone].box}`}
              >
                <div className="font-gw-display text-base sm:text-lg font-bold tracking-wide uppercase leading-tight truncate">
                  {banner.headline}
                </div>
                <div
                  className={`text-xs mt-0.5 truncate ${bannerStyles[banner.tone].detail}`}
                >
                  {banner.detail}
                </div>
              </div>

              {/* Action Buttons: Spin / Buy Vowel / Solve */}
              <ActionButtons
                phase={phase}
                canSpin={canSpin}
                canBuyVowel={canBuyVowel}
                canSolve={canSolve}
                hasRemainingConsonants={hasRemainingConsonants}
                hasRemainingVowels={hasRemainingVowels}
                playerRoundBank={activePlayer.roundBank}
                darkMode={darkMode}
                onSpin={handleSpinButton}
                onBuyVowel={() => {
                  setPhase('PICK_VOWEL');
                  setBanner({
                    headline: `Buy a Vowel · £${VOWEL_COST}`,
                    detail: `${activePlayer.name}, select A, E, I, O, or U.`,
                    tone: 'teal',
                  });
                }}
                onCancelVowel={() => {
                  setPhase('CHOOSE_ACTION');
                  setBanner({
                    headline: `${activePlayer.name}'s Turn`,
                    detail: 'Spin the wheel, buy a vowel, or solve the puzzle.',
                    tone: 'neutral',
                  });
                }}
                onSolve={() => setSolveOpen(true)}
              />
            </div>
          </section>

          {/* RIGHT STAGE COLUMN: Expanded Studio Puzzle Board + Scoreboard + A-Z Keyboard */}
          <section className="lg:col-span-8 flex flex-col justify-between gap-2.5 min-h-0 order-1 lg:order-2">
            <div className="flex-1 min-h-[280px] lg:min-h-[340px] flex flex-col">
              <PuzzleBoard
                grid={boardLayout.grid}
                category={currentPuzzle.category}
                revealedPositions={revealedPositions}
                highlightedPositions={highlightedPositions}
                puzzleKey={`${roundNumber}-${currentPuzzle.id}`}
                darkMode={darkMode}
                large
                expandTiles
                fillHeight
              />
            </div>

            <div className="shrink-0">
              <Scoreboard
                players={players}
                activePlayerIndex={activePlayerIndex}
                isSoloMode={isSoloMode}
                soloLives={soloLives}
                soloHighScore={soloHighScore}
                darkMode={darkMode}
              />
            </div>

            <div className="shrink-0">
              <LetterKeyboard
                phase={phase}
                guessedLetters={guessedLetters}
                onSelectLetter={handleSelectLetter}
                activeWedgeValue={activeWedge?.type === 'cash' ? activeWedge.value : null}
                darkMode={darkMode}
              />
            </div>
          </section>
        </main>
      )}

      {/* Confetti Celebration */}
      <ConfettiOverlay active={confettiActive} />

      {/* Solve Modal */}
      <SolveModal
        isOpen={solveOpen}
        category={currentPuzzle.category}
        playerName={activePlayer.name}
        darkMode={darkMode}
        onClose={() => setSolveOpen(false)}
        onSubmitSolve={handleSubmitSolve}
      />

      {/* Host / Custom Puzzle Modal */}
      <CustomPuzzleModal
        isOpen={customModalOpen}
        darkMode={darkMode}
        onClose={() => {
          setCustomModalOpen(false);
          setPendingStartConfig(null);
        }}
        onLoadCustomPuzzle={handleLoadCustomPuzzle}
      />

      {/* Free Spin Decision Modal */}
      <FreeSpinModal
        isOpen={phase === 'FREE_SPIN_PROMPT' && pendingFreeSpin !== null}
        playerName={activePlayer.name}
        reason={pendingFreeSpin?.reason ?? ''}
        remainingTokens={activePlayer.freeSpins}
        darkMode={darkMode}
        onUseFreeSpin={handleUseFreeSpin}
        onDecline={handleDeclineFreeSpin}
      />

      {/* Round Won / Solo Game Over Modal */}
      <RoundEndModal
        mode={
          phase === 'ROUND_WON'
            ? 'ROUND_WON'
            : phase === 'SOLO_GAME_OVER'
            ? 'SOLO_GAME_OVER'
            : null
        }
        winner={roundWinner}
        bankedAmount={lastRoundBanked}
        phrase={currentPuzzle.phrase}
        category={currentPuzzle.category}
        players={players}
        isSoloMode={isSoloMode}
        soloHighScore={soloHighScore}
        isNewHighScore={isNewHighScore}
        darkMode={darkMode}
        onNextRound={handleNextRound}
        onPlayAgain={handlePlayAgainSolo}
        onOpenCustom={() => setCustomModalOpen(true)}
        onOpenLeaderboard={() => openAuthModal('leaderboards')}
      />

      {/* How to Play Modal */}
      <HowToPlayModal
        isOpen={howToPlayOpen}
        darkMode={darkMode}
        onClose={() => setHowToPlayOpen(false)}
      />

      {/* Mobile Slide-Over Header Menu Drawer (< 768px) */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-[70] flex justify-end bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Grand Wheel Menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className={`w-[84vw] max-w-xs h-full border-l shadow-2xl flex flex-col overflow-hidden text-xs ${
              darkMode
                ? 'bg-[#160524] border-[#D4A437]/40 text-[#FAF7FF]'
                : 'bg-[#FAF7FF] border-[#D9C6EC] text-[#220636]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
                darkMode
                  ? 'bg-[#24083B] border-[#D4A437]/30'
                  : 'bg-[#F2E9FB] border-[#DFCEEE]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/brand-logo.png"
                  alt="The Missing Piece"
                  className="w-8 h-8 rounded-full object-contain bg-[#1D0830] border border-[#F6C915] shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-gw-display text-base font-bold tracking-[0.06em] uppercase leading-none">
                    Grand <span className="text-[#D4A437] dark:text-[#F6C915]">Wheel</span>
                  </div>
                  <div className="text-[10px] font-bold opacity-75 truncate mt-0.5">
                    {screen === 'GAME'
                      ? `Round ${roundNumber} · ${currentPuzzle.category}`
                      : `${PUZZLE_BANK.length} Puzzles`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                  darkMode ? 'bg-white/10 text-white' : 'bg-[#2B0938]/10 text-[#220636]'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/solo-games"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4A437]/50 bg-[#2B0938] text-[#F6C915] font-bold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Solo Games
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    clearScheduledTimers();
                    setScreen('START');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold cursor-pointer ${
                    darkMode
                      ? 'border-[#5B2C82] bg-[#2B0944] text-white'
                      : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> New Game
                </button>
              </div>

              {screen === 'GAME' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCustomModalOpen(true);
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                    darkMode
                      ? 'border-[#5B2C82] bg-[#2B0944] text-[#FAF7FF]'
                      : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#10B981]" />
                  Host Custom Puzzle
                </button>
              )}

              <div className="flex items-center justify-between gap-2">
                <DailyStreakBadge
                  streak={dailyStreak.streak}
                  solvedToday={dailyStreak.solvedToday}
                  variant={darkMode ? 'gold' : 'amber-light'}
                />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('leaderboards');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4A437]/50 bg-[#2B0938] text-[#F6C915] font-bold cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" /> Leaderboard
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('account');
                }}
                className={`w-full py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-2 cursor-pointer ${
                  darkMode
                    ? 'border-[#D4A437]/40 bg-[#24083B] text-white'
                    : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                }`}
              >
                {user ? (
                  <>
                    <UserProfileIcon
                      user={user}
                      size={16}
                      imgClassName="w-4 h-4 rounded-full object-cover shrink-0 border border-[#F6C915]"
                    />
                    <span className="truncate">{getCleanDisplayName(user)}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5 text-[#F6C915]" />
                    <span>Sign In / Account</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`py-2.5 px-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    darkMode
                      ? 'border-[#D4A437]/35 bg-[#2B0944] text-white'
                      : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                  }`}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'Muted' : 'Sound'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className={`py-2.5 px-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    darkMode
                      ? 'border-[#D4A437]/35 bg-[#2B0944] text-[#F6C915]'
                      : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                  }`}
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setHowToPlayOpen(true);
                  }}
                  className={`py-2.5 px-2 rounded-xl border font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                    darkMode
                      ? 'border-[#D4A437]/35 bg-[#2B0944] text-white'
                      : 'border-[#D9C6EC] bg-white text-[#2B0938]'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Rules</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Account & Leaderboards Modal */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialGameId="grandwheel"
        initialTab={authModalTab}
      />
    </div>
  );
}
