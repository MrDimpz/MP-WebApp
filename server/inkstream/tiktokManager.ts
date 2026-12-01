import {
  tiktokLivePool,
  type UpstreamStatusSnapshot,
} from '../tiktok-live-pool.ts';
import type { TikTokStatus } from '../../src/inkstream/shared/types.ts';

export interface IncomingTikTokChat {
  uniqueId: string;
  nickname: string;
  profilePictureUrl: string;
  comment: string;
}

export interface TikTokRoomBridgeCallbacks {
  onChat: (chat: IncomingTikTokChat) => void;
  onStatusChange: (status: TikTokStatus) => void;
}

let nextInkStreamBridgeId = 0;

function cleanUrl(val: unknown): string {
  if (!val || typeof val !== 'string') return '';
  const s = val.trim();
  if (!s || s === 'undefined' || s === 'null') return '';
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  return '';
}

export function sanitizeTikTokUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 32);
}

export class TikTokRoomBridge {
  private callbacks: TikTokRoomBridgeCallbacks;
  private readonly subscriberId: string;
  private subscribedUsername: string | null = null;
  private disposed = false;

  private status: TikTokStatus = {
    connected: false,
    mode: 'disconnected',
    username: null,
    roomId: null,
    viewerCount: 0,
    chatEventsProcessed: 0,
    guessesMatched: 0,
    likesCount: 0,
    giftsDiamonds: 0,
    lastError: null,
  };

  constructor(callbacks: TikTokRoomBridgeCallbacks) {
    this.callbacks = callbacks;
    this.subscriberId = `inkstream:${++nextInkStreamBridgeId}:${Date.now().toString(36)}`;
  }

  getStatus(): TikTokStatus {
    return { ...this.status };
  }

  incrementMatchedGuess(): void {
    this.status.guessesMatched += 1;
    this.callbacks.onStatusChange(this.getStatus());
  }

  async connect(
    rawUsername: string,
    isTestMode = false
  ): Promise<{ ok: boolean; status: TikTokStatus; error?: string }> {
    const clean = sanitizeTikTokUsername(rawUsername);
    if (!clean) {
      return {
        ok: false,
        status: this.getStatus(),
        error: 'Enter a valid TikTok @username (letters, numbers, underscores, or dots).',
      };
    }

    this.disconnect(false);
    this.disposed = false;

    if (isTestMode) {
      this.status = {
        connected: true,
        mode: 'test',
        username: clean,
        roomId: 'TEST_SIMULATION_ROOM',
        viewerCount: 1,
        chatEventsProcessed: 0,
        guessesMatched: 0,
        likesCount: 0,
        giftsDiamonds: 0,
        lastError: null,
      };
      this.callbacks.onStatusChange(this.getStatus());
      return { ok: true, status: this.getStatus() };
    }

    return this.connectLivePooled(clean);
  }

  private applyUpstreamSnapshot(cleanUsername: string, snap: UpstreamStatusSnapshot): void {
    if (this.disposed || this.subscribedUsername !== cleanUsername) return;
    if (snap.directConnected) {
      this.status = {
        ...this.status,
        connected: true,
        mode: 'live',
        username: cleanUsername,
        roomId: snap.roomId || `LIVE_${cleanUsername}`,
        viewerCount: snap.viewerCount > 0 ? snap.viewerCount : this.status.viewerCount || 1,
        lastError: null,
      };
      this.callbacks.onStatusChange(this.getStatus());
      return;
    }

    if (snap.reconnecting) {
      this.status = {
        ...this.status,
        connected: false,
        lastError: snap.notice || 'TikTok stream hiccup — auto-reconnecting…',
      };
      this.callbacks.onStatusChange(this.getStatus());
    }
  }

  private async connectLivePooled(
    cleanUsername: string
  ): Promise<{ ok: boolean; status: TikTokStatus; error?: string }> {
    this.subscribedUsername = cleanUsername;

    const snap = await tiktokLivePool.subscribe(cleanUsername, {
      id: this.subscriberId,
      hasActiveListeners: () => !this.disposed && this.subscribedUsername === cleanUsername,
      onChat: (chat) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        const comment = String(chat.comment || '').trim().slice(0, 160);
        if (!comment) return;
        this.status.chatEventsProcessed += 1;
        this.callbacks.onChat({
          uniqueId: sanitizeTikTokUsername(chat.uniqueId || chat.username || 'viewer') || 'viewer',
          nickname: String(chat.nickname || chat.uniqueId || 'TikTok Viewer').trim().slice(0, 32),
          profilePictureUrl: cleanUrl(chat.profilePictureUrl || chat.avatar),
          comment,
        });
      },
      onLike: (like) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.status.likesCount += Number(like.likeCount) || 1;
        this.callbacks.onStatusChange(this.getStatus());
      },
      onGift: (gift) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.status.giftsDiamonds += Number(gift.diamondCount) || 1;
        this.callbacks.onStatusChange(this.getStatus());
      },
      onViewerCount: (viewerCount) => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.status.viewerCount = viewerCount;
        this.callbacks.onStatusChange(this.getStatus());
      },
      onStreamEnd: () => {
        if (this.disposed || this.subscribedUsername !== cleanUsername) return;
        this.subscribedUsername = null;
        tiktokLivePool.unsubscribe(cleanUsername, this.subscriberId, { immediate: true });
        this.status = {
          ...this.status,
          connected: false,
          mode: 'disconnected',
          roomId: null,
          lastError: `@${cleanUsername}'s TikTok LIVE stream ended.`,
        };
        this.callbacks.onStatusChange(this.getStatus());
      },
      onStatus: (nextSnap) => {
        this.applyUpstreamSnapshot(cleanUsername, nextSnap);
      },
    });

    if (this.disposed || this.subscribedUsername !== cleanUsername) {
      tiktokLivePool.unsubscribe(cleanUsername, this.subscriberId, { immediate: true });
      return { ok: false, status: this.getStatus(), error: 'Connection superseded.' };
    }

    if (!snap.directConnected) {
      // Do not leave a failed/offline/rate-limited InkStream request retrying in the pool
      this.subscribedUsername = null;
      tiktokLivePool.unsubscribe(cleanUsername, this.subscriberId, { immediate: true });
      const friendly =
        snap.errorKind === 'offline'
          ? `@${cleanUsername} is currently offline on TikTok LIVE. Switch to Test Simulator to test chat answers now.`
          : snap.notice ||
            `Could not connect directly to @${cleanUsername} on TikTok LIVE.`;
      this.status = {
        ...this.status,
        connected: false,
        mode: 'disconnected',
        username: cleanUsername,
        roomId: null,
        lastError: friendly,
      };
      this.callbacks.onStatusChange(this.getStatus());
      return { ok: false, status: this.getStatus(), error: friendly };
    }

    this.status = {
      ...this.status,
      connected: true,
      mode: 'live',
      username: cleanUsername,
      roomId: snap.roomId || `LIVE_${cleanUsername}`,
      viewerCount: snap.viewerCount > 0 ? snap.viewerCount : 1,
      lastError: null,
    };
    this.callbacks.onStatusChange(this.getStatus());
    return { ok: true, status: this.getStatus() };
  }

  injectChat(input: {
    uniqueId?: string;
    nickname?: string;
    profilePictureUrl?: string;
    comment: string;
  }): void {
    const comment = String(input.comment || '').trim().slice(0, 160);
    if (!comment) return;
    const uniqueId =
      sanitizeTikTokUsername(input.uniqueId || input.nickname || 'tiktok_viewer') ||
      'tiktok_viewer';
    const nickname = String(input.nickname || uniqueId).trim().slice(0, 32);
    this.status.chatEventsProcessed += 1;
    this.callbacks.onChat({
      uniqueId,
      nickname,
      profilePictureUrl: cleanUrl(input.profilePictureUrl),
      comment,
    });
  }

  disconnect(notify = true): void {
    this.disposed = true;
    if (this.subscribedUsername) {
      tiktokLivePool.unsubscribe(this.subscribedUsername, this.subscriberId, {
        immediate: true,
      });
      this.subscribedUsername = null;
    }
    tiktokLivePool.unsubscribeEverywhere(this.subscriberId, { immediate: true });
    this.status = {
      connected: false,
      mode: 'disconnected',
      username: null,
      roomId: null,
      viewerCount: 0,
      chatEventsProcessed: 0,
      guessesMatched: 0,
      likesCount: 0,
      giftsDiamonds: 0,
      lastError: null,
    };
    if (notify) {
      this.callbacks.onStatusChange(this.getStatus());
    }
  }
}
