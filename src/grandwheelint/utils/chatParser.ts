export interface IncomingTikTokChatEvent {
  type: 'chat' | 'like' | 'gift';
  username: string;
  nickname: string;
  avatarUrl?: string;
  comment?: string;
  likeCount?: number;
  giftName?: string;
  diamondCount?: number;
  repeatCount?: number;
}

export function parseIncomingTikFinityMessage(
  rawText: string
): IncomingTikTokChatEvent | null {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return null;

    const eventName = String(parsed.event || parsed.type || '').toLowerCase();
    const data =
      parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;

    const username = String(
      data.uniqueId ||
        data.username ||
        data.user?.uniqueId ||
        data.nickname ||
        ''
    )
      .trim()
      .replace(/^@+/, '');

    const nickname = String(
      data.nickname ||
        data.user?.nickname ||
        username ||
        'Viewer'
    ).trim();

    const avatarUrl =
      typeof data.profilePictureUrl === 'string'
        ? data.profilePictureUrl
        : typeof data.avatarUrl === 'string'
        ? data.avatarUrl
        : typeof data.user?.profilePictureUrl === 'string'
        ? data.user.profilePictureUrl
        : undefined;

    if (!username) return null;

    if (eventName === 'like' || eventName === 'likes') {
      const likeCount = Math.max(
        1,
        Number(data.likeCount || data.count || 1)
      );
      return {
        type: 'like',
        username,
        nickname,
        avatarUrl,
        likeCount,
      };
    }

    if (eventName === 'gift' || eventName === 'gifts') {
      const repeatEnd = data.repeatEnd;
      if (data.giftType === 1 && repeatEnd === false) {
        return null;
      }
      const repeatCount = Math.max(1, Number(data.repeatCount || 1));
      const diamondCount = Math.max(
        1,
        Number(data.diamondCount || data.diamonds || 1)
      );
      const giftName = String(data.giftName || data.gift?.name || 'Gift');
      return {
        type: 'gift',
        username,
        nickname,
        avatarUrl,
        giftName,
        diamondCount,
        repeatCount,
      };
    }

    const comment = String(
      data.comment || data.message || data.text || ''
    ).trim();

    if (
      !comment ||
      (eventName &&
        eventName !== 'chat' &&
        eventName !== 'comment' &&
        eventName !== 'message')
    ) {
      return null;
    }

    return {
      type: 'chat',
      username,
      nickname,
      avatarUrl,
      comment,
    };
  } catch {
    return null;
  }
}

export interface ParsedChatCommand {
  kind: 'letter' | 'phrase';
  letter?: string;
  rawText: string;
}

/**
 * Interprets a TikTok LIVE comment for Grand Wheel Live:
 * - single letter "T", "!t", "!guess T", "guess T", "letter T", "buy A" -> letter guess
 * - anything longer -> potential full-phrase solve attempt
 */
export function parseGrandWheelChatComment(rawComment: string): ParsedChatCommand | null {
  const trimmed = rawComment.trim();
  if (!trimmed) return null;

  // Single ASCII letter (optionally prefixed with ! or surrounded by spaces/punctuation like "T!" or "?T")
  const directLetter = trimmed.match(/^[!?.]*([a-zA-Z])[!?.]*$/);
  if (directLetter) {
    return {
      kind: 'letter',
      letter: directLetter[1].toUpperCase(),
      rawText: trimmed,
    };
  }

  // Explicit command: "!guess T", "guess T", "letter T", "buy E", "!vowel A", "!letter R"
  const cmdLetter = trimmed.match(
    /^[!]?(?:guess|letter|buy|vowel|pick|call)\s+([a-zA-Z])[!?.]*$/i
  );
  if (cmdLetter) {
    return {
      kind: 'letter',
      letter: cmdLetter[1].toUpperCase(),
      rawText: trimmed,
    };
  }

  // Explicit solve command prefix stripped: "!solve ..." or "solve ..."
  const solvePrefix = trimmed.match(/^[!]?solve\s+(.+)$/i);
  if (solvePrefix) {
    return {
      kind: 'phrase',
      rawText: solvePrefix[1].trim(),
    };
  }

  return {
    kind: 'phrase',
    rawText: trimmed,
  };
}

export interface SimViewerProfile {
  username: string;
  nickname: string;
  avatarUrl: string;
}

export const SIM_VIEWER_ROSTER: SimViewerProfile[] = [
  {
    username: 'nora_w',
    nickname: 'Nora W.',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=NoraW&backgroundColor=2b0944',
  },
  {
    username: 'kai_zen',
    nickname: 'Kai Zen',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=KaiZen&backgroundColor=4c1d95',
  },
  {
    username: 'luna_plays',
    nickname: 'Luna Plays',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=LunaPlays&backgroundColor=581c87',
  },
  {
    username: 'theo_volt',
    nickname: 'Theo Volt',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=TheoVolt&backgroundColor=1e3a8a',
  },
  {
    username: 'sienna_sky',
    nickname: 'Sienna Sky',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=SiennaSky&backgroundColor=065f46',
  },
  {
    username: 'milo_sparks',
    nickname: 'Milo Sparks',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=MiloSparks&backgroundColor=78350f',
  },
  {
    username: 'chloe_quiz',
    nickname: 'Chloe Quiz',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=ChloeQuiz&backgroundColor=831843',
  },
  {
    username: 'devon_live',
    nickname: 'Devon LIVE',
    avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=DevonLive&backgroundColor=312e81',
  },
];

export function pickRandomSimViewer(): SimViewerProfile {
  return SIM_VIEWER_ROSTER[Math.floor(Math.random() * SIM_VIEWER_ROSTER.length)];
}
