export type ConcreteDesignStyleId =
  | 'bold'
  | 'graffiti'
  | 'comic'
  | 'chrome'
  | 'sticker'
  | 'minimal';

export type DesignStyleId = 'random' | ConcreteDesignStyleId;

export type AnimationPreset =
  | 'slam'
  | 'spring'
  | 'float'
  | 'glitch'
  | 'peel';

export type SpawnZone =
  | 'tiktok-safe'
  | 'safe-random'
  | 'top-banner'
  | 'center-stage'
  | 'bottom-third';

export type CanvasOrientation = 'portrait' | 'landscape';

export type ColorThemeId =
  | 'vermilion'
  | 'acid-lime'
  | 'solar-gold'
  | 'cobalt'
  | 'hot-coral'
  | 'monochrome';

export type RuleKind = 'keyword' | 'combo-all' | 'combo-burst';

export interface KeywordRule {
  id: string;
  kind: RuleKind;
  /** One or more terms. For 'keyword', matches any term (aliases). For 'combo-all', message must contain all terms. For 'combo-burst', matches any term repeatedly across chat. */
  terms: string[];
  /** Text rendered on screen. If empty, renders the matched phrase or joined terms. */
  displayText: string;
  /** Optional small subtitle / kicker shown under or beside the popup */
  sublabel?: string;
  enabled: boolean;
  exactWord: boolean;
  caseSensitive: boolean;
  /** Cooldown in seconds between triggers of this rule */
  cooldownSec: number;
  /** Only for 'combo-burst': number of mentions required within burstWindowSec */
  burstCount?: number;
  /** Only for 'combo-burst': rolling window in seconds */
  burstWindowSec?: number;
  /** Optional style override; undefined inherits global overlay style */
  styleOverride?: DesignStyleId;
  /** Optional color override; undefined inherits global color theme */
  colorOverride?: ColorThemeId;
  /** Emphasis scale multiplier (0.85 to 1.45) */
  emphasis: number;
  /** Runtime count of triggers in current session */
  hitCount?: number;
}

export interface OverlaySettings {
  style: DesignStyleId;
  colorTheme: ColorThemeId;
  animation: AnimationPreset;
  spawnZone: SpawnZone;
  orientation: CanvasOrientation;
  durationSec: number;
  scale: number;
  maxOnScreen: number;
  showUsername: boolean;
  showComboBadge: boolean;
  showExcerpt: boolean;
  soundEnabled: boolean;
  rotationVariance: number;
}

export interface ChatConnectionConfig {
  tiktokUsername: string;
  includeGifts: boolean;
  autoConnect: boolean;
}

export type ChatConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface ChatMessage {
  id: string;
  username: string;
  text: string;
  color: string;
  timestamp: number;
  source: 'tiktok' | 'gift' | 'test';
  matchedRuleId?: string;
  matchedLabel?: string;
}

export interface ActivePopup {
  id: string;
  ruleId: string;
  text: string;
  sublabel?: string;
  username: string;
  userColor: string;
  messageExcerpt: string;
  style: ConcreteDesignStyleId;
  colorTheme: ColorThemeId;
  animation: AnimationPreset;
  isCombo: boolean;
  comboCount?: number;
  emphasis: number;
  xPercent: number;
  yPercent: number;
  tiltDeg: number;
  createdAt: number;
  expiresAt: number;
}

export interface ColorThemeSpec {
  id: ColorThemeId;
  name: string;
  primary: string;
  secondary: string;
  ink: string;
  stroke: string;
  glow: string;
}

export interface DesignStyleSpec {
  id: DesignStyleId;
  name: string;
  shortDesc: string;
  sampleWord: string;
  defaultAnimation: AnimationPreset;
}

export interface StarterPack {
  id: string;
  name: string;
  description: string;
  defaultStyle: DesignStyleId;
  defaultColor: ColorThemeId;
  rules: KeywordRule[];
}
