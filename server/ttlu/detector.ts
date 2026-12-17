import { normalizeTikTokUsername } from './config.ts';

const LEVEL_UP_DISPLAY_PATTERNS = [
  /pm_mt_guidance_viewer_level/i,
  /pm_mt_fans?_?club.*(level|upgrade|up|promote)/i,
  /fans?_?club.*(level|upgrade|up|milestone|rank)/i,
  /team[_\s-]?level[_\s-]?up/i,
  /team[_\s-]?member.*(level|upgrade|up)/i,
  /super_?fan.*(level|upgrade|up)/i,
  /viewer_?level_?up/i,
  /fan_?level_?up/i,
  /live_?fans?_?club_?upgrade/i,
  /barrage_?fans?_?club/i,
];

const LEVEL_UP_TEXT_PATTERNS = [
  /(?:team|fan\s*club|fans\s*club|member(?:ship)?)\s*(?:level|lv\.?|lvl)\s*(?:up\s*to|reached|upgraded\s*to)?\s*(\d+)/i,
  /(?:upgraded|leveled\s*up|levelled\s*up|reached|achieved)\s*(?:their\s*)?(?:team|fan\s*club)?\s*(?:to\s*)?(?:level|lv\.?|lvl)\s*(\d+)/i,
  /(?:level|lv\.?|lvl)\s*(\d+)\s*(?:team|fan\s*club|member)/i,
];

const TEAM_LEVEL_ACTION_CODES = new Set([5, 6, 7, 8, 9, 10, 50, 51]);

export interface DetectedLevelUpEvent {
  userId: string;
  username: string;
  nickname: string;
  avatarUrl: string;
  level: number;
  oldLevel: number;
  streamer: string;
  sourceEvent: string;
  sourceLayer: string;
  displayType: string;
  detectedAt: string;
}

export interface TrackedUserEntry {
  userId: string;
  streamer: string;
  level: number;
  username: string;
  nickname: string;
  avatarUrl?: string;
  updatedAt: number;
}

export interface ActiveDedupEntry {
  key: string;
  streamer: string;
  username: string;
  level: number;
  remainingSeconds: number;
  expiresAt: number;
}

export interface ProcessEventResult {
  detected: boolean;
  deduplicated: boolean;
  suppressedByMinLevel: boolean;
  eventType: string;
  reason: string;
  sourceLayer: string | null;
  event: DetectedLevelUpEvent | null;
  debugInfo: Record<string, unknown>;
}

function toPositiveInt(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.floor(num);
}

function normalizeAvatarCandidate(val: unknown): string {
  if (!val || typeof val !== 'string') return '';
  const s = val.trim();
  if (!s || s === 'undefined' || s === 'null') return '';
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  return '';
}

function pickBestDiscordAvatarUrl(candidates: unknown[]): string {
  const valid: string[] = [];
  for (const raw of candidates) {
    if (Array.isArray(raw)) {
      for (const item of raw) {
        const cleaned = normalizeAvatarCandidate(item);
        if (cleaned) valid.push(cleaned);
      }
    } else {
      const cleaned = normalizeAvatarCandidate(raw);
      if (cleaned) valid.push(cleaned);
    }
  }
  if (valid.length === 0) return '';
  // Prefer JPEG/PNG/WebP over HEIC/HEIF because Discord embeds cannot render HEIC thumbnails
  const nonHeic = valid.find((url) => !/\.heic(\b|\?|$)|\.heif(\b|\?|$)|tplv-.*heic/i.test(url));
  return nonHeic || valid[0];
}

export function extractViewerInfo(payload: Record<string, any> | null | undefined) {
  if (!payload || typeof payload !== 'object') return null;

  const u =
    (payload.user && typeof payload.user === 'object' ? payload.user : null) ||
    (payload.userDetails && typeof payload.userDetails === 'object' ? payload.userDetails : null) ||
    payload;
  const userId = String(
    u.userId ?? u.id ?? payload.userId ?? u.secUid ?? u.uniqueId ?? payload.uniqueId ?? ''
  ).trim();
  const uniqueId = normalizeTikTokUsername(
    u.uniqueId ?? u.displayId ?? payload.uniqueId ?? payload.username ?? ''
  );
  const nickname = String(u.nickname ?? payload.nickname ?? '').trim();

  const pieceAvatarCandidates: unknown[] = [];
  const pieces =
    payload.common?.displayText?.pieces ??
    payload.content?.pieces ??
    payload.displayText?.pieces ??
    [];
  if (Array.isArray(pieces)) {
    for (const piece of pieces) {
      const pu = piece?.userValue?.user;
      if (pu && typeof pu === 'object') {
        pieceAvatarCandidates.push(
          pu.profilePictureUrl,
          pu.profilePicture?.urls,
          pu.profilePicture?.url,
          pu.profilePicture?.urlList,
          pu.avatarThumb?.urls,
          pu.avatarThumb?.urlList
        );
      }
    }
  }

  const avatarUrl = pickBestDiscordAvatarUrl([
    payload.profilePictureUrl,
    payload.avatarUrl,
    payload.avatar,
    u.profilePictureUrl,
    u.avatarUrl,
    u.avatar,
    u.profilePicture?.urls,
    u.profilePicture?.url,
    u.profilePicture?.urlList,
    u.profilePicture?.mUrls,
    u.profile_picture?.urls,
    u.profile_picture?.url_list,
    u.avatarThumb?.urls,
    u.avatarThumb?.url,
    u.avatarThumb?.urlList,
    u.avatarThumb?.mUrls,
    u.avatarMedium?.urls,
    u.avatarMedium?.urlList,
    u.avatarLarge?.urls,
    u.avatarLarge?.urlList,
    u.profilePictureUrlList,
    payload.userDetails?.profilePictureUrls,
    ...pieceAvatarCandidates,
  ]);

  if (!userId && !uniqueId && !nickname) {
    return null;
  }

  return {
    userId: userId || uniqueId || nickname,
    username: uniqueId || nickname.toLowerCase().replace(/\s+/g, '_') || 'viewer',
    nickname: nickname || uniqueId || 'TikTok Viewer',
    avatarUrl,
  };
}

export function extractFansClubLevel(payload: Record<string, any> | null | undefined): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const u = payload.user && typeof payload.user === 'object' ? payload.user : payload;

  const directCandidates = [
    payload.fansClub?.data?.level,
    payload.fansClub?.level,
    u.fansClub?.data?.level,
    u.fansClub?.level,
    payload.teamMemberLevel,
    u.teamMemberLevel,
    payload.fanClubLevel,
    u.fanClubLevel,
    payload.newLevel,
    payload.level,
  ];
  for (const candidate of directCandidates) {
    const parsed = toPositiveInt(candidate);
    if (parsed !== null) return parsed;
  }

  const badges = Array.isArray(u.badges)
    ? u.badges
    : Array.isArray(payload.userBadges)
      ? payload.userBadges
      : Array.isArray(payload.badges)
        ? payload.badges
        : [];

  for (const badge of badges) {
    if (!badge || typeof badge !== 'object') continue;
    const badgeKey = String(
      badge.badgeSceneType ?? badge.sceneType ?? badge.type ?? badge.name ?? badge.displayType ?? ''
    ).toLowerCase();
    const isFansBadge =
      badge.badgeSceneType === 8 ||
      badge.badgeSceneType === 10 ||
      badge.sceneType === 8 ||
      badge.sceneType === 10 ||
      /fan|team|club/.test(badgeKey);
    if (isFansBadge) {
      const level =
        toPositiveInt(badge.level) ??
        toPositiveInt(badge.combine?.str) ??
        toPositiveInt(badge.text?.defaultPattern) ??
        toPositiveInt(badge.data?.level);
      if (level !== null) return level;
    }
  }

  return null;
}

export function extractDisplayMetadata(payload: Record<string, any> | null | undefined) {
  if (!payload || typeof payload !== 'object') {
    return { displayType: '', label: '', text: '', action: null as number | null, pieceLevels: [] as number[] };
  }

  const displayType = String(
    payload.displayType ??
      payload.common?.displayText?.key ??
      payload.content?.key ??
      payload.subContent?.key ??
      ''
  ).trim();
  const label = String(
    payload.label ??
      payload.common?.displayText?.defaultPattern ??
      payload.content?.defaultPattern ??
      payload.actionDescription ??
      ''
  ).trim();

  const pieces =
    payload.common?.displayText?.pieces ??
    payload.content?.pieces ??
    payload.displayText?.pieces ??
    [];
  const pieceTexts: string[] = [];
  const pieceLevels: number[] = [];

  if (Array.isArray(pieces)) {
    for (const piece of pieces) {
      if (!piece || typeof piece !== 'object') continue;
      if (piece.stringValue !== undefined && piece.stringValue !== '') {
        pieceTexts.push(String(piece.stringValue));
        const maybeNum = toPositiveInt(piece.stringValue);
        if (maybeNum !== null && maybeNum <= 100) pieceLevels.push(maybeNum);
      }
      if (piece.userValue?.user?.fansClub?.data?.level) {
        const lvl = toPositiveInt(piece.userValue.user.fansClub.data.level);
        if (lvl !== null) pieceLevels.push(lvl);
      }
    }
  }

  const combinedText = [displayType, label, ...pieceTexts].filter(Boolean).join(' | ');
  const action =
    payload.action !== undefined && payload.action !== null
      ? Number(payload.action)
      : payload.msgType !== undefined && payload.msgType !== null
        ? Number(payload.msgType)
        : null;

  return {
    displayType,
    label,
    text: combinedText,
    action: action !== null && Number.isFinite(action) ? action : null,
    pieceLevels,
  };
}

export class TeamLevelUpDetector {
  dedupTtlMs: number;
  minNotifyLevel: number;
  streamer: string;
  debugEvents: boolean;
  userLevelMap: Map<string, TrackedUserEntry>;
  viewerAvatarMap: Map<string, string>;
  dedupCache: Map<
    string,
    { expiresAt: number; createdAt: number; streamer: string; username: string; level: number }
  >;
  stats: {
    eventsScanned: number;
    levelUpsDetected: number;
    duplicatesBlocked: number;
    suppressedByMinLevel: number;
  };

  constructor({
    dedupTtlSeconds = 30,
    minNotifyLevel = 1,
    streamer = 'creator',
    debugEvents = false,
  }: {
    dedupTtlSeconds?: number;
    minNotifyLevel?: number;
    streamer?: string;
    debugEvents?: boolean;
  } = {}) {
    this.dedupTtlMs = Math.max(5, Number(dedupTtlSeconds) || 30) * 1000;
    this.minNotifyLevel = Math.max(1, Number(minNotifyLevel) || 1);
    this.streamer = normalizeTikTokUsername(streamer) || 'creator';
    this.debugEvents = Boolean(debugEvents);
    this.userLevelMap = new Map();
    this.viewerAvatarMap = new Map();
    this.dedupCache = new Map();
    this.stats = {
      eventsScanned: 0,
      levelUpsDetected: 0,
      duplicatesBlocked: 0,
      suppressedByMinLevel: 0,
    };
  }

  updateOptions({
    dedupTtlSeconds,
    minNotifyLevel,
    streamer,
    debugEvents,
  }: {
    dedupTtlSeconds?: number;
    minNotifyLevel?: number;
    streamer?: string;
    debugEvents?: boolean;
  }) {
    if (dedupTtlSeconds !== undefined) {
      this.dedupTtlMs = Math.max(5, Number(dedupTtlSeconds) || 30) * 1000;
    }
    if (minNotifyLevel !== undefined) {
      this.minNotifyLevel = Math.max(1, Number(minNotifyLevel) || 1);
    }
    if (streamer !== undefined) {
      this.streamer = normalizeTikTokUsername(streamer) || this.streamer;
    }
    if (debugEvents !== undefined) {
      this.debugEvents = Boolean(debugEvents);
    }
  }

  clearState() {
    this.userLevelMap.clear();
    this.viewerAvatarMap.clear();
    this.dedupCache.clear();
    this.stats = {
      eventsScanned: 0,
      levelUpsDetected: 0,
      duplicatesBlocked: 0,
      suppressedByMinLevel: 0,
    };
  }

  pruneExpiredDedup(now = Date.now()) {
    for (const [key, entry] of this.dedupCache.entries()) {
      if (entry.expiresAt <= now) {
        this.dedupCache.delete(key);
      }
    }
  }

  isDuplicate(streamer: string, userId: string, newLevel: number, now = Date.now()): boolean {
    this.pruneExpiredDedup(now);
    const key = `${streamer}:${userId}:${newLevel}`;
    const existing = this.dedupCache.get(key);
    return Boolean(existing && existing.expiresAt > now);
  }

  markNotified(
    streamer: string,
    userId: string,
    username: string,
    newLevel: number,
    now = Date.now()
  ) {
    this.pruneExpiredDedup(now);
    const key = `${streamer}:${userId}:${newLevel}`;
    this.dedupCache.set(key, {
      expiresAt: now + this.dedupTtlMs,
      createdAt: now,
      streamer,
      username,
      level: newLevel,
    });
  }

  getTrackedUsersSnapshot(): TrackedUserEntry[] {
    return Array.from(this.userLevelMap.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 50);
  }

  getActiveDedupSnapshot(now = Date.now()): ActiveDedupEntry[] {
    this.pruneExpiredDedup(now);
    return Array.from(this.dedupCache.entries())
      .map(([key, entry]) => ({
        key,
        streamer: entry.streamer,
        username: entry.username,
        level: entry.level,
        remainingSeconds: Math.max(0, Math.ceil((entry.expiresAt - now) / 1000)),
        expiresAt: entry.expiresAt,
      }))
      .sort((a, b) => b.expiresAt - a.expiresAt);
  }

  processEvent(
    eventType: string,
    payload: Record<string, any> | null | undefined,
    streamerOverride: string | null = null
  ): ProcessEventResult {
    this.stats.eventsScanned += 1;
    const now = Date.now();
    const activeStreamer = normalizeTikTokUsername(streamerOverride || '') || this.streamer;

    if (!payload || typeof payload !== 'object') {
      return {
        detected: false,
        deduplicated: false,
        suppressedByMinLevel: false,
        eventType,
        reason: 'Empty or non-object payload',
        sourceLayer: null,
        event: null,
        debugInfo: { eventType, streamer: activeStreamer },
      };
    }

    if (eventType === 'roomUser' && Array.isArray(payload.ranksList || payload.topViewers)) {
      const list = (payload.ranksList || payload.topViewers) as Record<string, any>[];
      for (const entry of list) {
        const subResult = this.processEvent(
          'roomUser:viewer',
          entry.user ? { ...entry, user: entry.user } : entry,
          activeStreamer
        );
        if (subResult.detected) {
          return subResult;
        }
      }
      return {
        detected: false,
        deduplicated: false,
        suppressedByMinLevel: false,
        eventType,
        reason: `Scanned ${list.length} room viewer entries on @${activeStreamer} without level increase`,
        sourceLayer: 'roomUser',
        event: null,
        debugInfo: { eventType, streamer: activeStreamer, viewerCount: list.length },
      };
    }

    const viewer = extractViewerInfo(payload);
    const meta = extractDisplayMetadata(payload);
    const fansClubLevel = extractFansClubLevel(payload);

    const debugInfo = {
      eventType,
      streamer: activeStreamer,
      displayType: meta.displayType || '(none)',
      label: meta.label || '(none)',
      action: meta.action,
      fansClubLevel,
      username: viewer?.username || '(unknown)',
      userId: viewer?.userId || '(unknown)',
    };

    if (!viewer) {
      return {
        detected: false,
        deduplicated: false,
        suppressedByMinLevel: false,
        eventType,
        reason: 'No viewer identity found in payload',
        sourceLayer: null,
        event: null,
        debugInfo,
      };
    }

    const userMapKey = `${activeStreamer}:${viewer.userId}`;
    const previousRecord = this.userLevelMap.get(userMapKey);
    const lastKnownLevel = previousRecord?.level ?? null;

    // Remember viewer's profile picture across chat/gift/member/roomUser events
    const avatarKeys = [
      viewer.userId ? `id:${viewer.userId}` : '',
      viewer.username ? `u:${viewer.username.toLowerCase()}` : '',
    ].filter(Boolean);
    if (viewer.avatarUrl) {
      for (const k of avatarKeys) {
        this.viewerAvatarMap.set(k, viewer.avatarUrl);
      }
      if (this.viewerAvatarMap.size > 4000) {
        const firstKey = this.viewerAvatarMap.keys().next().value;
        if (firstKey) this.viewerAvatarMap.delete(firstKey);
      }
    }
    const resolvedAvatarUrl =
      viewer.avatarUrl ||
      previousRecord?.avatarUrl ||
      avatarKeys.map((k) => this.viewerAvatarMap.get(k)).find(Boolean) ||
      '';

    // LAYER 1: Explicit DisplayType / Label / Action / SuperFan Pattern Match
    let detectedLevel: number | null = null;
    let sourceLayer: string | null = null;
    let detectionReason = '';

    const matchedDisplayPattern = LEVEL_UP_DISPLAY_PATTERNS.some(
      (rx) => rx.test(meta.displayType) || rx.test(meta.label)
    );

    let textParsedLevel: number | null = null;
    for (const rx of LEVEL_UP_TEXT_PATTERNS) {
      const m = meta.text.match(rx);
      if (m && m[1]) {
        textParsedLevel = toPositiveInt(m[1]);
        if (textParsedLevel !== null) break;
      }
    }

    const isSuperFanUpgrade =
      eventType === 'superFan' ||
      (eventType === 'barrage' && /fan|team|club|level/i.test(meta.text));

    const hasActionHint =
      meta.action !== null &&
      TEAM_LEVEL_ACTION_CODES.has(meta.action) &&
      (/fan|team|club|level/i.test(meta.text) || fansClubLevel !== null);

    if (matchedDisplayPattern || textParsedLevel !== null || isSuperFanUpgrade || hasActionHint) {
      const candidateLevel =
        textParsedLevel ??
        fansClubLevel ??
        (meta.pieceLevels.length > 0 ? meta.pieceLevels[meta.pieceLevels.length - 1] : null);
      if (candidateLevel !== null) {
        const isExplicitUpgrade =
          matchedDisplayPattern ||
          textParsedLevel !== null ||
          /upgrade|level_?up|promote|reached/i.test(meta.text);
        if (isExplicitUpgrade || (lastKnownLevel !== null && candidateLevel > lastKnownLevel)) {
          detectedLevel = candidateLevel;
          sourceLayer = matchedDisplayPattern
            ? `displayType (${meta.displayType || eventType})`
            : textParsedLevel !== null
              ? `label-pattern (${eventType})`
              : `action-metadata (${eventType})`;
          detectionReason = `Matched Team Level-Up indicator on @${activeStreamer} (${eventType})`;
        }
      }
    }

    // LAYER 2: Stateful fansClub.data.level Increase Tracking Map (per creator)
    if (fansClubLevel !== null) {
      if (detectedLevel === null && lastKnownLevel !== null && fansClubLevel > lastKnownLevel) {
        detectedLevel = fansClubLevel;
        sourceLayer = `fansClub-delta (${eventType})`;
        detectionReason = `Detected fansClub level increase from ${lastKnownLevel} to ${fansClubLevel} on @${activeStreamer} (${eventType})`;
      }
      const highestLevel =
        lastKnownLevel !== null ? Math.max(lastKnownLevel, fansClubLevel) : fansClubLevel;
      this.userLevelMap.set(userMapKey, {
        userId: viewer.userId,
        streamer: activeStreamer,
        level: highestLevel,
        username: viewer.username,
        nickname: viewer.nickname,
        avatarUrl: resolvedAvatarUrl,
        updatedAt: now,
      });
    } else if (detectedLevel !== null) {
      const highestLevel =
        lastKnownLevel !== null ? Math.max(lastKnownLevel, detectedLevel) : detectedLevel;
      this.userLevelMap.set(userMapKey, {
        userId: viewer.userId,
        streamer: activeStreamer,
        level: highestLevel,
        username: viewer.username,
        nickname: viewer.nickname,
        avatarUrl: resolvedAvatarUrl,
        updatedAt: now,
      });
    }

    if (detectedLevel === null) {
      return {
        detected: false,
        deduplicated: false,
        suppressedByMinLevel: false,
        eventType,
        reason:
          fansClubLevel !== null
            ? `Recorded baseline fansClub level ${fansClubLevel} for @${viewer.username} on @${activeStreamer}`
            : `No Team Level-Up signal in ${eventType} (@${activeStreamer})`,
        sourceLayer: fansClubLevel !== null ? 'baseline-tracking' : null,
        event: null,
        debugInfo,
      };
    }

    const oldLevel =
      lastKnownLevel !== null && lastKnownLevel < detectedLevel
        ? lastKnownLevel
        : Math.max(0, detectedLevel - 1);

    const levelUpEvent: DetectedLevelUpEvent = {
      userId: viewer.userId,
      username: viewer.username,
      nickname: viewer.nickname,
      avatarUrl: resolvedAvatarUrl,
      level: detectedLevel,
      oldLevel,
      streamer: activeStreamer,
      sourceEvent: eventType,
      sourceLayer: sourceLayer || eventType,
      displayType: meta.displayType,
      detectedAt: new Date(now).toISOString(),
    };

    // LAYER 3: Minimum Level Gate & TTL Anti-Spam Deduplication
    if (detectedLevel < this.minNotifyLevel) {
      this.stats.suppressedByMinLevel += 1;
      return {
        detected: false,
        deduplicated: false,
        suppressedByMinLevel: true,
        eventType,
        reason: `Level ${detectedLevel} on @${activeStreamer} is below MIN_NOTIFY_LEVEL (${this.minNotifyLevel})`,
        sourceLayer,
        event: levelUpEvent,
        debugInfo,
      };
    }

    if (this.isDuplicate(activeStreamer, viewer.userId, detectedLevel, now)) {
      this.stats.duplicatesBlocked += 1;
      return {
        detected: false,
        deduplicated: true,
        suppressedByMinLevel: false,
        eventType,
        reason: `Deduplicated: @${viewer.username} Level ${detectedLevel} on @${activeStreamer} already alerted within ${Math.round(this.dedupTtlMs / 1000)}s TTL`,
        sourceLayer,
        event: levelUpEvent,
        debugInfo,
      };
    }

    this.markNotified(activeStreamer, viewer.userId, viewer.username, detectedLevel, now);
    this.stats.levelUpsDetected += 1;

    return {
      detected: true,
      deduplicated: false,
      suppressedByMinLevel: false,
      eventType,
      reason: detectionReason,
      sourceLayer,
      event: levelUpEvent,
      debugInfo,
    };
  }
}
