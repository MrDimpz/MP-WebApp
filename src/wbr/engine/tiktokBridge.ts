import { ChatMessagePayload, WsConnectionState } from '../types/game';
import { captureLiveTikTokPlayerAvatar } from '@/lib/unified-game-auth';

declare global {
  interface Window {
    onTikTokChatMessage?: (payload: {
      nickname?: string;
      username?: string;
      avatarUrl?: string;
      comment: string;
    }) => void;
  }
}

type MessageCallback = (msg: ChatMessagePayload) => void;
type StatusCallback = (state: WsConnectionState, errorMessage?: string) => void;

/**
 * Parses TikFinity, EulerStream, TikTok-Live-Connector, or custom flat JSON chat payloads.
 * Prefers display nickname over @uniqueId handle while keeping handle for account matching.
 */
function parseBridgePayload(raw: unknown): ChatMessagePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  // Format 1: TikFinity / TikTok-Live-Connector { event: 'chat', data: { nickname, uniqueId, profilePictureUrl, comment } }
  if (obj.event === 'chat' && obj.data && typeof obj.data === 'object') {
    const data = obj.data as Record<string, unknown>;
    const nickname = String(
      data.nickname || data.uniqueId || data.username || ''
    ).trim();
    const handle = String(
      data.uniqueId || data.username || data.nickname || ''
    ).trim();
    const comment = String(data.comment || data.text || data.message || '').trim();
    const avatarUrl =
      typeof data.profilePictureUrl === 'string'
        ? data.profilePictureUrl
        : typeof data.avatarUrl === 'string'
          ? data.avatarUrl
          : undefined;
    if (nickname && comment) {
      return { username: nickname, nickname, handle, avatarUrl, comment, isBot: false };
    }
  }

  // Format 2: Flat JSON { nickname, username, uniqueId, avatarUrl, comment }
  const nickname = String(obj.nickname || obj.username || obj.uniqueId || '').trim();
  const handle = String(obj.uniqueId || obj.username || obj.nickname || '').trim();
  const comment = String(obj.comment || obj.text || obj.message || '').trim();
  if (nickname && comment) {
    const avatarUrl =
      typeof obj.avatarUrl === 'string'
        ? obj.avatarUrl
        : typeof obj.profilePictureUrl === 'string'
          ? obj.profilePictureUrl
          : undefined;
    return { username: nickname, nickname, handle, avatarUrl, comment, isBot: false };
  }

  return null;
}

export class TikTokBridgeClient {
  private ws: WebSocket | null = null;
  private onMessage: MessageCallback;
  private onStatus: StatusCallback;

  constructor(onMessage: MessageCallback, onStatus: StatusCallback) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  public attachWindowHook(): () => void {
    window.onTikTokChatMessage = (payload) => {
      const ext = payload as { nickname?: string; uniqueId?: string; username?: string; avatarUrl?: string; comment: string } | undefined;
      const displayName = (ext?.nickname || ext?.username || ext?.uniqueId || '').trim();
      const handle = (ext?.uniqueId || ext?.username || ext?.nickname || '').trim();
      if (!ext || !displayName || !ext.comment) return;
      captureLiveTikTokPlayerAvatar(handle || displayName, ext.avatarUrl);
      this.onMessage({
        username: displayName,
        nickname: displayName,
        handle,
        avatarUrl: ext.avatarUrl,
        comment: ext.comment.trim(),
        isBot: false,
      });
    };

    return () => {
      delete window.onTikTokChatMessage;
    };
  }

  public connect(url: string): void {
    this.disconnect();
    const trimmed = url.trim();
    if (!trimmed) {
      this.onStatus('ERROR', 'Enter a WebSocket URL (e.g. ws://localhost:21213)');
      return;
    }

    try {
      this.onStatus('CONNECTING');
      const socket = new WebSocket(trimmed);
      this.ws = socket;

      socket.onopen = () => {
        this.onStatus('CONNECTED');
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data));
          const chat = parseBridgePayload(parsed);
          if (chat) {
            captureLiveTikTokPlayerAvatar(chat.handle || chat.username, chat.avatarUrl);
            this.onMessage(chat);
          }
        } catch {
          // Ignore non-JSON keepalive frames
        }
      };

      socket.onerror = () => {
        this.onStatus('ERROR', 'Unable to connect — verify local TikFinity/bridge is running.');
      };

      socket.onclose = () => {
        if (this.ws === socket) {
          this.ws = null;
          this.onStatus('DISCONNECTED');
        }
      };
    } catch {
      this.onStatus('ERROR', 'Invalid WebSocket URL.');
    }
  }

  public disconnect(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.onStatus('DISCONNECTED');
  }
}
