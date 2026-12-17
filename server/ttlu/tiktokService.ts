import { ControlEvent, TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';
import { normalizeTikTokUsername, parseTikTokUsernames } from './config.ts';

export type TikTokMonitorState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'waiting_live'
  | 'error';

export interface TikTokStreamStatus {
  running: boolean;
  state: TikTokMonitorState;
  username: string | null;
  roomId: string | null;
  lastError: string | null;
}

export class TikTokService {
  connection: TikTokLiveConnection | null = null;
  username: string | null = null;
  running = false;
  state: TikTokMonitorState = 'disconnected';
  roomId: string | null = null;
  lastError: string | null = null;
  reconnectIntervalMs = 15000;
  signApiKey = '';
  reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  onEvent: (eventType: string, payload: Record<string, any>, streamer: string) => void;
  onStatusChange: (status: TikTokStreamStatus) => void;
  onLog: (level: string, message: string, meta?: unknown) => void;

  constructor({
    onEvent,
    onStatusChange,
    onLog,
  }: {
    onEvent?: (eventType: string, payload: Record<string, any>, streamer: string) => void;
    onStatusChange?: (status: TikTokStreamStatus) => void;
    onLog?: (level: string, message: string, meta?: unknown) => void;
  } = {}) {
    this.onEvent = onEvent || (() => {});
    this.onStatusChange = onStatusChange || (() => {});
    this.onLog = onLog || (() => {});
  }

  setState(nextState: TikTokMonitorState, detail: string | null = null) {
    this.state = nextState;
    if (detail !== null) {
      this.lastError = nextState === 'error' ? detail : null;
    }
    this.onStatusChange(this.getStatus());
  }

  async start(
    username: string,
    {
      reconnectIntervalMs = 15000,
      signApiKey = '',
    }: { reconnectIntervalMs?: number; signApiKey?: string } = {}
  ) {
    const cleanUsername = normalizeTikTokUsername(username);
    if (!cleanUsername) {
      throw new Error('A TikTok username is required to monitor a live stream.');
    }
    await this.stop();
    this.username = cleanUsername;
    this.reconnectIntervalMs = Math.max(3000, Number(reconnectIntervalMs) || 15000);
    this.signApiKey = signApiKey || '';
    this.running = true;
    this.lastError = null;
    await this.connectOnce();
  }

  async connectOnce() {
    if (!this.running || !this.username) return;
    this.clearReconnectTimer();
    this.setState('connecting');

    const options: Record<string, unknown> = {
      processInitialData: true,
      enableExtendedGiftInfo: false,
      fetchRoomInfoOnConnect: true,
    };
    if (this.signApiKey) {
      options.signApiKey = this.signApiKey;
    }

    const activeUsername = this.username;
    const conn = new TikTokLiveConnection(activeUsername, options);
    this.connection = conn;

    conn.on(ControlEvent.WEBSOCKET_CONNECTED, () => {
      this.onLog('info', `TikTok WebSocket established for @${activeUsername}`);
    });

    conn.on(ControlEvent.CONNECTED, (state: any) => {
      this.roomId = state?.roomId ? String(state.roomId) : null;
      this.lastError = null;
      this.setState('connected');
      this.onLog(
        'success',
        `Connected to @${activeUsername}'s TikTok Live stream${this.roomId ? ` (Room ${this.roomId})` : ''}`
      );
    });

    conn.on(ControlEvent.DISCONNECTED, (info: any) => {
      if (!this.running) return;
      this.roomId = null;
      this.setState('waiting_live');
      this.onLog(
        'warn',
        `@${activeUsername} disconnected (${info?.reason || info?.code || 'connection closed'}). Retrying in ${Math.round(this.reconnectIntervalMs / 1000)}s...`
      );
      this.scheduleReconnect();
    });

    conn.on(WebcastEvent.STREAM_END, () => {
      if (!this.running) return;
      this.roomId = null;
      this.setState('waiting_live');
      this.onLog(
        'warn',
        `@${activeUsername}'s live stream ended. Watching for next broadcast every ${Math.round(this.reconnectIntervalMs / 1000)}s...`
      );
      this.scheduleReconnect();
    });

    conn.on(ControlEvent.ERROR, (err: any) => {
      const msg = err?.info || err?.message || String(err);
      this.onLog('error', `@${activeUsername} connection error: ${msg}`);
    });

    conn.on(WebcastEvent.MEMBER, (data: any) => this.onEvent('member', data, activeUsername));
    conn.on(WebcastEvent.SOCIAL, (data: any) => this.onEvent('social', data, activeUsername));
    conn.on(WebcastEvent.GIFT, (data: any) => this.onEvent('gift', data, activeUsername));
    conn.on(WebcastEvent.BARRAGE, (data: any) => this.onEvent('barrage', data, activeUsername));
    conn.on(WebcastEvent.CHAT, (data: any) => this.onEvent('chat', data, activeUsername));
    conn.on(WebcastEvent.ROOM_USER, (data: any) => this.onEvent('roomUser', data, activeUsername));
    conn.on(WebcastEvent.SUPER_FAN, (data: any) => this.onEvent('superFan', data, activeUsername));
    conn.on(WebcastEvent.SUPER_FAN_JOIN, (data: any) =>
      this.onEvent('superFanJoin', data, activeUsername)
    );

    conn.on(ControlEvent.DECODED_DATA, (schemaType: string, decodedPayload: any) => {
      if (
        schemaType === 'WebcastMemberMessage' ||
        schemaType === 'WebcastSocialMessage' ||
        schemaType === 'WebcastBarrageMessage' ||
        schemaType === 'WebcastRoomMessage'
      ) {
        this.onEvent(`decoded:${schemaType}`, decodedPayload, activeUsername);
      }
    });

    conn.on(ControlEvent.RAW_DATA, (messageTypeName: string, binary: any) => {
      if (/Member|Social|Barrage|Fan|Team/i.test(String(messageTypeName))) {
        this.onEvent(
          'rawData',
          {
            displayType: String(messageTypeName),
            byteLength: binary?.byteLength || 0,
          },
          activeUsername
        );
      }
    });

    try {
      const state: any = await conn.connect();
      this.roomId = state?.roomId ? String(state.roomId) : this.roomId;
      this.setState('connected');
    } catch (err: any) {
      const message = err?.message || String(err);
      this.lastError = message;
      if (/offline|not live|LIVE has ended|Room ID/i.test(message)) {
        this.setState('waiting_live', message);
        this.onLog(
          'warn',
          `@${activeUsername} appears offline (${message}). Re-checking in ${Math.round(this.reconnectIntervalMs / 1000)}s...`
        );
      } else {
        this.setState('error', message);
        this.onLog('error', `Failed to connect to @${activeUsername}: ${message}`);
      }
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    if (!this.running) return;
    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      if (this.running) {
        void this.connectOnce();
      }
    }, this.reconnectIntervalMs);
  }

  clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  async stop() {
    this.running = false;
    this.clearReconnectTimer();
    if (this.connection) {
      try {
        await this.connection.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.connection = null;
    }
    this.roomId = null;
    this.setState('disconnected');
  }

  getStatus(): TikTokStreamStatus {
    return {
      running: this.running,
      state: this.state,
      username: this.username,
      roomId: this.roomId,
      lastError: this.lastError,
    };
  }
}

export class TikTokPoolService {
  monitors: Map<string, TikTokService> = new Map();
  running = false;
  onEvent: (eventType: string, payload: Record<string, any>, streamer: string) => void;
  onStatusChange: (status: ReturnType<TikTokPoolService['getStatus']>) => void;
  onLog: (level: string, message: string, meta?: unknown) => void;

  constructor({
    onEvent,
    onStatusChange,
    onLog,
  }: {
    onEvent?: (eventType: string, payload: Record<string, any>, streamer: string) => void;
    onStatusChange?: (status: ReturnType<TikTokPoolService['getStatus']>) => void;
    onLog?: (level: string, message: string, meta?: unknown) => void;
  } = {}) {
    this.onEvent = onEvent || (() => {});
    this.onStatusChange = onStatusChange || (() => {});
    this.onLog = onLog || (() => {});
  }

  async startAll(
    usernamesInput: string | string[],
    {
      reconnectIntervalMs = 15000,
      signApiKey = '',
    }: { reconnectIntervalMs?: number; signApiKey?: string } = {}
  ) {
    const usernames = parseTikTokUsernames(usernamesInput);
    if (usernames.length === 0) {
      throw new Error('At least one TikTok username is required to start monitoring.');
    }

    await this.stopAll();
    this.running = true;

    await Promise.all(
      usernames.map(async (handle, idx) => {
        if (idx > 0) {
          await new Promise((r) => setTimeout(r, idx * 350));
        }
        if (!this.running) return;
        const service = new TikTokService({
          onEvent: (eventType, payload, streamer) => this.onEvent(eventType, payload, streamer),
          onStatusChange: () => this.onStatusChange(this.getStatus()),
          onLog: (level, message, meta) => this.onLog(level, message, meta),
        });
        this.monitors.set(handle.toLowerCase(), service);
        await service.start(handle, { reconnectIntervalMs, signApiKey });
      })
    );

    this.onStatusChange(this.getStatus());
  }

  async stopAll() {
    this.running = false;
    const stops = Array.from(this.monitors.values()).map((svc) => svc.stop());
    await Promise.allSettled(stops);
    this.monitors.clear();
    this.onStatusChange(this.getStatus());
  }

  getStatus() {
    const streams = Array.from(this.monitors.values()).map((svc) => svc.getStatus());
    const connectedCount = streams.filter((s) => s.state === 'connected').length;
    const waitingCount = streams.filter((s) => s.state === 'waiting_live').length;
    const connectingCount = streams.filter((s) => s.state === 'connecting').length;

    let state: TikTokMonitorState = 'disconnected';
    if (this.running) {
      if (connectedCount > 0) state = 'connected';
      else if (connectingCount > 0) state = 'connecting';
      else if (waitingCount > 0) state = 'waiting_live';
      else if (streams.some((s) => s.state === 'error')) state = 'error';
    }

    return {
      running: this.running,
      state,
      username: streams[0]?.username || null,
      usernames: streams.map((s) => s.username).filter(Boolean) as string[],
      connectedCount,
      totalCount: streams.length,
      roomId: streams[0]?.roomId || null,
      lastError: streams.find((s) => s.lastError)?.lastError || null,
      streams,
    };
  }
}
