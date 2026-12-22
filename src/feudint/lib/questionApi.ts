import { useEffect, useState } from 'react';
import type { SurveyQuestion } from '../types/game';

export interface SurveyCategorySummary {
  name: string;
  count: number;
}

export interface FeudMeta {
  totalCount: number;
  mainCount: number;
  finalCount: number;
  categories: SurveyCategorySummary[];
  loaded: boolean;
}

const DEFAULT_META: FeudMeta = {
  totalCount: 306,
  mainCount: 261,
  finalCount: 45,
  categories: [],
  loaded: false,
};

let cachedMeta: FeudMeta | null = null;
let metaPromise: Promise<FeudMeta> | null = null;

export async function fetchFeudMeta(): Promise<FeudMeta> {
  if (cachedMeta) return cachedMeta;
  if (!metaPromise) {
    metaPromise = fetch('/api/content/feud/meta', {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          ok?: boolean;
          totalCount?: number;
          mainCount?: number;
          finalCount?: number;
          categories?: SurveyCategorySummary[];
        };
        const resolved: FeudMeta = {
          totalCount:
            typeof data.totalCount === 'number' && data.totalCount > 0
              ? data.totalCount
              : DEFAULT_META.totalCount,
          mainCount:
            typeof data.mainCount === 'number' && data.mainCount > 0
              ? data.mainCount
              : DEFAULT_META.mainCount,
          finalCount:
            typeof data.finalCount === 'number' && data.finalCount > 0
              ? data.finalCount
              : DEFAULT_META.finalCount,
          categories: Array.isArray(data.categories) ? data.categories : [],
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

export function useFeudMeta(): FeudMeta {
  const [meta, setMeta] = useState<FeudMeta>(() => cachedMeta ?? DEFAULT_META);

  useEffect(() => {
    if (cachedMeta) {
      setMeta(cachedMeta);
      return;
    }
    let active = true;
    void fetchFeudMeta().then((next) => {
      if (active) setMeta(next);
    });
    return () => {
      active = false;
    };
  }, []);

  return meta;
}

export function getMatchingMainCount(
  categories: SurveyCategorySummary[],
  selectedCategories?: string[],
  fallbackTotal = 0
): number {
  const total =
    categories.reduce((sum, item) => sum + item.count, 0) || fallbackTotal;
  if (!selectedCategories || selectedCategories.length === 0) {
    return total;
  }
  const selectedSet = new Set(selectedCategories);
  const filtered = categories
    .filter((cat) => selectedSet.has(cat.name))
    .reduce((sum, cat) => sum + cat.count, 0);
  return filtered > 0 ? filtered : total;
}

const FEUD_CATEGORY_TRACKER_STORAGE_KEY = 'feudint_category_tracker_v1';

export interface FeudCategoryTrackerState {
  usedMainCategories: string[];
  usedFinalCategories: string[];
  usedQuestionIds: string[];
}

function defaultTrackerState(): FeudCategoryTrackerState {
  return {
    usedMainCategories: [],
    usedFinalCategories: [],
    usedQuestionIds: [],
  };
}

export function loadFeudCategoryTracker(): FeudCategoryTrackerState {
  if (typeof window === 'undefined') return defaultTrackerState();
  try {
    const raw = window.localStorage.getItem(FEUD_CATEGORY_TRACKER_STORAGE_KEY);
    if (!raw) return defaultTrackerState();
    const parsed = JSON.parse(raw) as Partial<FeudCategoryTrackerState>;
    return {
      usedMainCategories: Array.isArray(parsed.usedMainCategories)
        ? parsed.usedMainCategories.filter((x): x is string => typeof x === 'string')
        : [],
      usedFinalCategories: Array.isArray(parsed.usedFinalCategories)
        ? parsed.usedFinalCategories.filter((x): x is string => typeof x === 'string')
        : [],
      usedQuestionIds: Array.isArray(parsed.usedQuestionIds)
        ? parsed.usedQuestionIds.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return defaultTrackerState();
  }
}

export function saveFeudCategoryTracker(state: FeudCategoryTrackerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FEUD_CATEGORY_TRACKER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetFeudCategoryTracker(): void {
  saveFeudCategoryTracker(defaultTrackerState());
}

export function getFeudCategoryCycleStatus(
  categories: SurveyCategorySummary[],
  selectedCategories?: string[]
): {
  usedCount: number;
  totalCount: number;
  remainingCount: number;
} {
  const allNames = categories.map((c) => c.name);
  let activeNames = allNames;
  if (selectedCategories && selectedCategories.length > 0) {
    const selectedSet = new Set(selectedCategories);
    const filtered = allNames.filter((name) => selectedSet.has(name));
    if (filtered.length > 0) activeNames = filtered;
  }
  const tracker = loadFeudCategoryTracker();
  const usedSet = new Set(tracker.usedMainCategories);
  const usedCount = activeNames.filter((name) => usedSet.has(name)).length;
  return {
    usedCount,
    totalCount: activeNames.length,
    remainingCount: Math.max(0, activeNames.length - usedCount),
  };
}

export async function fetchNextFeudQuestion(
  type: 'main' | 'final',
  selectedCategories: string[] = [],
  lastCategory?: string | null
): Promise<SurveyQuestion> {
  const tracker = loadFeudCategoryTracker();
  const usedCatKey = type === 'main' ? 'usedMainCategories' : 'usedFinalCategories';

  const res = await fetch('/api/content/feud/draw', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      type,
      selectedCategories,
      usedCategories: tracker[usedCatKey],
      usedQuestionIds: tracker.usedQuestionIds,
      lastCategory: lastCategory ?? null,
    }),
  });

  if (!res.ok) {
    throw new Error(`Unable to load Survey Feud round (${res.status})`);
  }

  const data = (await res.json()) as {
    ok?: boolean;
    question?: SurveyQuestion;
    usedCategories?: string[];
    usedQuestionIds?: string[];
  };

  if (!data.ok || !data.question) {
    throw new Error('Unable to load Survey Feud round');
  }

  saveFeudCategoryTracker({
    ...tracker,
    [usedCatKey]: Array.isArray(data.usedCategories) ? data.usedCategories : tracker[usedCatKey],
    usedQuestionIds: Array.isArray(data.usedQuestionIds)
      ? data.usedQuestionIds
      : tracker.usedQuestionIds,
  });

  return data.question;
}
