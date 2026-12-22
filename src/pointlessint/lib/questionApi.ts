import { useEffect, useState } from 'react';
import type { PointlessQuestion, RoundKind } from '../types/game';

export const POINTLESS_CATEGORIES = [
  'Geography',
  'Film & TV',
  'Sport',
  'Music',
  'Science & Nature',
  'History',
  'Food & Drink',
  'Literature & Wordplay',
] as const;

export interface PointlessMeta {
  totalCount: number;
  categories: string[];
  loaded: boolean;
}

const DEFAULT_META: PointlessMeta = {
  totalCount: 160,
  categories: [...POINTLESS_CATEGORIES],
  loaded: false,
};

let cachedMeta: PointlessMeta | null = null;
let metaPromise: Promise<PointlessMeta> | null = null;

export async function fetchPointlessMeta(): Promise<PointlessMeta> {
  if (cachedMeta) return cachedMeta;
  if (!metaPromise) {
    metaPromise = fetch('/api/content/pointless/meta', {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          ok?: boolean;
          totalCount?: number;
          categories?: string[];
        };
        const resolved: PointlessMeta = {
          totalCount:
            typeof data.totalCount === 'number' && data.totalCount > 0
              ? data.totalCount
              : DEFAULT_META.totalCount,
          categories:
            Array.isArray(data.categories) && data.categories.length > 0
              ? data.categories
              : [...POINTLESS_CATEGORIES],
          loaded: true,
        };
        cachedMeta = resolved;
        return resolved;
      })
      .catch(() => {
        metaPromise = null;
        return { ...DEFAULT_META, loaded: true };
      });
  }
  return metaPromise;
}

export function usePointlessMeta(): PointlessMeta {
  const [meta, setMeta] = useState<PointlessMeta>(() => cachedMeta ?? DEFAULT_META);

  useEffect(() => {
    if (cachedMeta) {
      setMeta(cachedMeta);
      return;
    }
    let active = true;
    void fetchPointlessMeta().then((next) => {
      if (active) setMeta(next);
    });
    return () => {
      active = false;
    };
  }, []);

  return meta;
}

const RECENT_STORAGE_KEY = 'pointless_recent_ids_v1';

interface RecentState {
  recent: Partial<Record<RoundKind, string[]>>;
}

function readRecentState(): RecentState {
  if (typeof window === 'undefined') return { recent: {} };
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return { recent: {} };
    const parsed = JSON.parse(raw) as Partial<RecentState>;
    return {
      recent: parsed?.recent && typeof parsed.recent === 'object' ? parsed.recent : {},
    };
  } catch {
    return { recent: {} };
  }
}

function writeRecentState(state: RecentState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function markPointlessQuestionPlayed(kind: RoundKind, questionId: string): void {
  if (!questionId) return;
  const state = readRecentState();
  const prev = Array.isArray(state.recent[kind]) ? state.recent[kind]! : [];
  state.recent[kind] = [...prev.filter((id) => id !== questionId), questionId].slice(-32);
  writeRecentState(state);
}

export async function fetchPointlessQuestion(
  kind: RoundKind,
  excludeIds: string[] = [],
  selectedCategories: string[] = []
): Promise<PointlessQuestion> {
  const recentIds = readRecentState().recent[kind] ?? [];
  const res = await fetch('/api/content/pointless/draw', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      kind,
      excludeIds,
      recentIds,
      selectedCategories,
    }),
  });
  if (!res.ok) {
    throw new Error(`Unable to load Pointless round (${res.status})`);
  }
  const data = (await res.json()) as { ok?: boolean; question?: PointlessQuestion };
  if (!data.ok || !data.question) {
    throw new Error('Unable to load Pointless round');
  }
  markPointlessQuestionPlayed(kind, data.question.id);
  return data.question;
}

export async function fetchPointlessFinalChoices(
  excludeIds: string[] = [],
  selectedCategories: string[] = []
): Promise<PointlessQuestion[]> {
  const recentIds = readRecentState().recent.FINAL ?? [];
  const res = await fetch('/api/content/pointless/final-choices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      excludeIds,
      recentIds,
      selectedCategories,
    }),
  });
  if (!res.ok) {
    throw new Error(`Unable to load Grand Final categories (${res.status})`);
  }
  const data = (await res.json()) as { ok?: boolean; choices?: PointlessQuestion[] };
  if (!data.ok || !Array.isArray(data.choices) || data.choices.length === 0) {
    throw new Error('Unable to load Grand Final categories');
  }
  return data.choices;
}
