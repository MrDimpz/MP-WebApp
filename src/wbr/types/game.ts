export type GamePhase =
  | 'LOBBY'
  | 'WAVE_INTRO'
  | 'ACTIVE_WAVE'
  | 'LAG_GRACE'
  | 'ELIMINATION'
  | 'MEMORIAL'
  | 'VICTORY';

export type GameMode = 'BATTLE' | 'RACE';

export type PromptTier = 1 | 2 | 3 | 4;

export type PromptRuleType =
  | 'CONTAINS'
  | 'CONTAINS_MIN_LENGTH'
  | 'STARTS_WITH'
  | 'ENDS_WITH'
  | 'EXACT_LENGTH'
  | 'LENGTH_RANGE'
  | 'EVEN_LENGTH'
  | 'ODD_LENGTH'
  | 'LENGTH_MULTIPLE'
  | 'MIN_LENGTH'
  | 'MAX_LENGTH'
  | 'MIN_LENGTH_STARTS'
  | 'MIN_LENGTH_VOWELS'
  | 'MIN_LENGTH_CONSONANTS'
  | 'EXACT_LENGTH_STARTS'
  | 'EXACT_LENGTH_ENDS'
  | 'EXACT_LENGTH_VOWELS'
  | 'EXACT_LENGTH_CONSONANTS'
  | 'EXACT_LENGTH_MIN_VOWELS'
  | 'EXACT_LENGTH_DOUBLE'
  | 'EXACT_LENGTH_NO_LETTER'
  | 'EXACT_LENGTH_CONTAINS'
  | 'NO_LETTER'
  | 'NO_TWO_LETTERS'
  | 'NO_THREE_LETTERS'
  | 'ENDS_WITH_MIN_LENGTH'
  | 'STARTS_AND_ENDS'
  | 'STARTS_WITH_NO_LETTER'
  | 'CONTAINS_ANY'
  | 'CONTAINS_BOTH'
  | 'CONTAINS_ALL_THREE'
  | 'CONTAINS_WITH_VOWELS'
  | 'LETTER_BEFORE_LETTER'
  | 'DOUBLE_LETTERS'
  | 'TWO_DOUBLE_LETTERS'
  | 'DOUBLE_CONSONANT'
  | 'DOUBLE_VOWEL'
  | 'SAME_START_END'
  | 'MIN_LENGTH_NO_LETTER'
  | 'PALINDROME_OR_MIN_LENGTH'
  | 'MIN_VOWELS'
  | 'EXACT_VOWELS'
  | 'DISTINCT_VOWELS'
  | 'SINGLE_VOWEL_TYPE'
  | 'CONSECUTIVE_VOWELS'
  | 'NO_CONSECUTIVE_VOWELS'
  | 'STARTS_VOWEL'
  | 'ENDS_VOWEL'
  | 'STARTS_AND_ENDS_VOWEL'
  | 'MORE_VOWELS_THAN_CONSONANTS'
  | 'EQUAL_VOWELS_CONSONANTS'
  | 'CONSONANTS_MINUS_VOWELS_MIN'
  | 'STARTS_TWO_CONSONANTS'
  | 'ENDS_TWO_CONSONANTS'
  | 'STARTS_AND_ENDS_CONSONANT'
  | 'CONSONANT_CLUSTER'
  | 'NO_CONSECUTIVE_CONSONANTS'
  | 'ALTERNATING_VC'
  | 'MIN_CONSONANTS'
  | 'EXACT_CONSONANTS'
  | 'UNIQUE_LETTERS'
  | 'EXACT_DISTINCT_LETTERS'
  | 'MIN_DISTINCT_LETTERS'
  | 'REPEATED_LETTER_MIN'
  | 'EXACT_REPEATED_LETTERS'
  | 'REPEATED_SPECIFIC_LETTER'
  | 'SECOND_LETTER'
  | 'THIRD_LETTER'
  | 'SECOND_TO_LAST_LETTER'
  | 'MIDDLE_LETTER'
  | 'ALPHABETICAL_PAIR'
  | 'FIRST_HALF_ALPHABET'
  | 'SECOND_HALF_ALPHABET'
  | 'TOP_KEYBOARD_ROW'
  | 'SCRABBLE_SCORE_MIN'
  | 'SCRABBLE_SCORE_RANGE';

export type PromptCategoryGroup =
  | 'SUBSTRING'
  | 'AFFIX'
  | 'LENGTH'
  | 'FORBIDDEN'
  | 'VOWELS'
  | 'CONSONANTS'
  | 'STRUCTURE'
  | 'LETTER_COMBO'
  | 'RARE_LETTERS'
  | 'SPECIAL'
  | 'COMPOUND';

export type GlobalWordCategory =
  | 'ALL'
  | 'ANIMALS_NATURE'
  | 'FOOD_DRINK'
  | 'TECH_GAMING'
  | 'ACTIONS'
  | 'COUNTRIES_PLACES'
  | 'SPORTS_FITNESS'
  | 'MOVIES_TV'
  | 'MUSIC_ARTS'
  | 'SCIENCE_SPACE'
  | 'BODY_HEALTH'
  | 'FASHION_CLOTHES'
  | 'HOME_OBJECTS'
  | 'JOBS_PEOPLE'
  | 'FANTASY_MYTH'
  | 'VEHICLES_TRAVEL';

export interface PromptRule {
  id: string;
  tier: PromptTier;
  type: PromptRuleType;
  categoryGroup: PromptCategoryGroup;
  label: string;
  sublabel?: string;
  highlightToken?: string;
  param?: string;
  param2?: string;
  param3?: string;
  minLength?: number;
  maxLength?: number;
  exactLength?: number;
  count?: number;
}

export type HatCosmeticId =
  | 'none'
  | 'neon_crown'
  | 'cyber_horns'
  | 'wizard_hat'
  | 'arcade_cap'
  | 'plasma_halo'
  | 'streamer_headset'
  | 'pixel_visor'
  | 'party_hat'
  | 'cat_ears'
  | 'beanie'
  | 'chef_toque'
  | 'pirate_hat'
  | 'top_hat'
  | 'viking_helm'
  | 'cowboy_hat'
  | 'astro_helmet'
  | 'samurai_kabuto'
  | 'propeller_cap'
  | 'frog_hat'
  | 'santa_hat'
  | 'bucket_hat'
  | 'grad_cap'
  | 'jester_hat'
  | 'sombrero'
  | 'detective_hat'
  | 'flower_crown'
  | 'pharaoh_nemes'
  | 'unicorn_horn'
  | 'devil_set'
  | 'flaming_crown'
  | 'angel_wings'
  | 'ufo_beam'
  | 'orbiting_stars'
  | 'thunder_cloud'
  | 'halo_horns'
  | 'fairy_wings'
  | 'bikini'
  | 'cyber_cat_ears'
  | 'dragon_horns'
  | 'cosmic_ring'
  | 'phoenix_crest';

export type TrailCosmeticId =
  | 'none'
  | 'neon_comet'
  | 'blaze_fire'
  | 'prism_ribbon'
  | 'glitch_pixels'
  | 'royal_stardust'
  | 'bubble_pop'
  | 'cherry_petals'
  | 'frost_crystals'
  | 'toxic_slime'
  | 'fart_cloud'
  | 'electric_arcs'
  | 'galaxy_nebula'
  | 'double_helix'
  | 'unicorn_rainbow'
  | 'devil_flames'
  | 'butterfly_swarm'
  | 'orbit_rings'
  | 'music_waves'
  | 'heart_ribbon'
  | 'phoenix_feathers'
  | 'meteor_shower'
  | 'portal_sparks';

export type ElimEffectId =
  | 'classic_sparks'
  | 'pixel_shatter'
  | 'void_implosion'
  | 'party_confetti'
  | 'lightning_bolt'
  | 'plasma_supernova'
  | 'heart_burst'
  | 'frost_shatter'
  | 'sakura_storm'
  | 'matrix_rain'
  | 'cosmic_firework'
  | 'ghost_ascend'
  | 'rainbow_prism'
  | 'dragon_breath'
  | 'black_hole';

export type TombstoneCosmeticId =
  | 'classic_stone'
  | 'mossy_slab'
  | 'wooden_cross'
  | 'celtic_cross'
  | 'pixel_grave'
  | 'pirate_anchor'
  | 'viking_runestone'
  | 'cherry_shrine'
  | 'sword_in_stone'
  | 'skull_shrine'
  | 'pharaoh_obelisk'
  | 'crystal_spire'
  | 'neon_holo'
  | 'cyber_terminal'
  | 'lava_obsidian'
  | 'angel_statue'
  | 'gold_monument'
  | 'royal_throne'
  | 'ufo_beam_grave'
  | 'dragon_totem'
  | 'diamond_trophy';

export interface PlayerLoadout {
  hat: HatCosmeticId;
  trail: TrailCosmeticId;
  elimEffect: ElimEffectId;
  tombstone?: TombstoneCosmeticId;
}

export type CosmeticCategory = 'hat' | 'trail' | 'elimEffect' | 'tombstone';

export interface CosmeticItem {
  id: HatCosmeticId | TrailCosmeticId | ElimEffectId | TombstoneCosmeticId;
  category: CosmeticCategory;
  name: string;
  description: string;
  price: number;
  accentColor: string;
  rarity: 'FREE' | 'RARE' | 'EPIC' | 'LEGENDARY';
  animated?: boolean;
}

export interface CustomGameRules {
  gameMode: GameMode;
  raceElimPercent: number;
  lobbyDurationSec: number;
  baseWaveDurationSec: number;
  waveDecaySec: number;
  minWaveDurationSec: number;
  maxPlayers: number;
  allowWave1LateJoin: boolean;
  bannedLetters: string[];
  enabledRuleGroups: Record<PromptCategoryGroup, boolean>;
  globalCategory: GlobalWordCategory;
}

export interface Player {
  id: string;
  username: string;
  tiktokHandle?: string;
  avatarUrl?: string;
  color: string;
  accentColor: string;
  initials: string;
  alive: boolean;
  safe: boolean;
  lastWord?: string;
  lastWordTimestamp?: number;
  eliminatedAt?: number;
  eliminatedWave?: number;
  raceDistance?: number;
  raceTotalDistance?: number;
  raceBestWord?: string;
  raceWordsCount?: number;
  isBot?: boolean;
  loadout: PlayerLoadout;
}

export interface HallOfFameEntry {
  username: string;
  avatarUrl?: string;
  color: string;
  initials: string;
  wins: number;
}

export interface ChatMessagePayload {
  username: string;
  nickname?: string;
  handle?: string;
  avatarUrl?: string;
  comment: string;
  isBot?: boolean;
}

export interface IncomingChatLog {
  id: string;
  username: string;
  comment: string;
  result: 'JOINED' | 'SAFE' | 'TAKEN' | 'INVALID' | 'BANNED' | 'IGNORED';
  timestamp: number;
}

export type WsConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

export interface ArenaFeedbackEvent {
  type:
    | 'JOIN'
    | 'SAFE'
    | 'RACE_CLIMB'
    | 'TAKEN'
    | 'INVALID'
    | 'BANNED'
    | 'BATTLE'
    | 'RACE_ELIM'
    | 'ELIMINATE'
    | 'REVIVE'
    | 'VICTORY';
  playerId?: string;
  playerIds?: string[];
  text?: string;
  distanceDelta?: number;
  timestamp: number;
}

export interface WordFlashEvent {
  id: string;
  slot: number;
  word: string;
  username: string;
  avatarUrl?: string;
  color: string;
  distanceDelta?: number;
  timestamp: number;
}
