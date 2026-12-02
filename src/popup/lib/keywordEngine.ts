import { CONCRETE_STYLE_IDS } from '../data/presets.ts';
import type {
  ActivePopup,
  ChatMessage,
  ConcreteDesignStyleId,
  DesignStyleId,
  KeywordRule,
  OverlaySettings,
  SpawnZone,
} from '../types/overlay.ts';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchSingleTerm(
  text: string,
  term: string,
  exactWord: boolean,
  caseSensitive: boolean
): boolean {
  const cleanTerm = term.trim();
  if (!cleanTerm) return false;
  const flags = caseSensitive ? '' : 'i';
  if (exactWord) {
    const pattern = new RegExp(
      `(^|[^\\p{L}\\p{N}_])${escapeRegex(cleanTerm)}(?=$|[^\\p{L}\\p{N}_])`,
      `${flags}u`
    );
    return pattern.test(text);
  }
  if (caseSensitive) {
    return text.includes(cleanTerm);
  }
  return text.toLowerCase().includes(cleanTerm.toLowerCase());
}

export interface EngineMatchResult {
  rule: KeywordRule;
  displayText: string;
  isCombo: boolean;
  comboCount?: number;
}

export class KeywordEngine {
  private lastTriggeredAt = new Map<string, number>();
  private burstTimestamps = new Map<string, number[]>();
  private recentPositions: Array<{ x: number; y: number }> = [];
  private lastRandomStyle: ConcreteDesignStyleId | null = null;

  reset() {
    this.lastTriggeredAt.clear();
    this.burstTimestamps.clear();
    this.recentPositions = [];
  }

  evaluateMessage(
    message: ChatMessage,
    rules: KeywordRule[],
    now = Date.now()
  ): EngineMatchResult | null {
    const enabledRules = rules.filter(
      (r) => r.enabled && r.terms.some((t) => t.trim().length > 0)
    );
    // Prioritize combo-all and combo-burst rules ahead of single keywords so rich combos shine
    const ordered = [
      ...enabledRules.filter((r) => r.kind === 'combo-all'),
      ...enabledRules.filter((r) => r.kind === 'combo-burst'),
      ...enabledRules.filter((r) => r.kind === 'keyword'),
    ];

    for (const rule of ordered) {
      const terms = rule.terms.map((t) => t.trim()).filter(Boolean);
      if (terms.length === 0) continue;

      const lastTime = this.lastTriggeredAt.get(rule.id) ?? 0;
      const cooldownMs = Math.max(0, rule.cooldownSec) * 1000;

      if (rule.kind === 'combo-all') {
        const allMatched = terms.every((term) =>
          matchSingleTerm(message.text, term, rule.exactWord, rule.caseSensitive)
        );
        if (allMatched && now - lastTime >= cooldownMs) {
          this.lastTriggeredAt.set(rule.id, now);
          return {
            rule,
            displayText: rule.displayText.trim() || terms.join(' + ').toUpperCase(),
            isCombo: true,
            comboCount: terms.length,
          };
        }
      } else if (rule.kind === 'combo-burst') {
        const anyMatched = terms.some((term) =>
          matchSingleTerm(message.text, term, rule.exactWord, rule.caseSensitive)
        );
        if (anyMatched) {
          const windowMs = Math.max(2, rule.burstWindowSec ?? 10) * 1000;
          const threshold = Math.max(2, rule.burstCount ?? 3);
          const prev = (this.burstTimestamps.get(rule.id) ?? []).filter(
            (ts) => now - ts <= windowMs
          );
          prev.push(now);
          this.burstTimestamps.set(rule.id, prev);

          if (prev.length >= threshold && now - lastTime >= cooldownMs) {
            this.lastTriggeredAt.set(rule.id, now);
            return {
              rule,
              displayText: rule.displayText.trim() || terms[0].toUpperCase(),
              isCombo: true,
              comboCount: prev.length,
            };
          }
        }
      } else {
        const matchedTerm = terms.find((term) =>
          matchSingleTerm(message.text, term, rule.exactWord, rule.caseSensitive)
        );
        if (matchedTerm && now - lastTime >= cooldownMs) {
          this.lastTriggeredAt.set(rule.id, now);
          return {
            rule,
            displayText: rule.displayText.trim() || matchedTerm.toUpperCase(),
            isCombo: false,
          };
        }
      }
    }

    return null;
  }

  pickCoordinates(zone: SpawnZone): { xPercent: number; yPercent: number } {
    if (zone === 'center-stage') {
      return { xPercent: 50, yPercent: 50 };
    }

    const sample = (): { x: number; y: number } => {
      switch (zone) {
        case 'tiktok-safe':
          // Avoids top TikTok creator bar, bottom comment stream, and right-side action rail
          return {
            x: 24 + Math.random() * 48,
            y: 23 + Math.random() * 34,
          };
        case 'bottom-third':
          return {
            x: 22 + Math.random() * 54,
            y: 66 + Math.random() * 14,
          };
        case 'top-banner':
          return {
            x: 24 + Math.random() * 50,
            y: 18 + Math.random() * 12,
          };
        case 'safe-random':
        default:
          return {
            x: 20 + Math.random() * 58,
            y: 20 + Math.random() * 56,
          };
      }
    };

    // Pick candidate farthest from recent active spawns to minimize overlapping clutter
    let best = sample();
    let bestScore = -1;
    for (let i = 0; i < 8; i++) {
      const candidate = sample();
      const minDist = this.recentPositions.reduce((min, pos) => {
        const dx = candidate.x - pos.x;
        const dy = candidate.y - pos.y;
        return Math.min(min, Math.hypot(dx, dy));
      }, 999);
      if (minDist > bestScore) {
        bestScore = minDist;
        best = candidate;
      }
    }

    this.recentPositions.push(best);
    if (this.recentPositions.length > 5) {
      this.recentPositions.shift();
    }

    return {
      xPercent: Math.round(best.x * 10) / 10,
      yPercent: Math.round(best.y * 10) / 10,
    };
  }

  private resolveStyle(requested: DesignStyleId): ConcreteDesignStyleId {
    if (requested !== 'random') {
      return requested;
    }
    const pool = CONCRETE_STYLE_IDS.filter((id) => id !== this.lastRandomStyle);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? CONCRETE_STYLE_IDS[0];
    this.lastRandomStyle = chosen;
    return chosen;
  }

  createPopup(
    match: EngineMatchResult,
    message: ChatMessage,
    settings: OverlaySettings,
    now = Date.now()
  ): ActivePopup {
    const coords = this.pickCoordinates(settings.spawnZone);
    const variance = settings.rotationVariance;
    const tiltDeg =
      variance > 0
        ? Math.round((Math.random() * 2 - 1) * variance * 10) / 10
        : 0;
    const requestedStyle = match.rule.styleOverride ?? settings.style;
    const resolvedStyle = this.resolveStyle(requestedStyle);

    return {
      id: `pop-${now}-${Math.random().toString(36).slice(2, 7)}`,
      ruleId: match.rule.id,
      text: match.displayText,
      sublabel: match.rule.sublabel,
      username: message.username,
      userColor: message.color,
      messageExcerpt: message.text.slice(0, 72),
      style: resolvedStyle,
      colorTheme: match.rule.colorOverride ?? settings.colorTheme,
      animation: settings.animation,
      isCombo: match.isCombo,
      comboCount: match.comboCount,
      emphasis: match.rule.emphasis ?? 1,
      xPercent: coords.xPercent,
      yPercent: coords.yPercent,
      tiltDeg,
      createdAt: now,
      expiresAt: now + Math.max(1.2, settings.durationSec) * 1000,
    };
  }
}
