import {
  DEFAULT_OVERLAY_SETTINGS,
  DEFAULT_RULES,
} from '../data/presets';
import type {
  ChatConnectionConfig,
  KeywordRule,
  OverlaySettings,
} from '../types/overlay';
import { scheduleCloudProgressSync } from '@/lib/cloud-progress';

export const KEYPOP_CONFIG_UPDATED_EVENT = 'mp-keypop-config-updated';

export interface KeypopPersistedConfig {
  settings: OverlaySettings;
  rules: KeywordRule[];
  chat: ChatConnectionConfig;
  showSafeGuides: boolean;
  updatedAt: number;
}

const DEFAULT_CHAT_CONFIG: ChatConnectionConfig = {
  tiktokUsername: '',
  includeGifts: true,
  autoConnect: false,
};

export function getKeypopStorageKey(uid?: string | null): string {
  const cleanUid = typeof uid === 'string' ? uid.trim() : '';
  return cleanUid ? `mp_keypop_config_v1_u_${cleanUid}` : 'mp_keypop_config_v1_guest';
}

export function sanitizePersistedKeypopConfig(raw: unknown): KeypopPersistedConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Partial<OverlaySettings>)
      : {};
  const settings: OverlaySettings = {
    ...DEFAULT_OVERLAY_SETTINGS,
    ...rawSettings,
  };

  const rawChat =
    obj.chat && typeof obj.chat === 'object'
      ? (obj.chat as Partial<ChatConnectionConfig>)
      : {};
  const chat: ChatConnectionConfig = {
    tiktokUsername: String(rawChat.tiktokUsername ?? '')
      .trim()
      .replace(/^@/, '')
      .slice(0, 24),
    includeGifts: rawChat.includeGifts !== false,
    autoConnect: Boolean(rawChat.autoConnect),
  };

  const rules: KeywordRule[] = Array.isArray(obj.rules)
    ? obj.rules
        .filter((r): r is KeywordRule => Boolean(r && typeof r === 'object'))
        .map((r) => ({
          ...r,
          id: String(r.id || `rule-${Math.random().toString(36).slice(2, 8)}`),
          terms: Array.isArray(r.terms)
            ? r.terms.map((t) => String(t).trim()).filter(Boolean)
            : [],
          displayText: String(r.displayText || '').trim(),
          enabled: r.enabled !== false,
          hitCount: 0,
        }))
        .filter((r) => r.terms.length > 0)
    : DEFAULT_RULES.map((r) => ({ ...r, hitCount: 0 }));

  const showSafeGuides = Boolean(obj.showSafeGuides);
  const rawUpdated = Number(obj.updatedAt);
  const updatedAt =
    Number.isFinite(rawUpdated) && rawUpdated > 0 ? Math.floor(rawUpdated) : 0;

  return {
    settings,
    rules,
    chat,
    showSafeGuides,
    updatedAt,
  };
}

export function loadSavedKeypopConfig(uid?: string | null): KeypopPersistedConfig | null {
  if (typeof window === 'undefined') return null;
  const userKey = getKeypopStorageKey(uid);
  try {
    const raw = window.localStorage.getItem(userKey);
    if (raw) {
      const parsed = sanitizePersistedKeypopConfig(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // Fall through to guest cache
  }

  if (uid) {
    try {
      const guestRaw = window.localStorage.getItem('mp_keypop_config_v1_guest');
      if (guestRaw) {
        const parsed = sanitizePersistedKeypopConfig(JSON.parse(guestRaw));
        if (parsed) return parsed;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export function saveKeypopConfig(
  uid: string | null | undefined,
  config: {
    settings: OverlaySettings;
    rules: KeywordRule[];
    chat: ChatConnectionConfig;
    showSafeGuides: boolean;
    updatedAt?: number;
  },
  options?: { immediateCloud?: boolean; skipCloud?: boolean }
): KeypopPersistedConfig {
  const cleanRules = config.rules.map(({ hitCount: _omit, ...rest }) => ({
    ...rest,
    hitCount: 0,
  }));
  const persisted: KeypopPersistedConfig = {
    settings: { ...DEFAULT_OVERLAY_SETTINGS, ...config.settings },
    rules: cleanRules,
    chat: {
      ...DEFAULT_CHAT_CONFIG,
      ...config.chat,
      tiktokUsername: String(config.chat.tiktokUsername ?? '')
        .trim()
        .replace(/^@/, '')
        .slice(0, 24),
    },
    showSafeGuides: Boolean(config.showSafeGuides),
    updatedAt:
      typeof config.updatedAt === 'number' && config.updatedAt > 0
        ? Math.floor(config.updatedAt)
        : Date.now(),
  };

  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(persisted);
    try {
      window.localStorage.setItem(getKeypopStorageKey(uid), serialized);
      // Also mirror to guest slot so refreshing before auth finishes still hydrates immediately
      window.localStorage.setItem('mp_keypop_config_v1_guest', serialized);
    } catch {
      // Ignore storage quota errors
    }

    if (uid && !options?.skipCloud) {
      scheduleCloudProgressSync(
        'keypop',
        {
          settings: persisted.settings,
          rules: persisted.rules.map(({ hitCount: _omit, ...rest }) => rest),
          chat: persisted.chat,
          showSafeGuides: persisted.showSafeGuides,
          updatedAt: persisted.updatedAt,
        },
        Boolean(options?.immediateCloud)
      );
    }
  }

  return persisted;
}
