import type express from 'express';
import {
  POINTLESS_CATEGORIES,
  QUESTION_BANK as POINTLESS_QUESTION_BANK,
} from '../src/pointlessint/data/questions.ts';
import type { PointlessQuestion, RoundKind } from '../src/pointlessint/types/game.ts';
import {
  FINAL_QUESTIONS as FEUD_FINAL_QUESTIONS,
  MAIN_CATEGORIES as FEUD_MAIN_CATEGORIES,
  MAIN_QUESTIONS as FEUD_MAIN_QUESTIONS,
  QUESTION_BANK as FEUD_QUESTION_BANK,
  getFinalQuestionsByCategories,
  getMainQuestionsByCategories,
} from '../src/feudint/data/questions.ts';
import type { SurveyQuestion } from '../src/feudint/types/game.ts';

// Obvious AI-training & bulk scraper user-agents blocked from /api/* endpoints.
// Never matches standard browsers, mobile WebViews, OBS Browser Sources, or TikTok LIVE clients.
const AI_SCRAPER_UA_RE =
  /\b(?:GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Google-Extended|CCBot|Bytespider|Amazonbot|Meta-ExternalAgent|Diffbot|Cohere-ai|Scrapy|img2dataset|Omgilibot|PetalBot)\b/i;

interface RateBucket {
  count: number;
  resetAt: number;
}

function resolveClientIp(req: express.Request): string {
  const cfIp = String(req.headers['cf-connecting-ip'] || '').trim();
  if (cfIp) return cfIp.slice(0, 64);
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (xff) return xff.slice(0, 64);
  return String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

/**
 * Zero-UX-impact anti-scraping headers, AI-crawler API guard, and generous rate limiting.
 * Protects Hostinger server uptime and API endpoints without affecting real players or OBS overlays.
 */
export function mountAntiScrapingMiddleware(app: express.Express): void {
  const WINDOW_MS = 60_000;
  const GENERAL_API_LIMIT = 300; // generous headroom for fast Co-Op typing & shared Wi-Fi
  const CONTENT_DRAW_LIMIT = 45; // 45 single-round draws/min/IP (blocks bulk bank harvesting)

  const generalBuckets = new Map<string, RateBucket>();
  const contentBuckets = new Map<string, RateBucket>();

  // Periodic cleanup keeps memory tiny and bounded forever
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of generalBuckets.entries()) {
      if (b.resetAt <= now) generalBuckets.delete(k);
    }
    for (const [k, b] of contentBuckets.entries()) {
      if (b.resetAt <= now) contentBuckets.delete(k);
    }
  }, 60_000);
  cleanupTimer.unref();

  const checkBucket = (
    map: Map<string, RateBucket>,
    ip: string,
    limit: number,
    now: number
  ): { allowed: boolean; retryAfterSec: number } => {
    const existing = map.get(ip);
    if (!existing || existing.resetAt <= now) {
      map.set(ip, { count: 1, resetAt: now + WINDOW_MS });
      return { allowed: true, retryAfterSec: 0 };
    }
    existing.count += 1;
    if (existing.count > limit) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    }
    return { allowed: true, retryAfterSec: 0 };
  };

  // Global X-Robots-Tag anti-AI header across pages, assets, and API responses
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noai, noimageai');
    } else {
      res.setHeader('X-Robots-Tag', 'noai, noimageai');
    }
    next();
  });

  // Guard /api/* against obvious AI-training scrapers and abnormal automated request bursts
  app.use('/api', (req, res, next) => {
    if (req.method === 'OPTIONS' || req.path === '/health') {
      next();
      return;
    }

    const ua = String(req.headers['user-agent'] || '');
    if (ua && AI_SCRAPER_UA_RE.test(ua)) {
      res.status(403).json({ ok: false, error: 'Automated scraping is not permitted.' });
      return;
    }

    const ip = resolveClientIp(req);
    const now = Date.now();

    if (req.path.startsWith('/content/')) {
      const contentCheck = checkBucket(contentBuckets, ip, CONTENT_DRAW_LIMIT, now);
      if (!contentCheck.allowed) {
        res.setHeader('Retry-After', String(contentCheck.retryAfterSec));
        res.status(429).json({
          ok: false,
          error: 'Too many round requests — please wait a moment.',
        });
        return;
      }
    }

    const generalCheck = checkBucket(generalBuckets, ip, GENERAL_API_LIMIT, now);
    if (!generalCheck.allowed) {
      res.setHeader('Retry-After', String(generalCheck.retryAfterSec));
      res.status(429).json({
        ok: false,
        error: 'Rate limit exceeded — please try again shortly.',
      });
      return;
    }

    next();
  });
}

function sanitizeStringArray(raw: unknown, maxItems = 500, maxLen = 80): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= maxItems) break;
    if (typeof item === 'string') {
      const trimmed = item.trim().slice(0, maxLen);
      if (trimmed) out.push(trimmed);
    }
  }
  return out;
}

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const VALID_POINTLESS_KINDS = new Set<RoundKind>(['OPEN', 'BOARD', 'HEAD_TO_HEAD', 'FINAL']);

/**
 * Server-side per-round content endpoints for Pointless & Survey Feud.
 * Keeps ~660KB of hand-crafted question & answer banks strictly on the server
 * while reducing initial client bundle size and maintaining instant local gameplay.
 */
export function mountProtectedContentRoutes(app: express.Express): void {
  // ---- POINTLESS ----
  app.get('/api/content/pointless/meta', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      ok: true,
      totalCount: POINTLESS_QUESTION_BANK.length,
      categories: [...POINTLESS_CATEGORIES],
    });
  });

  app.post('/api/content/pointless/draw', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rawKind = String(body.kind || 'OPEN').trim() as RoundKind;
    const kind: RoundKind = VALID_POINTLESS_KINDS.has(rawKind) ? rawKind : 'OPEN';
    const excludeSet = new Set(sanitizeStringArray(body.excludeIds, 600, 80));
    const recentIds = sanitizeStringArray(body.recentIds, 64, 80);
    const recentSet = new Set(recentIds);
    const selectedCategories = sanitizeStringArray(body.selectedCategories, 32, 60);
    const catSet = new Set(selectedCategories);

    const allOfKind = POINTLESS_QUESTION_BANK.filter((q) => q.kind === kind);
    const catPool =
      catSet.size > 0
        ? allOfKind.filter((q) => catSet.has(q.category))
        : allOfKind;
    const effectivePool = catPool.length > 0 ? catPool : allOfKind;

    // Prefer questions neither played this session (excludeSet) nor recently played (recentSet)
    let candidates = effectivePool.filter((q) => !excludeSet.has(q.id) && !recentSet.has(q.id));
    if (candidates.length === 0) {
      candidates = effectivePool.filter((q) => !excludeSet.has(q.id));
    }
    if (candidates.length === 0) {
      candidates = effectivePool.filter((q) => !recentSet.has(q.id));
    }
    if (candidates.length === 0) {
      candidates = effectivePool;
    }

    const picked: PointlessQuestion =
      candidates[Math.floor(Math.random() * candidates.length)] || POINTLESS_QUESTION_BANK[0];

    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, question: picked });
  });

  app.post('/api/content/pointless/final-choices', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const excludeSet = new Set(sanitizeStringArray(body.excludeIds, 600, 80));
    const recentSet = new Set(sanitizeStringArray(body.recentIds, 64, 80));
    const selectedCategories = sanitizeStringArray(body.selectedCategories, 32, 60);
    const catSet = new Set(selectedCategories);

    const allFinals = POINTLESS_QUESTION_BANK.filter((q) => q.kind === 'FINAL');
    const shuffled = fisherYatesShuffle(allFinals);

    // Prioritize unseen + matching category, then fallback smoothly to ensure 3 distinct choices
    const tier1 = shuffled.filter(
      (q) => !excludeSet.has(q.id) && !recentSet.has(q.id) && (catSet.size === 0 || catSet.has(q.category))
    );
    const tier2 = shuffled.filter(
      (q) => !excludeSet.has(q.id) && (catSet.size === 0 || catSet.has(q.category))
    );
    const tier3 = shuffled.filter((q) => !excludeSet.has(q.id));
    const orderedCandidates = [...tier1, ...tier2, ...tier3, ...shuffled];

    const chosen: PointlessQuestion[] = [];
    const chosenIds = new Set<string>();
    const usedCats = new Set<string>();

    // Pass 1: pick 3 from distinct categories
    for (const q of orderedCandidates) {
      if (chosen.length >= 3) break;
      if (chosenIds.has(q.id) || usedCats.has(q.category)) continue;
      chosen.push(q);
      chosenIds.add(q.id);
      usedCats.add(q.category);
    }
    // Pass 2: top up to 3 if category filter narrowed options
    for (const q of orderedCandidates) {
      if (chosen.length >= 3) break;
      if (chosenIds.has(q.id)) continue;
      chosen.push(q);
      chosenIds.add(q.id);
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, choices: chosen });
  });

  // ---- SURVEY FEUD ----
  app.get('/api/content/feud/meta', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      ok: true,
      totalCount: FEUD_QUESTION_BANK.length,
      mainCount: FEUD_MAIN_QUESTIONS.length,
      finalCount: FEUD_FINAL_QUESTIONS.length,
      categories: FEUD_MAIN_CATEGORIES,
    });
  });

  app.post('/api/content/feud/draw', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const type: 'main' | 'final' = body.type === 'final' ? 'final' : 'main';
    const selectedCategories = sanitizeStringArray(body.selectedCategories, 100, 80);
    const usedCategories = new Set(sanitizeStringArray(body.usedCategories, 150, 80));
    const usedQuestionIds = new Set(sanitizeStringArray(body.usedQuestionIds, 800, 80));
    const lastCategory =
      typeof body.lastCategory === 'string' && body.lastCategory.trim()
        ? body.lastCategory.trim().slice(0, 80)
        : null;

    const pool: SurveyQuestion[] =
      type === 'final'
        ? getFinalQuestionsByCategories(selectedCategories)
        : getMainQuestionsByCategories(selectedCategories);

    const byCategory = new Map<string, SurveyQuestion[]>();
    for (const q of pool) {
      const list = byCategory.get(q.category) ?? [];
      list.push(q);
      byCategory.set(q.category, list);
    }

    const allCategories = Array.from(byCategory.keys());
    let unusedCategories = allCategories.filter((cat) => !usedCategories.has(cat));
    if (unusedCategories.length === 0) {
      for (const cat of allCategories) usedCategories.delete(cat);
      unusedCategories = [...allCategories];
    }

    let candidateCategories = unusedCategories;
    if (lastCategory && candidateCategories.length > 1) {
      const withoutLast = candidateCategories.filter((cat) => cat !== lastCategory);
      if (withoutLast.length > 0) candidateCategories = withoutLast;
    }

    const chosenCategory =
      candidateCategories[Math.floor(Math.random() * candidateCategories.length)];
    const categoryQuestions = byCategory.get(chosenCategory) ?? pool;

    let unusedQuestions = categoryQuestions.filter((q) => !usedQuestionIds.has(q.id));
    if (unusedQuestions.length === 0) {
      for (const q of categoryQuestions) usedQuestionIds.delete(q.id);
      unusedQuestions = [...categoryQuestions];
    }

    const chosenQuestion: SurveyQuestion =
      unusedQuestions[Math.floor(Math.random() * unusedQuestions.length)] || pool[0];

    usedCategories.add(chosenCategory);
    usedQuestionIds.add(chosenQuestion.id);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      question: chosenQuestion,
      usedCategories: Array.from(usedCategories),
      usedQuestionIds: Array.from(usedQuestionIds),
    });
  });
}
