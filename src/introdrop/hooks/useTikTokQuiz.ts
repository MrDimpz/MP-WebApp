import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createEventDeduplicator,
  liveChatBridge,
  scheduleAutoConnectForStreamer,
} from '@/lib/live-chat-bridge';
import {
  touchActiveInteractiveStreamerSession,
  useInteractiveAuthStore,
} from '@/lib/interactive-key-auth';
import {
  captureLiveTikTokPlayerAvatar,
  creditInteractiveScoreByTikTokHandle,
  getLiveConnectionSessionId,
} from '@/lib/unified-game-auth';
import { recordInteractiveAllTimePoints } from '@/lib/interactive-all-time';
import { recordInteractiveWins } from '@/lib/interactive-win-tally';
import { evaluateTypedGuess, normalizeMusicString } from '../utils/fuzzyMatch';
import type {
  TikTokChatMessage,
  TikTokConnectionStatus,
  TikTokRoomSnapshot,
  TikTokRoundState,
  TikTokRoundWinner,
  TikTokScoringConfig,
  TikTokViewerStanding,
  TikTokVoteOption,
} from '../types/tiktok';

const MAX_CHAT_HISTORY = 50;
const STANDINGS_STORAGE_KEY = 'mp_introdrop_session_standings_v1';
const CONFIG_STORAGE_KEY = 'mp_introdrop_tiktok_config_v1';

const IDLE_VOTE_SNAPSHOT: TikTokRoomSnapshot['vote'] = {
  isOpen: false,
  options: [],
  totalVotes: 0,
  winnerPackId: null,
  winnerPackName: null,
};

export const DEFAULT_TIKTOK_CONFIG: TikTokScoringConfig = {
  basePoints: 100,
  maxSpeedBonus: 100,
  speedWindowSec: 20,
  firstPlaceBonus: 50,
  secondPlaceBonus: 25,
  thirdPlaceBonus: 10,
  maxWinnersPerRound: 0, // 0 = unlimited (score every correct guesser)
  maskWinningChat: true,
};

interface InternalRound extends TikTokRoundState {
  trackTitle: string;
  artistName: string;
  winnerIds: Set<string>;
}

interface InternalVote {
  isOpen: boolean;
  options: TikTokVoteOption[];
  votesByUser: Map<string, number>;
  winnerPackId: string | null;
  winnerPackName: string | null;
}

function recomputeVoteCounts(v: InternalVote): void {
  const counts = new Map<number, number>();
  for (const choice of v.votesByUser.values()) {
    counts.set(choice, (counts.get(choice) ?? 0) + 1);
  }
  v.options = v.options.map((opt) => ({
    ...opt,
    votes: counts.get(opt.index) ?? 0,
  }));
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sortStandings(map: Map<string, TikTokViewerStanding>): TikTokViewerStanding[] {
  return Array.from(map.values()).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    const aFast = a.fastestMs ?? Number.MAX_SAFE_INTEGER;
    const bFast = b.fastestMs ?? Number.MAX_SAFE_INTEGER;
    return aFast - bFast;
  });
}

function loadStoredConfig(): TikTokScoringConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TIKTOK_CONFIG };
    return { ...DEFAULT_TIKTOK_CONFIG, ...(JSON.parse(raw) as Partial<TikTokScoringConfig>) };
  } catch {
    return { ...DEFAULT_TIKTOK_CONFIG };
  }
}

function loadStoredStandings(): Map<string, TikTokViewerStanding> {
  const map = new Map<string, TikTokViewerStanding>();
  try {
    const raw = localStorage.getItem(STANDINGS_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as TikTokViewerStanding[];
    if (Array.isArray(parsed)) {
      for (const s of parsed) {
        if (s && s.uniqueId) map.set(s.uniqueId, s);
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

function persistStandings(map: Map<string, TikTokViewerStanding>): void {
  try {
    localStorage.setItem(STANDINGS_STORAGE_KEY, JSON.stringify(Array.from(map.values())));
  } catch {
    // ignore storage errors
  }
}

export interface UseTikTokQuizOptions {
  isOverlay?: boolean;
  onWinner?: (winner: TikTokRoundWinner) => void;
}

export function useTikTokQuiz({ isOverlay = false, onWinner }: UseTikTokQuizOptions = {}) {
  const { activeStreamer } = useInteractiveAuthStore();
  const onWinnerRef = useRef(onWinner);
  onWinnerRef.current = onWinner;

  const configRef = useRef<TikTokScoringConfig>(loadStoredConfig());
  const standingsRef = useRef<Map<string, TikTokViewerStanding>>(loadStoredStandings());
  const chatFeedRef = useRef<TikTokChatMessage[]>([]);
  const roundRef = useRef<InternalRound>({
    roundId: null,
    trackId: null,
    trackTitle: '',
    artistName: '',
    clipDuration: 5,
    isOpen: false,
    startedAt: null,
    firstCorrectAt: null,
    revealedAt: null,
    winners: [],
    winnerIds: new Set<string>(),
  });

  const voteRef = useRef<InternalVote>({
    isOpen: false,
    options: [],
    votesByUser: new Map<string, number>(),
    winnerPackId: null,
    winnerPackName: null,
  });

  const connStatusRef = useRef<TikTokConnectionStatus>('disconnected');
  const channelUsernameRef = useRef<string>(activeStreamer?.username || '');
  const roomIdRef = useRef<string | null>(null);
  const errorMessageRef = useRef<string | null>(null);

  const snapshotFlushTimerRef = useRef<number | null>(null);
  const persistStandingsTimerRef = useRef<number | null>(null);

  const flushStandingsNow = useCallback(() => {
    if (persistStandingsTimerRef.current !== null) {
      window.clearTimeout(persistStandingsTimerRef.current);
      persistStandingsTimerRef.current = null;
    }
    persistStandings(standingsRef.current);
  }, []);

  const schedulePersistStandings = useCallback(() => {
    if (persistStandingsTimerRef.current !== null) return;
    persistStandingsTimerRef.current = window.setTimeout(() => {
      persistStandingsTimerRef.current = null;
      persistStandings(standingsRef.current);
    }, 1000);
  }, []);

  const buildSnapshot = useCallback((): TikTokRoomSnapshot => {
    const r = roundRef.current;
    const v = voteRef.current;
    const voteSnapshot =
      !v.isOpen && v.options.length === 0 && v.winnerPackId === null && v.winnerPackName === null
        ? IDLE_VOTE_SNAPSHOT
        : {
            isOpen: v.isOpen,
            options: v.options.map((o) => ({ ...o })),
            totalVotes: v.votesByUser.size,
            winnerPackId: v.winnerPackId,
            winnerPackName: v.winnerPackName,
          };
    return {
      connectionStatus: connStatusRef.current,
      channelUsername: channelUsernameRef.current,
      roomId: roomIdRef.current,
      viewerCount: 0,
      errorMessage: errorMessageRef.current,
      config: { ...configRef.current },
      round: {
        roundId: r.roundId,
        trackId: r.trackId,
        clipDuration: r.clipDuration,
        isOpen: r.isOpen,
        startedAt: r.startedAt,
        firstCorrectAt: r.firstCorrectAt,
        revealedAt: r.revealedAt,
        winners: [...r.winners],
      },
      vote: voteSnapshot,
      leaderboard: sortStandings(standingsRef.current),
      chatFeed: [...chatFeedRef.current],
    };
  }, []);

  const [snapshot, setSnapshot] = useState<TikTokRoomSnapshot>(() => buildSnapshot());

  const syncSnapshot = useCallback(() => {
    if (snapshotFlushTimerRef.current !== null) {
      window.clearTimeout(snapshotFlushTimerRef.current);
      snapshotFlushTimerRef.current = null;
    }
    setSnapshot(buildSnapshot());
  }, [buildSnapshot]);

  const scheduleSnapshotSync = useCallback(
    (delayMs = 120) => {
      if (snapshotFlushTimerRef.current !== null) return;
      snapshotFlushTimerRef.current = window.setTimeout(() => {
        snapshotFlushTimerRef.current = null;
        setSnapshot(buildSnapshot());
      }, delayMs);
    },
    [buildSnapshot]
  );

  useEffect(() => {
    return () => {
      if (snapshotFlushTimerRef.current !== null) {
        window.clearTimeout(snapshotFlushTimerRef.current);
        snapshotFlushTimerRef.current = null;
      }
      if (persistStandingsTimerRef.current !== null) {
        window.clearTimeout(persistStandingsTimerRef.current);
        persistStandingsTimerRef.current = null;
        persistStandings(standingsRef.current);
      }
    };
  }, []);

  const handleIncomingChat = useCallback(
    (input: {
      uniqueId: string;
      nickname: string;
      avatarUrl?: string;
      comment: string;
      source: 'tiktok' | 'local';
    }) => {
      const now = Date.now();
      const uniqueId = sanitizeText(input.uniqueId, 48).replace(/^@+/, '').toLowerCase() || 'viewer';
      const nickname = sanitizeText(input.nickname, 48) || uniqueId;
      const comment = sanitizeText(input.comment, 220);
      if (!comment) return;

      const round = roundRef.current;
      const vote = voteRef.current;
      const config = configRef.current;
      let isCorrect = false;
      let isClose = false;
      let winnerPayload: TikTokRoundWinner | null = null;
      let votedOption: TikTokVoteOption | null = null;

      // Next-round playlist voting listener (takes precedence while poll is open)
      if (vote.isOpen && vote.options.length > 0) {
        const numMatch = comment.match(/^\s*[!#]?\s*(?:vote\s*)?([1-9])\b/i);
        if (numMatch) {
          const idx = Number(numMatch[1]);
          const found = vote.options.find((o) => o.index === idx);
          if (found) votedOption = found;
        } else {
          const normComment = normalizeMusicString(comment);
          if (normComment.length >= 3) {
            votedOption =
              vote.options.find((o) => {
                const normName = normalizeMusicString(o.name);
                return (
                  normName === normComment ||
                  (normComment.length >= 5 && normName.includes(normComment)) ||
                  (normName.length >= 5 && normComment.includes(normName))
                );
              }) ?? null;
          }
        }
        if (votedOption) {
          vote.votesByUser.set(uniqueId, votedOption.index);
          recomputeVoteCounts(vote);
        }
      }

      // Unlimited guesses allowed until a viewer gets the track right; ALL correct players score (no top-5 cap)
      if (
        !vote.isOpen &&
        round.isOpen &&
        round.roundId &&
        round.startedAt &&
        !round.winnerIds.has(uniqueId)
      ) {
        const evaluation = evaluateTypedGuess(comment, round.trackTitle, round.artistName);
        if (evaluation.isCorrect) {
          isCorrect = true;
          round.winnerIds.add(uniqueId);

          const elapsedMs = Math.max(100, now - round.startedAt);
          const elapsedSec = elapsedMs / 1000;
          const rank = round.winners.length + 1;
          if (rank === 1 && round.firstCorrectAt === null) {
            round.firstCorrectAt = now;
          }

          const basePoints = config.basePoints;
          const speedRatio = Math.max(0, 1 - elapsedSec / config.speedWindowSec);
          const speedBonus = Math.round(config.maxSpeedBonus * speedRatio);
          const podiumBonus =
            rank === 1
              ? config.firstPlaceBonus
              : rank === 2
                ? config.secondPlaceBonus
                : rank === 3
                  ? config.thirdPlaceBonus
                  : 0;

          const existing = standingsRef.current.get(uniqueId);
          const nextStreak = (existing?.currentStreak ?? 0) + 1;
          const streakBonus = nextStreak >= 2 ? Math.min(60, (nextStreak - 1) * 15) : 0;
          const totalPointsAwarded = basePoints + speedBonus + podiumBonus + streakBonus;

          const updatedStanding: TikTokViewerStanding = {
            uniqueId,
            nickname,
            avatarUrl: input.avatarUrl ?? existing?.avatarUrl,
            totalPoints: (existing?.totalPoints ?? 0) + totalPointsAwarded,
            correctCount: (existing?.correctCount ?? 0) + 1,
            fastestMs:
              existing?.fastestMs != null ? Math.min(existing.fastestMs, elapsedMs) : elapsedMs,
            currentStreak: nextStreak,
            bestStreak: Math.max(existing?.bestStreak ?? 0, nextStreak),
            lastWinAt: now,
          };

          standingsRef.current.set(uniqueId, updatedStanding);
          schedulePersistStandings();

          winnerPayload = {
            uniqueId,
            nickname,
            avatarUrl: updatedStanding.avatarUrl,
            rank,
            elapsedMs,
            basePoints,
            speedBonus,
            podiumBonus,
            streakBonus,
            totalPointsAwarded,
            rawComment: comment,
          };

          round.winners = [...round.winners, winnerPayload];

          // Record points to Missing Piece All-Time Scoreboard & Linked Account.
          // NOTE: Wins are ONLY awarded for winning a full set of 10 songs (via awardSessionSetWin), never per single song.
          if (!isOverlay) {
            if (input.source === 'tiktok') {
              creditInteractiveScoreByTikTokHandle({
                tiktokUsername: uniqueId,
                gameId: 'introdrop',
                pointsEarned: totalPointsAwarded,
                reason: `Guessed "${round.trackTitle}" (#${rank})`,
                avatarUrl: updatedStanding.avatarUrl,
              });
            } else {
              recordInteractiveAllTimePoints(
                'introdrop',
                nickname,
                totalPointsAwarded,
                updatedStanding.avatarUrl
              );
            }
          }
        } else if (evaluation.matchedPart === 'close') {
          isClose = true;
        }
      }

      const maskNow = isCorrect && config.maskWinningChat && round.isOpen;
      const msg: TikTokChatMessage = {
        id: `chat_${now}_${Math.random().toString(36).slice(2, 7)}`,
        uniqueId,
        nickname,
        avatarUrl: input.avatarUrl,
        comment,
        displayComment: maskNow
          ? 'Locked in the right answer!'
          : votedOption
            ? `Voted #${votedOption.index} — ${votedOption.name}`
            : comment,
        timestamp: now,
        source: input.source,
        isCorrect,
        isClose,
        masked: maskNow,
        roundId: round.roundId,
        pointsAwarded: winnerPayload?.totalPointsAwarded,
        elapsedMs: winnerPayload?.elapsedMs,
        rank: winnerPayload?.rank,
      };

      chatFeedRef.current = [...chatFeedRef.current.slice(-(MAX_CHAT_HISTORY - 1)), msg];

      if (winnerPayload || votedOption || input.source === 'local') {
        syncSnapshot();
      } else {
        scheduleSnapshotSync(120);
      }

      if (winnerPayload) {
        onWinnerRef.current?.(winnerPayload);
      }
    },
    [isOverlay, schedulePersistStandings, scheduleSnapshotSync, syncSnapshot]
  );

  // Connect to Missing Piece unified liveChatBridge
  const dedupRef = useRef(createEventDeduplicator());
  useEffect(() => {
    if (isOverlay) return;
    liveChatBridge.setActiveGame('introdrop');

    const currentStatus = liveChatBridge.getStatus();
    if (currentStatus.connected) {
      connStatusRef.current = 'connected';
      if (currentStatus.username) channelUsernameRef.current = currentStatus.username;
      roomIdRef.current = currentStatus.roomId || null;
      errorMessageRef.current = null;
      syncSnapshot();
    }

    const offChat = liveChatBridge.onChat((event) => {
      if (!dedupRef.current.shouldProcess('chat', event)) return;
      const uname = event.uniqueId || event.username || 'viewer';
      const dname = event.nickname || uname;
      const avatar = event.profilePictureUrl || event.avatar || undefined;
      if (avatar) {
        captureLiveTikTokPlayerAvatar(uname, avatar);
      }
      handleIncomingChat({
        uniqueId: uname,
        nickname: dname,
        avatarUrl: avatar,
        comment: event.comment || '',
        source: 'tiktok',
      });
    });

    const offStatus = liveChatBridge.onStatus((status) => {
      if (status.connected) {
        connStatusRef.current = 'connected';
        if (status.username) channelUsernameRef.current = status.username;
        roomIdRef.current = status.roomId || null;
        errorMessageRef.current = null;
        touchActiveInteractiveStreamerSession();
      } else if (status.reconnecting) {
        connStatusRef.current = 'connecting';
        if (status.username) channelUsernameRef.current = status.username;
        errorMessageRef.current = null;
      } else if (status.error) {
        connStatusRef.current = 'error';
        errorMessageRef.current = status.error;
      } else {
        connStatusRef.current = 'disconnected';
        roomIdRef.current = null;
        if (status.notice) {
          errorMessageRef.current = status.notice;
        }
      }
      syncSnapshot();
    });

    const cancelAuto = activeStreamer?.username
      ? scheduleAutoConnectForStreamer('introdrop', activeStreamer.username)
      : () => {};

    return () => {
      offChat();
      offStatus();
      cancelAuto();
    };
  }, [activeStreamer?.username, handleIncomingChat, isOverlay, syncSnapshot]);

  const connectChannel = useCallback(
    (rawUsername: string) => {
      const cleaned = sanitizeText(rawUsername, 40).replace(/^@+/, '');
      if (!cleaned) {
        connStatusRef.current = 'error';
        errorMessageRef.current = 'Enter a TikTok @username first.';
        syncSnapshot();
        return;
      }
      channelUsernameRef.current = cleaned;
      connStatusRef.current = 'connecting';
      errorMessageRef.current = null;
      syncSnapshot();

      const sessionId = getLiveConnectionSessionId('introdrop');
      void liveChatBridge.connectStream(cleaned, 'introdrop', {
        sessionId,
        isTestMode: false,
        forceReconnect: false,
      });
    },
    [syncSnapshot]
  );

  const disconnectChannel = useCallback(() => {
    void liveChatBridge.disconnectStream('introdrop');
    connStatusRef.current = 'disconnected';
    roomIdRef.current = null;
    errorMessageRef.current = null;
    syncSnapshot();
  }, [syncSnapshot]);

  const reconnectChannel = useCallback(() => {
    if (!channelUsernameRef.current) return;
    connStatusRef.current = 'connecting';
    errorMessageRef.current = null;
    syncSnapshot();
    void liveChatBridge.reconnectNow('introdrop');
  }, [syncSnapshot]);

  const startRound = useCallback(
    (payload: {
      trackId: string;
      trackTitle: string;
      artistName: string;
      clipDuration: number;
    }) => {
      const trackId = sanitizeText(payload.trackId, 80);
      const trackTitle = sanitizeText(payload.trackTitle, 160);
      const artistName = sanitizeText(payload.artistName, 120);
      const clipDuration = Math.max(1, Math.min(30, Number(payload.clipDuration) || 5));
      if (!trackId || !trackTitle) return;

      const cur = roundRef.current;
      if (cur.isOpen && cur.trackId === trackId) {
        cur.clipDuration = clipDuration;
        syncSnapshot();
        return;
      }

      roundRef.current = {
        roundId: `rnd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        trackId,
        trackTitle,
        artistName,
        clipDuration,
        isOpen: true,
        startedAt: Date.now(),
        firstCorrectAt: null,
        revealedAt: null,
        winners: [],
        winnerIds: new Set<string>(),
      };
      syncSnapshot();
    },
    [syncSnapshot]
  );

  const revealRound = useCallback(() => {
    const cur = roundRef.current;
    if (!cur.roundId) return;
    const winningRoundId = cur.roundId;
    const roundWinners = cur.winnerIds;

    if (cur.isOpen && roundWinners.size > 0) {
      for (const [uid, standing] of standingsRef.current.entries()) {
        if (!roundWinners.has(uid)) {
          standing.currentStreak = 0;
        }
      }
      flushStandingsNow();
    }

    cur.isOpen = false;
    cur.revealedAt = Date.now();
    chatFeedRef.current = chatFeedRef.current.map((msg) =>
      msg.roundId === winningRoundId && msg.masked
        ? { ...msg, masked: false, displayComment: msg.comment }
        : msg
    );
    syncSnapshot();
  }, [flushStandingsNow, syncSnapshot]);

  const resetRound = useCallback(() => {
    roundRef.current = {
      roundId: null,
      trackId: null,
      trackTitle: '',
      artistName: '',
      clipDuration: 5,
      isOpen: false,
      startedAt: null,
      firstCorrectAt: null,
      revealedAt: null,
      winners: [],
      winnerIds: new Set<string>(),
    };
    syncSnapshot();
  }, [syncSnapshot]);

  const sendLocalChat = useCallback(
    (username: string, comment: string) => {
      const cleanName = sanitizeText(username || 'Viewer', 32) || 'Viewer';
      const cleanComment = sanitizeText(comment, 220);
      if (!cleanComment) return;
      handleIncomingChat({
        uniqueId: cleanName.toLowerCase().replace(/[^a-z0-9._]/g, '') || 'viewer',
        nickname: cleanName,
        comment: cleanComment,
        source: 'local',
      });
    },
    [handleIncomingChat]
  );

  const updateConfig = useCallback(
    (patch: Partial<TikTokScoringConfig>) => {
      const next: TikTokScoringConfig = { ...configRef.current };
      if (typeof patch.basePoints === 'number' && Number.isFinite(patch.basePoints)) {
        next.basePoints = Math.max(10, Math.min(500, Math.round(patch.basePoints)));
      }
      if (typeof patch.maxSpeedBonus === 'number' && Number.isFinite(patch.maxSpeedBonus)) {
        next.maxSpeedBonus = Math.max(0, Math.min(500, Math.round(patch.maxSpeedBonus)));
      }
      if (typeof patch.speedWindowSec === 'number' && Number.isFinite(patch.speedWindowSec)) {
        next.speedWindowSec = Math.max(5, Math.min(60, Math.round(patch.speedWindowSec)));
      }
      if (typeof patch.maxWinnersPerRound === 'number' && Number.isFinite(patch.maxWinnersPerRound)) {
        next.maxWinnersPerRound = Math.max(1, Math.min(25, Math.round(patch.maxWinnersPerRound)));
      }
      if (typeof patch.maskWinningChat === 'boolean') {
        next.maskWinningChat = patch.maskWinningChat;
      }
      configRef.current = next;
      try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // noop
      }
      syncSnapshot();
    },
    [syncSnapshot]
  );

  const resetLeaderboard = useCallback(() => {
    standingsRef.current.clear();
    chatFeedRef.current = [];
    flushStandingsNow();
    syncSnapshot();
  }, [flushStandingsNow, syncSnapshot]);

  // Reset ONLY the 10-song Session Leaderboard (keeps live chat history flowing)
  const resetSessionStandings = useCallback(() => {
    standingsRef.current.clear();
    flushStandingsNow();
    syncSnapshot();
  }, [flushStandingsNow, syncSnapshot]);

  // Award 1 Overall Win to the #1 Session Leader(s) when a 10-song set completes
  const awardSessionSetWin = useCallback((): {
    winners: TikTokViewerStanding[];
    standings: TikTokViewerStanding[];
  } => {
    const standings = sortStandings(standingsRef.current);
    if (standings.length === 0 || standings[0].totalPoints <= 0) {
      return { winners: [], standings };
    }
    const topPoints = standings[0].totalPoints;
    const winners = standings.filter((s) => s.totalPoints === topPoints);
    if (!isOverlay && winners.length > 0) {
      recordInteractiveWins(
        'introdrop',
        winners.map((w) => ({ name: w.nickname, avatarUrl: w.avatarUrl }))
      );
    }
    return { winners, standings };
  }, [isOverlay]);

  const startVote = useCallback(
    (options: Array<{ packId: string; name: string; trackCount: number }>) => {
      const normalized: TikTokVoteOption[] = options.slice(0, 4).map((o, idx) => ({
        index: idx + 1,
        packId: o.packId,
        name: sanitizeText(o.name, 80) || `Option ${idx + 1}`,
        trackCount: Math.max(0, Number(o.trackCount) || 0),
        votes: 0,
      }));
      voteRef.current = {
        isOpen: normalized.length > 0,
        options: normalized,
        votesByUser: new Map<string, number>(),
        winnerPackId: null,
        winnerPackName: null,
      };
      syncSnapshot();
    },
    [syncSnapshot]
  );

  const closeVote = useCallback((): { packId: string; name: string } | null => {
    const v = voteRef.current;
    if (!v.isOpen || v.options.length === 0) return null;
    const maxVotes = Math.max(...v.options.map((o) => o.votes));
    const tied = v.options.filter((o) => o.votes === maxVotes);
    const winner = tied[Math.floor(Math.random() * tied.length)] ?? v.options[0];
    v.isOpen = false;
    v.winnerPackId = winner.packId;
    v.winnerPackName = winner.name;
    syncSnapshot();
    return { packId: winner.packId, name: winner.name };
  }, [syncSnapshot]);

  const cancelVote = useCallback(() => {
    voteRef.current = {
      isOpen: false,
      options: [],
      votesByUser: new Map<string, number>(),
      winnerPackId: null,
      winnerPackName: null,
    };
    syncSnapshot();
  }, [syncSnapshot]);

  return {
    snapshot,
    wsConnected: true,
    connectChannel,
    disconnectChannel,
    reconnectChannel,
    startRound,
    revealRound,
    resetRound,
    sendLocalChat,
    updateConfig,
    resetLeaderboard,
    resetSessionStandings,
    awardSessionSetWin,
    startVote,
    closeVote,
    cancelVote,
  };
}
