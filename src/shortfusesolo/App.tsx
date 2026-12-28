import '../wbr/index.css';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  Bomb,
  CheckCircle2,
  Coins,
  FastForward,
  Flag,
  HelpCircle,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Send,
  Settings2,
  Sun,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { triggerVictoryConfetti } from '@/lib/confetti';
import { useSiteTheme } from '@/lib/site-theme';
import {
  getCleanDisplayName,
  isPlaceholderAvatarUrl,
  useUnifiedAuth,
} from '@/lib/unified-game-auth';
import { useShortFuseCosmetics } from '@/lib/shortfuse-cosmetics';
import { RuleGuideModal } from '../wbr/components/RuleGuideContent';
import { generateProfilePicture } from '../wbr/data/avatarGenerator';
import { isValidEnglishWord } from '../wbr/data/dictionary';
import {
  ALL_PROMPT_RULES,
  DEFAULT_CUSTOM_RULES,
  getWaveDurationSec,
  pickNextPromptRule,
  validatePromptRule,
} from '../wbr/engine/prompts';
import { computeRaceStandings, computeRaceWordDistance } from '../wbr/engine/raceLogic';
import { soundEngine } from '../wbr/engine/soundEngine';
import {
  ArenaFeedbackEvent,
  CustomGameRules,
  GamePhase,
  Player,
  PromptRule,
  WordFlashEvent,
} from '../wbr/types/game';
import { SetupOverlay } from './SetupOverlay';
import { SoloArenaCanvas } from './SoloArenaCanvas';
import { SoloCommandDeck } from './SoloCommandDeck';
import {
  computeSoloBotBattleAction,
  computeSoloBotRaceActions,
  createSoloBotRoster,
  pickSoloBotWordForBattle,
  pickSoloBotWordForRace,
} from './soloBotEngine';
import {
  DIFFICULTY_PRESETS,
  FUSE_PACE_PRESETS,
  loadSoloConfig,
  loadSoloStats,
  saveSoloConfig,
  saveSoloStats,
  SOLO_VICTORY_COINS,
  SOLO_WORD_COINS,
  SoloMatchConfig,
  SoloMatchSummary,
  SoloStats,
} from './types';

const HUMAN_PLAYER_ID = 'solo_human_player';
const WAVE_INTRO_DURATION = 2.0;
const BATTLE_DURATION = 2.2;
const RACE_ELIM_DURATION = 1.6;
const MEMORIAL_DURATION = 2.2;

type InputFeedback = {
  kind: 'success' | 'error' | 'warning';
  message: string;
} | null;

function makeInitials(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9]/g, '');
  if (clean.length >= 2) return clean.slice(0, 2).toUpperCase();
  if (clean.length === 1) return clean.toUpperCase();
  return 'YO';
}

function buildCustomRules(config: SoloMatchConfig): CustomGameRules {
  const pace = FUSE_PACE_PRESETS[config.fusePace];
  return {
    ...DEFAULT_CUSTOM_RULES,
    gameMode: config.gameMode,
    raceElimPercent: 30,
    baseWaveDurationSec: pace.baseWaveDurationSec,
    waveDecaySec: pace.waveDecaySec,
    minWaveDurationSec: pace.minWaveDurationSec,
    maxPlayers: config.botCount + 1,
    allowWave1LateJoin: false,
    bannedLetters: [],
    globalCategory: config.globalCategory,
  };
}

export default function ShortFuseSoloApp() {
  const { user: currentUser } = useUnifiedAuth();
  const { coins, loadout: equippedLoadout, addCoins } = useShortFuseCosmetics(currentUser);
  const { darkMode, toggleDarkMode } = useSiteTheme();

  const loggedInName = useMemo(() => {
    if (!currentUser) return '';
    const clean = getCleanDisplayName(currentUser).trim();
    if (!clean || clean === 'Guest Solver' || clean === 'Player') return '';
    return clean.slice(0, 18);
  }, [currentUser]);
  const defaultPlayerName = loggedInName || 'You';

  // Persistent Solo Settings & Local Stats
  const [config, setConfig] = useState<SoloMatchConfig>(() => loadSoloConfig());
  const [stats, setStats] = useState<SoloStats>(() => loadSoloStats());
  const [showSetup, setShowSetup] = useState<boolean>(true);
  const [showRuleGuide, setShowRuleGuide] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);

  const equippedLoadoutRef = useRef(equippedLoadout);
  equippedLoadoutRef.current = equippedLoadout;
  const addCoinsRef = useRef(addCoins);
  addCoinsRef.current = addCoins;

  // Populate playerName automatically from logged-in account if not customized
  useEffect(() => {
    if (!loggedInName) return;
    setConfig((prev) => {
      if (prev.playerName.trim() !== '' && prev.playerName.trim() !== 'You') return prev;
      return { ...prev, playerName: loggedInName };
    });
  }, [loggedInName]);

  // Keep the live human player synced with store-equipped cosmetics if cloud loadout hydrates mid-session
  useEffect(() => {
    setPlayers((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        if (p.id !== HUMAN_PLAYER_ID) return p;
        if (
          p.loadout.hat === equippedLoadout.hat &&
          p.loadout.trail === equippedLoadout.trail &&
          p.loadout.elimEffect === equippedLoadout.elimEffect &&
          p.loadout.tombstone === equippedLoadout.tombstone
        ) {
          return p;
        }
        changed = true;
        return { ...p, loadout: { ...equippedLoadout } };
      });
      if (changed) {
        playersRef.current = next;
        return next;
      }
      return prev;
    });
  }, [equippedLoadout]);

  // Sync mute state into procedural Web Audio engine on mount
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Core Match State Machine
  const [phase, setPhase] = useState<GamePhase>('LOBBY');
  const [wave, setWave] = useState<number>(1);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [totalPhaseDuration, setTotalPhaseDuration] = useState<number>(1);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentRule, setCurrentRule] = useState<PromptRule | null>(null);
  const [spinDisplayRule, setSpinDisplayRule] = useState<PromptRule | null>(null);
  const [feedbackEvent, setFeedbackEvent] = useState<ArenaFeedbackEvent | null>(null);
  const [wordFlashes, setWordFlashes] = useState<WordFlashEvent[]>([]);
  const [waveEliminatedPlayers, setWaveEliminatedPlayers] = useState<Player[]>([]);
  const [wipeoutMessage, setWipeoutMessage] = useState<string | null>(null);
  const [recentUsedWords, setRecentUsedWords] = useState<string[]>([]);

  // Solo Player Input & Match Summary State
  const [wordInput, setWordInput] = useState<string>('');
  const [inputFeedback, setInputFeedback] = useState<InputFeedback>(null);
  const [matchSummary, setMatchSummary] = useState<SoloMatchSummary | null>(null);
  const [spectatingBots, setSpectatingBots] = useState<boolean>(false);

  // Refs for Zero-Stale-Closure Timers & Bot Engine
  const activeConfigRef = useRef<SoloMatchConfig>(config);
  const customRulesRef = useRef<CustomGameRules>(buildCustomRules(config));
  const phaseRef = useRef<GamePhase>(phase);
  const waveRef = useRef<number>(wave);
  const playersRef = useRef<Player[]>(players);
  const currentRuleRef = useRef<PromptRule | null>(currentRule);
  const isPausedRef = useRef<boolean>(isPaused);
  const showSetupRef = useRef<boolean>(showSetup);
  const matchSummaryRef = useRef<SoloMatchSummary | null>(matchSummary);
  const spectatingBotsRef = useRef<boolean>(spectatingBots);

  const botSkillMapRef = useRef<Map<string, number>>(new Map());
  const botTimersRef = useRef<number[]>([]);
  const wordFlashTimersRef = useRef<Map<string, number>>(new Map());
  const nextFlashSlotRef = useRef<number>(0);
  const recentRuleIdsRef = useRef<string[]>([]);
  const burnedWordsSetRef = useRef<Set<string>>(new Set());
  const burnedWordsListRef = useRef<string[]>([]);
  const pendingElimIdsRef = useRef<string[]>([]);
  const waveComboRef = useRef<number>(0);
  const lastTickSecRef = useRef<number>(99);
  const humanWordsRef = useRef<string[]>([]);
  const matchCoinsEarnedRef = useRef<number>(0);
  const matchRecordedRef = useRef<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const feedbackClearTimerRef = useRef<number | null>(null);

  phaseRef.current = phase;
  waveRef.current = wave;
  playersRef.current = players;
  currentRuleRef.current = currentRule;
  isPausedRef.current = isPaused;
  showSetupRef.current = showSetup;
  matchSummaryRef.current = matchSummary;
  spectatingBotsRef.current = spectatingBots;

  const customRules = useMemo(() => buildCustomRules(config), [config]);

  const clearBotTimers = useCallback(() => {
    for (const tid of botTimersRef.current) {
      window.clearTimeout(tid);
    }
    botTimersRef.current = [];
  }, []);

  const clearAllWordFlashes = useCallback(() => {
    for (const tid of wordFlashTimersRef.current.values()) {
      window.clearTimeout(tid);
    }
    wordFlashTimersRef.current.clear();
    nextFlashSlotRef.current = 0;
    setWordFlashes([]);
  }, []);

  const showTransientFeedback = useCallback((fb: InputFeedback, durationMs = 2200) => {
    if (feedbackClearTimerRef.current !== null) {
      window.clearTimeout(feedbackClearTimerRef.current);
      feedbackClearTimerRef.current = null;
    }
    setInputFeedback(fb);
    if (fb) {
      feedbackClearTimerRef.current = window.setTimeout(() => {
        feedbackClearTimerRef.current = null;
        setInputFeedback(null);
      }, durationMs);
    }
  }, []);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearBotTimers();
      clearAllWordFlashes();
      if (feedbackClearTimerRef.current !== null) {
        window.clearTimeout(feedbackClearTimerRef.current);
      }
    };
  }, [clearBotTimers, clearAllWordFlashes]);

  // Persist config updates (don't lock in the logged-in default name as a permanent override)
  const handleUpdateConfig = useCallback(
    (next: SoloMatchConfig) => {
      setConfig(next);
      saveSoloConfig({
        ...next,
        playerName: next.playerName.trim() === loggedInName ? '' : next.playerName,
      });
    },
    [loggedInName]
  );

  // Record finished match outcome into localStorage stats exactly once per match
  const recordMatchOutcome = useCallback(
    (outcome: 'VICTORY' | 'ELIMINATED', wavesSurvived: number) => {
      if (matchRecordedRef.current) return;
      matchRecordedRef.current = true;
      const submitted = humanWordsRef.current;
      const longestInMatch = submitted.reduce(
        (best, w) => (w.length > best.length ? w : best),
        ''
      );

      setStats((prev) => {
        const nextStreak = outcome === 'VICTORY' ? prev.currentStreak + 1 : 0;
        const nextStats: SoloStats = {
          gamesPlayed: prev.gamesPlayed + 1,
          wins: outcome === 'VICTORY' ? prev.wins + 1 : prev.wins,
          currentStreak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          bestWave: Math.max(prev.bestWave, wavesSurvived),
          wordsSolved: prev.wordsSolved + submitted.length,
          longestWord:
            longestInMatch.length > prev.longestWord.length ? longestInMatch : prev.longestWord,
        };
        saveSoloStats(nextStats);
        return nextStats;
      });
    },
    []
  );

  // Focus text box automatically when an active wave begins and player is alive
  useEffect(() => {
    if (phase === 'ACTIVE_WAVE' && !showSetup && !isPaused && !matchSummary) {
      const me = playersRef.current.find((p) => p.id === HUMAN_PLAYER_ID);
      if (me?.alive && (!me.safe || customRulesRef.current.gameMode === 'RACE')) {
        window.setTimeout(() => {
          inputRef.current?.focus({ preventScroll: true });
        }, 40);
      }
    }
  }, [phase, wave, showSetup, isPaused, matchSummary]);

  // Core Word Submission Pipeline (shared by human player & bots)
  const submitWordForPlayer = useCallback(
    (playerId: string, rawWord: string, isHuman: boolean) => {
      if (phaseRef.current !== 'ACTIVE_WAVE') return;

      const existingPlayer = playersRef.current.find((p) => p.id === playerId);
      if (!existingPlayer || !existingPlayer.alive) return;

      const rules = customRulesRef.current;
      const isRaceMode = rules.gameMode === 'RACE';
      if (!isRaceMode && existingPlayer.safe) return;

      const activeRule = currentRuleRef.current;
      if (!activeRule) return;

      const firstToken = rawWord.trim().split(/\s+/)[0] || '';
      const cleanWord = firstToken.replace(/[^a-zA-Z]/g, '').toUpperCase();

      if (cleanWord.length < 3) {
        if (isHuman) {
          soundEngine.playError();
          showTransientFeedback({ kind: 'error', message: 'Words must be at least 3 letters.' });
        }
        setFeedbackEvent({
          type: 'INVALID',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        return;
      }

      if (burnedWordsSetRef.current.has(cleanWord)) {
        if (isHuman) {
          soundEngine.playError();
          showTransientFeedback({ kind: 'warning', message: `"${cleanWord}" was already used!` });
        }
        setFeedbackEvent({
          type: 'TAKEN',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        return;
      }

      const validDict = isValidEnglishWord(cleanWord, rules.globalCategory);
      if (!validDict) {
        if (isHuman) {
          soundEngine.playError();
          showTransientFeedback({
            kind: 'error',
            message:
              rules.globalCategory === 'ALL'
                ? `"${cleanWord}" isn't in the dictionary.`
                : `"${cleanWord}" isn't in this word category.`,
          });
        }
        setFeedbackEvent({
          type: 'INVALID',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        return;
      }

      const validRule = validatePromptRule(cleanWord, activeRule);
      if (!validRule) {
        if (isHuman) {
          soundEngine.playError();
          showTransientFeedback({
            kind: 'error',
            message: `"${cleanWord}" doesn't match "${activeRule.label}".`,
          });
        }
        setFeedbackEvent({
          type: 'INVALID',
          playerId,
          timestamp: Date.now() + Math.random(),
        });
        return;
      }

      // Valid unique word!
      burnedWordsSetRef.current.add(cleanWord);
      burnedWordsListRef.current = [cleanWord, ...burnedWordsListRef.current];
      setRecentUsedWords(burnedWordsListRef.current.slice(0, 12));

      const gainedMeters = isRaceMode ? computeRaceWordDistance(cleanWord) : 0;

      if (isHuman) {
        humanWordsRef.current = [...humanWordsRef.current, cleanWord];
        addCoinsRef.current(SOLO_WORD_COINS);
        matchCoinsEarnedRef.current += SOLO_WORD_COINS;
        setWordInput('');
        showTransientFeedback(
          {
            kind: 'success',
            message: isRaceMode
              ? `${cleanWord} · +${gainedMeters}m · +${SOLO_WORD_COINS}c`
              : `SAFE with "${cleanWord}"! (+${SOLO_WORD_COINS}c)`,
          },
          2600
        );
      }

      const nextPlayers = playersRef.current.map((p) => {
        if (p.id !== playerId) return p;
        if (isRaceMode) {
          const nextDist = (p.raceDistance ?? 0) + gainedMeters;
          const nextTotal = (p.raceTotalDistance ?? 0) + gainedMeters;
          const nextBest =
            !p.raceBestWord || cleanWord.length >= p.raceBestWord.length
              ? cleanWord
              : p.raceBestWord;
          return {
            ...p,
            safe: true,
            lastWord: cleanWord,
            lastWordTimestamp: Date.now(),
            raceDistance: nextDist,
            raceTotalDistance: nextTotal,
            raceWordsCount: (p.raceWordsCount ?? 0) + 1,
            raceBestWord: nextBest,
          };
        }
        return {
          ...p,
          safe: true,
          lastWord: cleanWord,
          lastWordTimestamp: Date.now(),
        };
      });
      playersRef.current = nextPlayers;
      setPlayers(nextPlayers);

      waveComboRef.current += 1;
      soundEngine.playSafe(waveComboRef.current);

      setFeedbackEvent(
        isRaceMode
          ? {
              type: 'RACE_CLIMB',
              playerId,
              text: cleanWord,
              distanceDelta: gainedMeters,
              timestamp: Date.now() + Math.random(),
            }
          : {
              type: 'SAFE',
              playerId,
              text: cleanWord,
              timestamp: Date.now() + Math.random(),
            }
      );

      // Flash word card in Race mode
      if (isRaceMode) {
        const flashId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const nowMs = Date.now();
        setWordFlashes((prev) => {
          const occupied = new Set(prev.map((f) => f.slot));
          let chosenSlot: number | null = null;
          for (let offset = 0; offset < 10; offset += 1) {
            const candidate = (nextFlashSlotRef.current + offset) % 10;
            if (!occupied.has(candidate)) {
              chosenSlot = candidate;
              break;
            }
          }
          if (chosenSlot === null) {
            const oldest = [...prev].sort((a, b) => a.timestamp - b.timestamp)[0];
            chosenSlot = oldest ? oldest.slot : nextFlashSlotRef.current % 10;
          }
          nextFlashSlotRef.current = (chosenSlot + 1) % 10;

          const replaced = prev.find((f) => f.slot === chosenSlot);
          if (replaced) {
            const oldTid = wordFlashTimersRef.current.get(replaced.id);
            if (oldTid !== undefined) {
              window.clearTimeout(oldTid);
              wordFlashTimersRef.current.delete(replaced.id);
            }
          }

          const nextFlash: WordFlashEvent = {
            id: flashId,
            slot: chosenSlot,
            word: cleanWord,
            username: existingPlayer.username,
            avatarUrl: existingPlayer.avatarUrl,
            color: existingPlayer.color,
            distanceDelta: gainedMeters,
            timestamp: nowMs,
          };
          return [...prev.filter((f) => f.slot !== chosenSlot), nextFlash];
        });

        const tid = window.setTimeout(() => {
          wordFlashTimersRef.current.delete(flashId);
          setWordFlashes((curr) => curr.filter((f) => f.id !== flashId));
        }, 2000);
        wordFlashTimersRef.current.set(flashId, tid);
      }

      // Battle mode early end if every alive contender is already safe
      if (!isRaceMode) {
        const aliveList = nextPlayers.filter((p) => p.alive);
        if (aliveList.length > 1 && aliveList.every((p) => p.safe)) {
          setTimeRemaining((prev) => (prev > 0.4 ? 0.4 : prev));
        }
      }
    },
    [showTransientFeedback]
  );

  // Phase Transition Helpers
  const startWaveIntroPhase = useCallback(
    (nextWave: number) => {
      clearBotTimers();
      clearAllWordFlashes();
      pendingElimIdsRef.current = [];
      setWaveEliminatedPlayers([]);
      setWipeoutMessage(null);
      burnedWordsSetRef.current = new Set();
      burnedWordsListRef.current = [];
      setRecentUsedWords([]);
      waveComboRef.current = 0;
      setWordInput('');
      setInputFeedback(null);

      const resetPlayers = playersRef.current.map((p) =>
        p.alive
          ? {
              ...p,
              safe: false,
              lastWord: undefined,
              lastWordTimestamp: undefined,
              raceDistance: 0,
              raceWordsCount: 0,
              raceBestWord: undefined,
            }
          : p
      );
      playersRef.current = resetPlayers;
      setPlayers(resetPlayers);

      const chosen = pickNextPromptRule(
        nextWave,
        customRulesRef.current,
        currentRuleRef.current?.id,
        recentRuleIdsRef.current
      );
      recentRuleIdsRef.current = [...recentRuleIdsRef.current, chosen.id].slice(-28);
      currentRuleRef.current = chosen;
      setCurrentRule(chosen);
      setWave(nextWave);
      setPhase('WAVE_INTRO');
      setTotalPhaseDuration(WAVE_INTRO_DURATION);
      setTimeRemaining(WAVE_INTRO_DURATION);
      lastTickSecRef.current = 99;
    },
    [clearBotTimers, clearAllWordFlashes]
  );

  const startActiveWavePhase = useCallback(() => {
    const dur = getWaveDurationSec(waveRef.current, customRulesRef.current);
    setSpinDisplayRule(null);
    setPhase('ACTIVE_WAVE');
    setTotalPhaseDuration(dur);
    setTimeRemaining(dur);
    lastTickSecRef.current = 99;
  }, []);

  const startVictoryPhase = useCallback(
    (winner: Player) => {
      clearBotTimers();
      setPhase('VICTORY');
      setTotalPhaseDuration(1);
      setTimeRemaining(0);
      soundEngine.playVictory();
      setFeedbackEvent({
        type: 'VICTORY',
        playerId: winner.id,
        timestamp: Date.now() + Math.random(),
      });

      const isHumanWinner = winner.id === HUMAN_PLAYER_ID;
      if (isHumanWinner) {
        triggerVictoryConfetti();
        const submitted = humanWordsRef.current;
        const longest = submitted.reduce((best, w) => (w.length > best.length ? w : best), '');
        if (!matchRecordedRef.current) {
          addCoinsRef.current(SOLO_VICTORY_COINS);
          matchCoinsEarnedRef.current += SOLO_VICTORY_COINS;
        }
        recordMatchOutcome('VICTORY', waveRef.current);
        setMatchSummary({
          outcome: 'VICTORY',
          placement: 1,
          totalPlayers: playersRef.current.length,
          wavesSurvived: waveRef.current,
          wordsSubmitted: [...submitted],
          longestWord: longest,
          championName: winner.username,
          coinsEarned: matchCoinsEarnedRef.current,
          victoryBonusCoins: SOLO_VICTORY_COINS,
        });
      } else if (!matchSummaryRef.current) {
        const submitted = humanWordsRef.current;
        const longest = submitted.reduce((best, w) => (w.length > best.length ? w : best), '');
        recordMatchOutcome('ELIMINATED', waveRef.current);
        setMatchSummary({
          outcome: 'ELIMINATED',
          placement: 2,
          totalPlayers: playersRef.current.length,
          wavesSurvived: waveRef.current,
          wordsSubmitted: [...submitted],
          longestWord: longest,
          championName: winner.username,
          coinsEarned: matchCoinsEarnedRef.current,
          victoryBonusCoins: 0,
        });
      }
    },
    [clearBotTimers, recordMatchOutcome]
  );

  const runEliminationResolution = useCallback(() => {
    clearBotTimers();
    clearAllWordFlashes();
    const rules = customRulesRef.current;

    if (rules.gameMode === 'RACE') {
      const standings = computeRaceStandings(playersRef.current, rules.raceElimPercent);

      if (standings.isTotalWipeout) {
        pendingElimIdsRef.current = [];
        setWaveEliminatedPlayers([]);
        soundEngine.playRevive();
        setWipeoutMessage('NO MOVEMENT! RESTARTING ROUND!');
        setFeedbackEvent({ type: 'REVIVE', timestamp: Date.now() + Math.random() });
        setPhase('ELIMINATION');
        setTotalPhaseDuration(1.8);
        setTimeRemaining(1.8);
        return;
      }

      if (standings.eliminated.length === 0) {
        pendingElimIdsRef.current = [];
        setWaveEliminatedPlayers([]);
        setPhase('ELIMINATION');
        setTotalPhaseDuration(0.6);
        setTimeRemaining(0.6);
        return;
      }

      const eliminatedIds = standings.eliminated.map((p) => p.id);
      pendingElimIdsRef.current = eliminatedIds;
      setWaveEliminatedPlayers(standings.eliminated);
      soundEngine.playSlotTick();
      setFeedbackEvent({
        type: 'RACE_ELIM',
        playerIds: eliminatedIds,
        timestamp: Date.now() + Math.random(),
      });
      setPhase('ELIMINATION');
      setTotalPhaseDuration(RACE_ELIM_DURATION);
      setTimeRemaining(RACE_ELIM_DURATION);
      return;
    }

    // BATTLE MODE
    const alivePlayers = playersRef.current.filter((p) => p.alive);
    const unsafePlayers = alivePlayers.filter((p) => !p.safe);
    const safePlayers = alivePlayers.filter((p) => p.safe);

    if (alivePlayers.length > 0 && safePlayers.length === 0) {
      pendingElimIdsRef.current = [];
      setWaveEliminatedPlayers([]);
      soundEngine.playRevive();
      setWipeoutMessage('TOTAL WIPEOUT! EVERYONE REVIVED!');
      setFeedbackEvent({ type: 'REVIVE', timestamp: Date.now() + Math.random() });
      setPhase('ELIMINATION');
      setTotalPhaseDuration(1.8);
      setTimeRemaining(1.8);
      return;
    }

    if (unsafePlayers.length === 0) {
      pendingElimIdsRef.current = [];
      setWaveEliminatedPlayers([]);
      setPhase('ELIMINATION');
      setTotalPhaseDuration(0.6);
      setTimeRemaining(0.6);
      return;
    }

    const eliminatedIds = unsafePlayers.map((p) => p.id);
    pendingElimIdsRef.current = eliminatedIds;
    setWaveEliminatedPlayers(unsafePlayers);
    soundEngine.playSlotTick();
    setFeedbackEvent({
      type: 'BATTLE',
      playerIds: eliminatedIds,
      timestamp: Date.now() + Math.random(),
    });
    setPhase('ELIMINATION');
    setTotalPhaseDuration(BATTLE_DURATION);
    setTimeRemaining(BATTLE_DURATION);
  }, [clearBotTimers, clearAllWordFlashes]);

  const advanceFromCurrentPhase = useCallback(() => {
    const current = phaseRef.current;

    if (current === 'WAVE_INTRO') {
      startActiveWavePhase();
      return;
    }

    if (current === 'ACTIVE_WAVE') {
      runEliminationResolution();
      return;
    }

    if (current === 'ELIMINATION') {
      setWipeoutMessage(null);
      const pendingIds = pendingElimIdsRef.current;
      if (pendingIds.length > 0) {
        const elimSet = new Set(pendingIds);
        const elimTime = Date.now();
        const elimWave = waveRef.current;
        const humanEliminatedThisWave = elimSet.has(HUMAN_PLAYER_ID);

        const knockedOutList = playersRef.current
          .filter((p) => elimSet.has(p.id))
          .map((p) => ({
            ...p,
            alive: false,
            safe: false,
            eliminatedAt: elimTime,
            eliminatedWave: elimWave,
          }));

        const nextPlayers = playersRef.current.map((p) =>
          elimSet.has(p.id)
            ? { ...p, alive: false, safe: false, eliminatedAt: elimTime, eliminatedWave: elimWave }
            : p
        );
        pendingElimIdsRef.current = [];
        playersRef.current = nextPlayers;
        setPlayers(nextPlayers);
        setWaveEliminatedPlayers(knockedOutList);

        const remainingSurvivors = nextPlayers.filter((p) => p.alive);

        // If the human player was just eliminated, record & present summary immediately!
        if (humanEliminatedThisWave) {
          const placement = remainingSurvivors.length + 1;
          const submitted = humanWordsRef.current;
          const longest = submitted.reduce((best, w) => (w.length > best.length ? w : best), '');
          recordMatchOutcome('ELIMINATED', elimWave);
          setMatchSummary({
            outcome: 'ELIMINATED',
            placement,
            totalPlayers: nextPlayers.length,
            wavesSurvived: elimWave,
            wordsSubmitted: [...submitted],
            longestWord: longest,
            championName:
              remainingSurvivors.length === 1 ? remainingSurvivors[0].username : undefined,
            coinsEarned: matchCoinsEarnedRef.current,
            victoryBonusCoins: 0,
          });
          if (remainingSurvivors.length === 1) {
            startVictoryPhase(remainingSurvivors[0]);
            return;
          }
          setPhase('MEMORIAL');
          setTotalPhaseDuration(MEMORIAL_DURATION);
          setTimeRemaining(MEMORIAL_DURATION);
          return;
        }

        setPhase('MEMORIAL');
        setTotalPhaseDuration(MEMORIAL_DURATION);
        setTimeRemaining(MEMORIAL_DURATION);
        return;
      }

      const survivors = playersRef.current.filter((p) => p.alive);
      if (survivors.length === 1) {
        startVictoryPhase(survivors[0]);
      } else if (survivors.length > 1) {
        startWaveIntroPhase(waveRef.current + 1);
      }
      return;
    }

    if (current === 'MEMORIAL') {
      setWaveEliminatedPlayers([]);
      const survivors = playersRef.current.filter((p) => p.alive);
      if (survivors.length === 1) {
        startVictoryPhase(survivors[0]);
      } else if (survivors.length > 1) {
        startWaveIntroPhase(waveRef.current + 1);
      }
    }
  }, [
    recordMatchOutcome,
    runEliminationResolution,
    startActiveWavePhase,
    startVictoryPhase,
    startWaveIntroPhase,
  ]);

  // Launch a brand-new Solo Match with the chosen Bot Config
  const startNewMatch = useCallback(
    (overrideConfig?: SoloMatchConfig) => {
      const cfg = overrideConfig ?? config;
      activeConfigRef.current = cfg;
      const rules = buildCustomRules(cfg);
      customRulesRef.current = rules;

      clearBotTimers();
      clearAllWordFlashes();
      soundEngine.unlock();

      const cleanName = cfg.playerName.trim() || defaultPlayerName;
      const ownAvatar =
        currentUser?.photoURL && !isPlaceholderAvatarUrl(currentUser.photoURL)
          ? currentUser.photoURL
          : generateProfilePicture(cleanName);

      const humanPlayer: Player = {
        id: HUMAN_PLAYER_ID,
        username: cleanName,
        avatarUrl: ownAvatar,
        color: '#F6C915',
        accentColor: '#F6C915',
        initials: makeInitials(cleanName),
        alive: true,
        safe: false,
        raceDistance: 0,
        raceTotalDistance: 0,
        raceWordsCount: 0,
        isBot: false,
        loadout: { ...equippedLoadoutRef.current },
      };

      const botEntries = createSoloBotRoster(cfg.botCount, cfg.difficulty, cfg.botCosmetics);
      const skillMap = new Map<string, number>();
      botEntries.forEach((entry) => {
        skillMap.set(entry.player.id, entry.skill);
      });
      botSkillMapRef.current = skillMap;

      const allPlayers = [humanPlayer, ...botEntries.map((b) => b.player)];
      playersRef.current = allPlayers;
      setPlayers(allPlayers);

      humanWordsRef.current = [];
      matchCoinsEarnedRef.current = 0;
      matchRecordedRef.current = false;
      setMatchSummary(null);
      setSpectatingBots(false);
      setIsPaused(false);
      setShowSetup(false);
      setWordInput('');
      setInputFeedback(null);

      soundEngine.playJoin();
      startWaveIntroPhase(1);
    },
    [config, currentUser, defaultPlayerName, clearBotTimers, clearAllWordFlashes, startWaveIntroPhase]
  );

  // Master 100ms Precision Countdown Clock
  const clockPaused =
    isPaused ||
    showSetup ||
    phase === 'LOBBY' ||
    phase === 'VICTORY' ||
    (matchSummary !== null && !spectatingBots);

  useEffect(() => {
    if (clockPaused) return;

    const interval = window.setInterval(() => {
      setTimeRemaining((prev) => {
        const next = Math.max(0, Math.round((prev - 0.1) * 10) / 10);

        if (phaseRef.current === 'ACTIVE_WAVE' && next <= 3.0 && next > 0) {
          const wholeSec = Math.ceil(next);
          if (wholeSec < lastTickSecRef.current) {
            lastTickSecRef.current = wholeSec;
            soundEngine.playTick(wholeSec === 1);
          }
        }

        if (next <= 0) {
          window.setTimeout(() => advanceFromCurrentPhase(), 0);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [clockPaused, advanceFromCurrentPhase]);

  // Slot-Machine Rule Spin during WAVE_INTRO
  useEffect(() => {
    if (phase !== 'WAVE_INTRO' || clockPaused) return;

    let ticks = 0;
    const maxTicks = 14;
    const spinInterval = window.setInterval(() => {
      ticks += 1;
      if (ticks >= maxTicks) {
        setSpinDisplayRule(currentRuleRef.current);
        window.clearInterval(spinInterval);
        return;
      }
      const randomRule = ALL_PROMPT_RULES[Math.floor(Math.random() * ALL_PROMPT_RULES.length)];
      setSpinDisplayRule(randomRule);
      soundEngine.playSlotTick();
    }, 95);

    return () => window.clearInterval(spinInterval);
  }, [phase, wave, clockPaused]);

  // Difficulty-Aware Bot Scheduler during ACTIVE_WAVE
  useEffect(() => {
    clearBotTimers();
    if (phase !== 'ACTIVE_WAVE' || clockPaused) return;

    const activeRule = currentRuleRef.current;
    if (!activeRule) return;

    const cfg = activeConfigRef.current;
    const rules = customRulesRef.current;
    const waveDurSec = getWaveDurationSec(waveRef.current, rules);
    const isRaceMode = rules.gameMode === 'RACE';
    const aliveBots = playersRef.current.filter((p) => p.alive && p.isBot);

    aliveBots.forEach((botPlayer) => {
      const skill = botSkillMapRef.current.get(botPlayer.id) ?? 0.6;

      if (isRaceMode) {
        const actions = computeSoloBotRaceActions(skill, cfg.difficulty, waveDurSec);
        actions.forEach((action) => {
          const tid = window.setTimeout(() => {
            if (
              phaseRef.current !== 'ACTIVE_WAVE' ||
              isPausedRef.current ||
              showSetupRef.current ||
              (matchSummaryRef.current && !spectatingBotsRef.current)
            ) {
              return;
            }
            const liveBot = playersRef.current.find((p) => p.id === botPlayer.id);
            if (!liveBot || !liveBot.alive) return;

            if (action.willSubmitValid) {
              const word = pickSoloBotWordForRace(
                activeRule,
                customRulesRef.current,
                burnedWordsSetRef.current,
                burnedWordsListRef.current,
                skill,
                cfg.difficulty
              );
              if (word) {
                submitWordForPlayer(botPlayer.id, word, false);
              }
            } else {
              const panic =
                burnedWordsListRef.current[0] ||
                ['WAIT', 'NOOO', 'UHHH', 'ZZZZ'][Math.floor(Math.random() * 4)];
              submitWordForPlayer(botPlayer.id, panic, false);
            }
          }, action.delayMs);
          botTimersRef.current.push(tid);
        });
        return;
      }

      // BATTLE MODE
      const plan = computeSoloBotBattleAction(
        skill,
        cfg.difficulty,
        waveRef.current,
        waveDurSec,
        aliveBots.length
      );

      const tid = window.setTimeout(() => {
        if (
          phaseRef.current !== 'ACTIVE_WAVE' ||
          isPausedRef.current ||
          showSetupRef.current ||
          (matchSummaryRef.current && !spectatingBotsRef.current)
        ) {
          return;
        }
        const liveBot = playersRef.current.find((p) => p.id === botPlayer.id);
        if (!liveBot || !liveBot.alive || liveBot.safe) return;

        if (plan.willSubmitValid) {
          const word = pickSoloBotWordForBattle(
            activeRule,
            customRulesRef.current,
            burnedWordsSetRef.current,
            burnedWordsListRef.current,
            cfg.difficulty
          );
          if (word) {
            submitWordForPlayer(botPlayer.id, word, false);
          }

          if (plan.retryDelayMs) {
            const retryTid = window.setTimeout(() => {
              if (
                phaseRef.current !== 'ACTIVE_WAVE' ||
                isPausedRef.current ||
                showSetupRef.current
              ) {
                return;
              }
              const stillUnsafe = playersRef.current.find(
                (p) => p.id === botPlayer.id && p.alive && !p.safe
              );
              if (!stillUnsafe || !currentRuleRef.current) return;
              const retryWord = pickSoloBotWordForBattle(
                currentRuleRef.current,
                customRulesRef.current,
                burnedWordsSetRef.current,
                [],
                cfg.difficulty
              );
              if (retryWord) {
                submitWordForPlayer(botPlayer.id, retryWord, false);
              }
            }, Math.max(650, plan.retryDelayMs - plan.delayMs));
            botTimersRef.current.push(retryTid);
          }
        } else if (Math.random() < 0.35) {
          const panic =
            burnedWordsListRef.current[0] ||
            ['WAIT', 'NOOO', 'HELP', 'UHHH'][Math.floor(Math.random() * 4)];
          submitWordForPlayer(botPlayer.id, panic, false);
        }
      }, plan.delayMs);

      botTimersRef.current.push(tid);
    });

    return () => {
      clearBotTimers();
    };
  }, [phase, wave, clockPaused, clearBotTimers, submitWordForPlayer]);

  // Human Form Submit
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!wordInput.trim()) return;
    soundEngine.unlock();
    submitWordForPlayer(HUMAN_PLAYER_ID, wordInput, true);
  };

  // Fast-forward remaining bots once human is already SAFE in Battle Mode
  const handleSkipRemainingWait = () => {
    if (phase !== 'ACTIVE_WAVE') return;
    const isRace = customRulesRef.current.gameMode === 'RACE';
    if (isRace) return;

    // Resolve any remaining bots that were slated to survive instantly so fast-forwarding feels fair
    const cfg = activeConfigRef.current;
    const activeRule = currentRuleRef.current;
    if (activeRule) {
      const unsafeBots = playersRef.current.filter((p) => p.alive && p.isBot && !p.safe);
      unsafeBots.forEach((bot) => {
        const skill = botSkillMapRef.current.get(bot.id) ?? 0.6;
        const quickCheck = computeSoloBotBattleAction(
          skill,
          cfg.difficulty,
          waveRef.current,
          10,
          unsafeBots.length
        );
        if (quickCheck.willSubmitValid) {
          const word = pickSoloBotWordForBattle(
            activeRule,
            customRulesRef.current,
            burnedWordsSetRef.current,
            [],
            cfg.difficulty
          );
          if (word) {
            submitWordForPlayer(bot.id, word, false);
          }
        }
      });
    }

    clearBotTimers();
    setTimeRemaining(0.2);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.unlock();
  };

  // Derived HUD metrics
  const alivePlayers = useMemo(() => players.filter((p) => p.alive), [players]);
  const humanPlayer = useMemo(
    () => players.find((p) => p.id === HUMAN_PLAYER_ID) ?? null,
    [players]
  );
  const raceStandings = useMemo(
    () =>
      customRules.gameMode === 'RACE'
        ? computeRaceStandings(players, customRules.raceElimPercent)
        : null,
    [customRules.gameMode, customRules.raceElimPercent, players]
  );

  const humanRaceRank = useMemo(() => {
    if (!raceStandings || !humanPlayer?.alive) return null;
    const idx = raceStandings.ranked.findIndex((p) => p.id === HUMAN_PLAYER_ID);
    return idx >= 0 ? idx + 1 : null;
  }, [raceStandings, humanPlayer]);

  const humanRaceSafe = raceStandings ? raceStandings.safeIds.has(HUMAN_PLAYER_ID) : false;
  const safeCount = useMemo(() => {
    if (customRules.gameMode === 'RACE' && raceStandings) {
      return raceStandings.isTotalWipeout ? 0 : raceStandings.survivors.length;
    }
    return alivePlayers.filter((p) => p.safe).length;
  }, [alivePlayers, customRules.gameMode, raceStandings]);

  const champion = phase === 'VICTORY' && alivePlayers.length === 1 ? alivePlayers[0] : null;
  const activeDiffPreset = DIFFICULTY_PRESETS[config.difficulty];
  const canResume = phase !== 'LOBBY' && phase !== 'VICTORY' && !matchSummary;
  const isHumanSafeInBattle =
    customRules.gameMode === 'BATTLE' && Boolean(humanPlayer?.alive && humanPlayer.safe);
  const canTypeNow =
    phase === 'ACTIVE_WAVE' &&
    Boolean(humanPlayer?.alive) &&
    !showSetup &&
    !isPaused &&
    !matchSummary &&
    !isHumanSafeInBattle;

  return (
    <main className="w-full h-dvh max-h-dvh flex flex-col overflow-hidden relative select-none bg-[#071A12] text-white">
      {/* Ambient Festive Evergreen & Gold Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: darkMode
            ? 'radial-gradient(circle at 50% 35%, rgba(246, 201, 21, 0.12) 0%, rgba(11, 41, 28, 0.65) 48%, #05130D 100%)'
            : 'radial-gradient(circle at 50% 35%, rgba(246, 201, 21, 0.16) 0%, rgba(16, 54, 38, 0.85) 52%, #071A12 100%)',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-30 shrink-0 w-full bg-[#092016]/95 backdrop-blur-md border-b border-[#D4A437]/25 px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/solo-games"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#113324] hover:bg-[#184531] border border-[#F6C915]/30 text-[#F6C915] text-xs font-bold transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Solo Games</span>
            <span className="sm:hidden">Back</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#F6C915] to-[#D4A437] flex items-center justify-center shrink-0">
              {config.gameMode === 'RACE' ? (
                <Flag className="w-3.5 h-3.5 text-[#081A12] stroke-[2.5]" />
              ) : (
                <Bomb className="w-3.5 h-3.5 text-[#081A12] stroke-[2.5]" />
              )}
            </div>
            <div className="leading-tight min-w-0">
              <h1 className="text-xs sm:text-sm font-black tracking-tight text-white uppercase truncate">
                SHORT <span className="text-[#F6C915]">FUSE</span>{' '}
                <span className="text-emerald-300 font-extrabold text-[11px]">SOLO</span>
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            title="Fuse Coins (50% solo earn rate)"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#113324] border border-[#F6C915]/35 text-[#F6C915] font-mono text-xs font-extrabold tabular-nums shrink-0"
          >
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span>{coins.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowSetup(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#113324] hover:bg-[#184531] border border-[#F6C915]/35 text-[#F6C915] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline">Bot Setup</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRuleGuide(true)}
            aria-label="Open Rule Guide"
            title="Rule Guide"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#113324] hover:bg-[#184531] border border-[#F6C915]/30 text-[#F6C915] transition-colors cursor-pointer shrink-0"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#113324] hover:bg-[#184531] border border-[#F6C915]/30 text-[#F6C915] transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#FF2A6D]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#113324] hover:bg-[#184531] border border-[#F6C915]/30 text-[#F6C915] transition-colors cursor-pointer shrink-0"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Centered Solo Arena Stage */}
      <div className="relative z-10 flex-1 min-h-0 w-full flex items-center justify-center p-0 sm:p-2.5 overflow-hidden">
        <div className="relative h-full max-h-full w-full sm:max-w-[540px] flex flex-col overflow-hidden wbr-studio-grid-bg sm:rounded-[22px] sm:border sm:border-[#D4A437]/40 sm:shadow-[0_18px_56px_rgba(0,0,0,0.65)]">
          {/* Compact Arena Status Header */}
          <div className="shrink-0 px-3 py-2 border-b border-[#F6C915]/20 bg-[#081C13]/95 flex items-center justify-between gap-2 relative z-20">
            <div className="flex items-center gap-2 min-w-0 text-xs font-extrabold">
              <span className="text-[#F6C915] uppercase tracking-wide whitespace-nowrap">
                {config.gameMode === 'RACE' ? `Round ${wave}` : `Wave ${wave}`}
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="truncate" style={{ color: activeDiffPreset.accentColor }}>
                {activeDiffPreset.label}
              </span>
              <span className="text-white/25 hidden xs:inline" aria-hidden="true">·</span>
              <span className="text-emerald-100/80 hidden xs:inline truncate">
                {config.gameMode === 'RACE' ? 'Climb Race' : 'Fight Arena'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold tabular-nums">
                <Users className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                <span>{alivePlayers.length}</span>
                <span className="text-emerald-200/55">/ {players.length || config.botCount + 1}</span>
                {phase === 'ACTIVE_WAVE' && (
                  <span className="text-emerald-300 text-[11px] ml-0.5">
                    ({safeCount} {config.gameMode === 'RACE' ? 'adv' : 'safe'})
                  </span>
                )}
              </div>

              {phase !== 'LOBBY' && phase !== 'VICTORY' && !matchSummary && (
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-label={isPaused ? 'Resume game' : 'Pause game'}
                  title={isPaused ? 'Resume' : 'Pause'}
                  className="w-7 h-7 rounded-lg bg-[#123626] hover:bg-[#1A4A35] border border-white/15 text-emerald-50 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              )}

              {phase !== 'LOBBY' && (
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  aria-label="Restart match"
                  title="Restart Match"
                  className="w-7 h-7 rounded-lg bg-[#123626] hover:bg-[#1A4A35] border border-white/15 text-emerald-50 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Prompt & Fuse Countdown Deck */}
          <SoloCommandDeck
            phase={phase}
            wave={wave}
            currentRule={currentRule}
            spinDisplayRule={spinDisplayRule}
            timeRemaining={timeRemaining}
            totalPhaseDuration={totalPhaseDuration}
            customRules={customRules}
            isPaused={isPaused}
            wipeoutMessage={wipeoutMessage}
            difficultyLabel={activeDiffPreset.label}
          />

          {/* Single-Player Typing & Status Dock (positioned right below the timer to stay above mobile keyboards) */}
          <div className="shrink-0 px-2.5 sm:px-3 pt-1.5 pb-2 border-y border-[#F6C915]/25 bg-[#081D14]/96 relative z-20">
            {/* Inline Status / Feedback Row */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5 min-h-[16px]">
              <div className="truncate">
                {inputFeedback ? (
                  <span
                    className={
                      inputFeedback.kind === 'success'
                        ? 'text-emerald-300'
                        : inputFeedback.kind === 'warning'
                          ? 'text-[#F6C915]'
                          : 'text-[#FF6B9D]'
                    }
                  >
                    {inputFeedback.message}
                  </span>
                ) : spectatingBots ? (
                  <span className="text-amber-200">Spectating remaining bots</span>
                ) : config.gameMode === 'RACE' && humanPlayer?.alive && phase === 'ACTIVE_WAVE' ? (
                  <span className={humanRaceSafe ? 'text-emerald-300' : 'text-[#FF6B9D]'}>
                    {humanRaceRank
                      ? `Rank #${humanRaceRank} of ${alivePlayers.length} · ${humanPlayer.raceDistance ?? 0}m (${
                          humanRaceSafe ? 'Above Cutoff' : 'In Danger!'
                        })`
                      : 'Type long words to climb!'}
                  </span>
                ) : isHumanSafeInBattle ? (
                  <span className="text-emerald-300">
                    Safe for Wave {wave} with {humanPlayer?.lastWord}
                  </span>
                ) : phase === 'ACTIVE_WAVE' ? (
                  <span className="text-emerald-100/75">
                    Type a valid word matching the prompt above
                  </span>
                ) : phase === 'WAVE_INTRO' ? (
                  <span className="text-[#F6C915]">Get ready for the next rule...</span>
                ) : (
                  <span className="text-emerald-100/65">
                    {config.botCount} {config.botCount === 1 ? 'bot' : 'bots'} · {activeDiffPreset.label}
                  </span>
                )}
              </div>

              {wordInput.trim().length > 0 && canTypeNow && (
                <span className="font-mono text-[10.5px] text-emerald-200/75 shrink-0 tabular-nums">
                  {wordInput.replace(/[^a-zA-Z]/g, '').length} letters
                </span>
              )}
            </div>

            {/* Action Area: Safe Fast-Forward | Spectating Bar | Active Word Input */}
            {spectatingBots ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#081A12] font-black text-xs py-2.5 px-3 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSetup(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#133827] hover:bg-[#1B4A35] border border-[#F6C915]/40 text-emerald-50 font-bold text-xs py-2.5 px-3.5 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Bot Options</span>
                </button>
              </div>
            ) : isHumanSafeInBattle && phase === 'ACTIVE_WAVE' ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-950/85 border border-emerald-400/55 px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-black text-emerald-200 uppercase">You&apos;re Safe!</div>
                    <div className="text-[11px] font-mono font-bold text-white truncate">
                      {humanPlayer?.lastWord}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSkipRemainingWait}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#081A12] font-extrabold text-xs px-3 py-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>End Wave</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={wordInput}
                  onChange={(e) => setWordInput(e.target.value)}
                  disabled={!canTypeNow}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  enterKeyHint="send"
                  placeholder={
                    phase === 'ACTIVE_WAVE'
                      ? config.gameMode === 'RACE'
                        ? 'Type a long word & press Enter...'
                        : 'Type your word & press Enter...'
                      : 'Waiting for wave...'
                  }
                  className="flex-1 min-w-0 rounded-xl bg-[#0E2B1E] border-2 border-[#D4A437]/45 focus:border-[#F6C915] focus:outline-none px-3.5 py-2 text-base font-extrabold tracking-wide uppercase text-white placeholder:text-emerald-200/45 placeholder:normal-case placeholder:font-semibold disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!canTypeNow || wordInput.trim().length < 3}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] disabled:opacity-45 disabled:hover:bg-[#F6C915] text-[#081A12] font-black text-sm px-4 py-2.5 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden xs:inline">Send</span>
                </button>
              </form>
            )}

            {/* Recently Burned Words Strip */}
            {phase === 'ACTIVE_WAVE' && recentUsedWords.length > 0 && (
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-100/70 mt-1.5 overflow-hidden whitespace-nowrap">
                <span className="uppercase font-extrabold text-[#F6C915]/90 shrink-0">Taken:</span>
                <div className="truncate">
                  {recentUsedWords.slice(0, 8).join(' · ')}
                </div>
              </div>
            )}
          </div>

          {/* 2D Physics Arena Canvas */}
          <SoloArenaCanvas
            players={players}
            humanPlayerId={HUMAN_PLAYER_ID}
            wave={wave}
            phase={phase}
            gameMode={config.gameMode}
            raceElimPercent={customRules.raceElimPercent}
            timeRemaining={timeRemaining}
            feedbackEvent={feedbackEvent}
            wordFlashes={wordFlashes}
            waveEliminatedPlayers={waveEliminatedPlayers}
            champion={champion}
            wipeoutMessage={wipeoutMessage}
            matchSummary={matchSummary}
            spectatingBots={spectatingBots}
            onPlayAgain={() => startNewMatch()}
            onOpenSetup={() => setShowSetup(true)}
            onSpectateBots={() => setSpectatingBots(true)}
          />

          {/* Setup / Bot Options Overlay */}
          {showSetup && (
            <SetupOverlay
              config={config}
              defaultPlayerName={defaultPlayerName}
              stats={stats}
              canResume={canResume}
              onChangeConfig={handleUpdateConfig}
              onStartMatch={() => startNewMatch()}
              onResume={() => setShowSetup(false)}
            />
          )}

          {/* Special Rule Guide Modal */}
          <RuleGuideModal open={showRuleGuide} onClose={() => setShowRuleGuide(false)} />
        </div>
      </div>
    </main>
  );
}
