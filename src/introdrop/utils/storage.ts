import type { GameSettings, QuizPack } from '../types/quiz';

const PACKS_KEY = 'mp_introdrop_saved_packs_v1';
const ACTIVE_PACK_ID_KEY = 'mp_introdrop_active_pack_id_v1';
const ACTIVE_PACK_SNAPSHOT_KEY = 'mp_introdrop_active_pack_snapshot_v1';
const SETTINGS_KEY = 'mp_introdrop_settings_v1';

const SOLO_ACTIVE_PACK_ID_KEY = 'mp_introdrop_solo_active_pack_id_v1';
const SOLO_ACTIVE_PACK_SNAPSHOT_KEY = 'mp_introdrop_solo_active_pack_snapshot_v1';
const SOLO_SETTINGS_KEY = 'mp_introdrop_solo_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  country: 'GB',
  defaultClipDuration: 5,
  heardleMode: false,
  gameMode: 'tiktok_live',
  countdownSeconds: 15,
  liveGuessSeconds: 20,
  fetchDelayMs: 380,
  portraitLayout: false,
  soundFxEnabled: true,
  volume: 0.85,
  nextRoundVotingEnabled: false,
  voteDurationSeconds: 20,
  autoModeEnabled: false,
  autoNextTrackSeconds: 10,
  vinylShieldMode: 'off',
};

export const DEFAULT_SOLO_SETTINGS: GameSettings = {
  country: 'GB',
  defaultClipDuration: 5,
  heardleMode: false,
  gameMode: 'player_mc',
  countdownSeconds: 0,
  liveGuessSeconds: 0,
  fetchDelayMs: 380,
  portraitLayout: false,
  soundFxEnabled: true,
  volume: 0.85,
  nextRoundVotingEnabled: false,
  voteDurationSeconds: 20,
  autoModeEnabled: false,
  autoNextTrackSeconds: 10,
  vinylShieldMode: 'off',
};

function stripTrackAlternatives(pack: QuizPack): QuizPack {
  return {
    ...pack,
    tracks: pack.tracks.map((t) => ({
      ...t,
      alternatives: [],
    })),
  };
}

export function loadSavedPacks(): QuizPack[] {
  try {
    const raw = localStorage.getItem(PACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as QuizPack[];
  } catch {
    return [];
  }
}

export function savePacksToStorage(packs: QuizPack[]): boolean {
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(packs));
    return true;
  } catch {
    try {
      const compact = packs.map(stripTrackAlternatives);
      localStorage.setItem(PACKS_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadActivePackId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PACK_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActivePackId(packId: string): void {
  try {
    localStorage.setItem(ACTIVE_PACK_ID_KEY, packId);
  } catch {
    // noop
  }
}

export function loadActivePackSnapshot(): QuizPack | null {
  try {
    const raw = localStorage.getItem(ACTIVE_PACK_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuizPack;
    if (!parsed || typeof parsed.id !== 'string' || !Array.isArray(parsed.tracks)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActivePackSnapshot(pack: QuizPack): void {
  try {
    localStorage.setItem(ACTIVE_PACK_SNAPSHOT_KEY, JSON.stringify(pack));
  } catch {
    try {
      localStorage.setItem(
        ACTIVE_PACK_SNAPSHOT_KEY,
        JSON.stringify(stripTrackAlternatives(pack))
      );
    } catch {
      // noop
    }
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettingsToStorage(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // noop
  }
}

export function loadSoloActivePackId(): string | null {
  try {
    return localStorage.getItem(SOLO_ACTIVE_PACK_ID_KEY);
  } catch {
    return null;
  }
}

export function saveSoloActivePackId(packId: string): void {
  try {
    localStorage.setItem(SOLO_ACTIVE_PACK_ID_KEY, packId);
  } catch {
    // noop
  }
}

export function loadSoloActivePackSnapshot(): QuizPack | null {
  try {
    const raw = localStorage.getItem(SOLO_ACTIVE_PACK_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuizPack;
    if (!parsed || typeof parsed.id !== 'string' || !Array.isArray(parsed.tracks)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSoloActivePackSnapshot(pack: QuizPack): void {
  try {
    localStorage.setItem(SOLO_ACTIVE_PACK_SNAPSHOT_KEY, JSON.stringify(pack));
  } catch {
    try {
      localStorage.setItem(
        SOLO_ACTIVE_PACK_SNAPSHOT_KEY,
        JSON.stringify(stripTrackAlternatives(pack))
      );
    } catch {
      // noop
    }
  }
}

export function loadSoloSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SOLO_SETTINGS_KEY);
    if (!raw) return DEFAULT_SOLO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validSoloMode =
      parsed.gameMode === 'player_type' || parsed.gameMode === 'player_mc'
        ? parsed.gameMode
        : 'player_mc';
    return {
      ...DEFAULT_SOLO_SETTINGS,
      ...parsed,
      gameMode: validSoloMode,
      countdownSeconds: 0,
      liveGuessSeconds: 0,
      portraitLayout: false,
    };
  } catch {
    return DEFAULT_SOLO_SETTINGS;
  }
}

export function saveSoloSettingsToStorage(settings: GameSettings): void {
  try {
    const sanitized: GameSettings = {
      ...settings,
      gameMode: settings.gameMode === 'player_type' ? 'player_type' : 'player_mc',
      countdownSeconds: 0,
      liveGuessSeconds: 0,
      portraitLayout: false,
    };
    localStorage.setItem(SOLO_SETTINGS_KEY, JSON.stringify(sanitized));
  } catch {
    // noop
  }
}

export function exportPackAsJsonFile(pack: QuizPack): void {
  const payload = {
    schema: 'introdrop-pack-v1',
    exportedAt: new Date().toISOString(),
    pack,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const slug =
    pack.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'introdrop-quiz';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.introdrop.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedPackJson(rawText: string): QuizPack {
  const parsed = JSON.parse(rawText) as { pack?: QuizPack } | QuizPack;
  const candidate: QuizPack =
    parsed && typeof parsed === 'object' && 'pack' in parsed && parsed.pack
      ? parsed.pack
      : (parsed as QuizPack);

  if (!candidate || typeof candidate.name !== 'string' || !Array.isArray(candidate.tracks)) {
    throw new Error('Invalid IntroDrop JSON file. Expected a pack with a name and tracks array.');
  }

  const now = new Date().toISOString();
  return {
    id: `pack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: candidate.name.trim() || 'Imported Quiz Pack',
    description: typeof candidate.description === 'string' ? candidate.description : '',
    coverImage: candidate.coverImage,
    createdAt: candidate.createdAt || now,
    updatedAt: now,
    isStarter: false,
    tracks: candidate.tracks.map((t, idx) => ({
      id: t.id || `trk_${Date.now()}_${idx}`,
      rawInput: t.rawInput || `${t.queryArtist ?? ''} - ${t.queryTitle ?? ''}`.trim(),
      queryArtist: t.queryArtist ?? '',
      queryTitle: t.queryTitle ?? '',
      status: t.selectedMatch?.previewUrl ? t.status || 'matched' : 'pending',
      statusNote: t.statusNote,
      selectedMatch: t.selectedMatch ?? null,
      alternatives: Array.isArray(t.alternatives) ? t.alternatives : [],
      startOffset: typeof t.startOffset === 'number' ? Math.max(0, Math.min(25, t.startOffset)) : 0,
    })),
  };
}
