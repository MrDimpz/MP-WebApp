import { io, type Socket } from 'socket.io-client';
import type {
  ActivePopup,
  ChatConnectionConfig,
  ChatConnectionStatus,
  ChatMessage,
  DesignStyleId,
  KeywordRule,
  OverlaySettings,
} from '../types/overlay.ts';

export interface BackendStateSnapshot {
  settings: OverlaySettings;
  rules: KeywordRule[];
  chat: ChatConnectionConfig;
  status: ChatConnectionStatus;
  statusDetail: string;
  viewerCount: number;
  messages: ChatMessage[];
  signKeyConfigured: boolean;
  connectedOverlays: number;
  configPath: string;
  updatedAt?: number;
}

export type ServerEvent =
  | ({ type: 'state:init' } & BackendStateSnapshot)
  | {
      type: 'config:updated';
      settings: OverlaySettings;
      rules: KeywordRule[];
      chat: ChatConnectionConfig;
      updatedAt?: number;
    }
  | {
      type: 'chat:status';
      status: ChatConnectionStatus;
      statusDetail: string;
      viewerCount?: number;
    }
  | {
      type: 'chat:message';
      message: ChatMessage;
    }
  | {
      type: 'popup:trigger';
      popup: ActivePopup;
      ruleId?: string;
      hitCount?: number;
    }
  | {
      type: 'popup:clear';
    }
  | {
      type: 'clients:count';
      connectedOverlays: number;
    };

export function connectOverlaySocket(
  onEvent: (event: ServerEvent) => void,
  onSocketState?: (connected: boolean) => void
): { close: () => void } {
  const socket: Socket = io('/popup', {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
  });

  socket.on('connect', () => {
    onSocketState?.(true);
  });

  socket.on('disconnect', () => {
    onSocketState?.(false);
  });

  socket.on('popup:event', (payload: ServerEvent) => {
    if (payload && typeof payload === 'object' && 'type' in payload) {
      onEvent(payload);
    }
  });

  return {
    close: () => {
      socket.removeAllListeners();
      socket.disconnect();
    },
  };
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const backendApi = {
  getState: () => apiJson<BackendStateSnapshot>('/api/popup/state'),
  getRawConfig: async (): Promise<string> => {
    const res = await fetch('/api/popup/config/raw');
    return res.text();
  },
  updateSettings: (patch: Partial<OverlaySettings>) =>
    apiJson<{ settings: OverlaySettings }>('/api/popup/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  replaceRules: (rules: KeywordRule[]) =>
    apiJson<{ rules: KeywordRule[] }>('/api/popup/rules', {
      method: 'PUT',
      body: JSON.stringify({ rules }),
    }),
  addRule: (rule: KeywordRule) =>
    apiJson<{ rule: KeywordRule }>('/api/popup/rules', {
      method: 'POST',
      body: JSON.stringify(rule),
    }),
  updateRule: (id: string, rule: Partial<KeywordRule>) =>
    apiJson<{ rule: KeywordRule }>(`/api/popup/rules/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(rule),
    }),
  deleteRule: (id: string) =>
    apiJson<{ ok: boolean }>(`/api/popup/rules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateChatConfig: (config: Partial<ChatConnectionConfig>) =>
    apiJson<{ chat: ChatConnectionConfig; updatedAt: number }>('/api/popup/chat/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),
  replaceFullConfig: (payload: {
    settings?: Partial<OverlaySettings>;
    rules?: KeywordRule[];
    chat?: Partial<ChatConnectionConfig>;
    updatedAt?: number;
  }) =>
    apiJson<{
      settings: OverlaySettings;
      rules: KeywordRule[];
      chat: ChatConnectionConfig;
      updatedAt: number;
    }>('/api/popup/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  connectChat: (config: Partial<ChatConnectionConfig>) =>
    apiJson<{ ok: boolean; state: BackendStateSnapshot }>('/api/popup/chat/connect', {
      method: 'POST',
      body: JSON.stringify(config),
    }),
  disconnectChat: () =>
    apiJson<{ ok: boolean }>('/api/popup/chat/disconnect', {
      method: 'POST',
    }),
  injectChatMessage: (username: string, text: string, source: 'test' | 'gift' = 'test') =>
    apiJson<{ message: ChatMessage; popup: ActivePopup | null }>('/api/popup/chat/inject', {
      method: 'POST',
      body: JSON.stringify({ username, text, source }),
    }),
  triggerTestPopup: (payload: {
    ruleId?: string;
    styleOverride?: DesignStyleId;
    text?: string;
    username?: string;
  }) =>
    apiJson<{ popup: ActivePopup }>('/api/popup/overlay/trigger', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  clearOverlay: () =>
    apiJson<{ ok: boolean }>('/api/popup/overlay/clear', {
      method: 'POST',
    }),
};

export function buildObsOverlayUrl(): string {
  const url = new URL(window.location.origin);
  url.pathname = '/popup';
  url.searchParams.set('mode', 'overlay');
  return url.toString();
}

export function isOverlayModeFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.pathname.replace(/\/+$/, '') === '/popup/overlay') {
    return true;
  }
  return new URLSearchParams(window.location.search).get('mode') === 'overlay';
}
