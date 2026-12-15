import { getDictionaryForCategory } from '../data/dictionary';
import {
  CustomGameRules,
  PromptRule,
  PromptTier,
} from '../types/game';

export const DEFAULT_CUSTOM_RULES: CustomGameRules = {
  gameMode: 'BATTLE',
  raceElimPercent: 30,
  lobbyDurationSec: 50,
  baseWaveDurationSec: 40,
  waveDecaySec: 2.5,
  minWaveDurationSec: 10,
  maxPlayers: 100,
  allowWave1LateJoin: true,
  bannedLetters: [],
  enabledRuleGroups: {
    SUBSTRING: true,
    AFFIX: true,
    LENGTH: true,
    FORBIDDEN: true,
    VOWELS: true,
    CONSONANTS: true,
    STRUCTURE: true,
    LETTER_COMBO: true,
    RARE_LETTERS: true,
    SPECIAL: true,
    COMPOUND: true,
  },
  globalCategory: 'ALL',
};

export const ALL_PROMPT_RULES: PromptRule[] = [
  // ===================== TIER 1 (Waves 1–2: Easy / Fast) =====================
  {
    id: 't1_contains_er',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "ER"',
    sublabel: 'Any valid word with ER',
    highlightToken: 'ER',
    param: 'ER',
  },
  {
    id: 't1_contains_an',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "AN"',
    sublabel: 'Any valid word with AN',
    highlightToken: 'AN',
    param: 'AN',
  },
  {
    id: 't1_contains_in',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "IN"',
    sublabel: 'Any valid word with IN',
    highlightToken: 'IN',
    param: 'IN',
  },
  {
    id: 't1_contains_st',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "ST"',
    sublabel: 'Any valid word with ST',
    highlightToken: 'ST',
    param: 'ST',
  },
  {
    id: 't1_contains_on',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "ON"',
    sublabel: 'Any valid word with ON',
    highlightToken: 'ON',
    param: 'ON',
  },
  {
    id: 't1_contains_ar',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "AR"',
    sublabel: 'Any valid word with AR',
    highlightToken: 'AR',
    param: 'AR',
  },
  {
    id: 't1_starts_b',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "B"',
    sublabel: 'First letter must be B',
    highlightToken: 'B',
    param: 'B',
  },
  {
    id: 't1_starts_s',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "S"',
    sublabel: 'First letter must be S',
    highlightToken: 'S',
    param: 'S',
  },
  {
    id: 't1_starts_t',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "T"',
    sublabel: 'First letter must be T',
    highlightToken: 'T',
    param: 'T',
  },
  {
    id: 't1_starts_m',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "M"',
    sublabel: 'First letter must be M',
    highlightToken: 'M',
    param: 'M',
  },
  {
    id: 't1_starts_p',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "P"',
    sublabel: 'First letter must be P',
    highlightToken: 'P',
    param: 'P',
  },
  {
    id: 't1_ends_ed',
    tier: 1,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ED"',
    sublabel: 'Must end in ED',
    highlightToken: 'ED',
    param: 'ED',
  },
  {
    id: 't1_ends_ly',
    tier: 1,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "LY"',
    sublabel: 'Must end in LY',
    highlightToken: 'LY',
    param: 'LY',
  },
  {
    id: 't1_ends_er',
    tier: 1,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ER"',
    sublabel: 'Must end in ER',
    highlightToken: 'ER',
    param: 'ER',
  },
  {
    id: 't1_exact_4',
    tier: 1,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '4 LETTERS EXACTLY',
    sublabel: 'Exactly 4 letters long',
    highlightToken: '4',
    exactLength: 4,
  },
  {
    id: 't1_short_3_4',
    tier: 1,
    type: 'MAX_LENGTH',
    categoryGroup: 'LENGTH',
    label: 'SHORT WORD (3–4 LETTERS)',
    sublabel: 'Maximum 4 letters allowed',
    highlightToken: '3–4',
    maxLength: 4,
  },
  {
    id: 't1_starts_vowel',
    tier: 1,
    type: 'STARTS_VOWEL',
    categoryGroup: 'VOWELS',
    label: 'STARTS WITH A VOWEL',
    sublabel: 'First letter must be A, E, I, O, or U',
    highlightToken: 'AEIOU',
    minLength: 4,
  },
  {
    id: 't1_ends_vowel',
    tier: 1,
    type: 'ENDS_VOWEL',
    categoryGroup: 'VOWELS',
    label: 'ENDS WITH A VOWEL',
    sublabel: 'Last letter must be A, E, I, O, or U',
    highlightToken: 'AEIOU',
    minLength: 4,
  },
  {
    id: 't1_consecutive_vowels',
    tier: 1,
    type: 'CONSECUTIVE_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'TWO VOWELS TOGETHER',
    sublabel: 'Two vowels side by side anywhere',
    highlightToken: 'VV',
  },
  {
    id: 't1_starts_two_consonants',
    tier: 1,
    type: 'STARTS_TWO_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'STARTS WITH 2 CONSONANTS',
    sublabel: 'First two letters must be consonants',
    highlightToken: 'CC···',
    minLength: 4,
  },
  {
    id: 't1_second_letter_a',
    tier: 1,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "A"',
    sublabel: 'Second letter of the word must be A',
    highlightToken: '_A···',
    param: 'A',
    minLength: 4,
  },
  {
    id: 't1_second_letter_o',
    tier: 1,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "O"',
    sublabel: 'Second letter of the word must be O',
    highlightToken: '_O···',
    param: 'O',
    minLength: 4,
  },
  {
    id: 't1_contains_both_r_t',
    tier: 1,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "R" & "T"',
    sublabel: 'Must include both R and T anywhere',
    highlightToken: 'R + T',
    param: 'R',
    param2: 'T',
  },
  {
    id: 't1_contains_both_s_n',
    tier: 1,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "S" & "N"',
    sublabel: 'Must include both S and N anywhere',
    highlightToken: 'S + N',
    param: 'S',
    param2: 'N',
  },
  {
    id: 't1_contains_b_or_p',
    tier: 1,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "B" OR "P"',
    sublabel: 'Must contain at least one B or P',
    highlightToken: 'B / P',
    param: 'B',
    param2: 'P',
  },
  // --- Tier 1 Extensions & New Rules ---
  {
    id: 't1_contains_or',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "OR"',
    sublabel: 'Any valid word with OR',
    highlightToken: 'OR',
    param: 'OR',
  },
  {
    id: 't1_contains_al',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "AL"',
    sublabel: 'Any valid word with AL',
    highlightToken: 'AL',
    param: 'AL',
  },
  {
    id: 't1_contains_en',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "EN"',
    sublabel: 'Any valid word with EN',
    highlightToken: 'EN',
    param: 'EN',
  },
  {
    id: 't1_contains_ea',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "EA"',
    sublabel: 'Any valid word with EA',
    highlightToken: 'EA',
    param: 'EA',
  },
  {
    id: 't1_contains_ou',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "OU"',
    sublabel: 'Any valid word with OU',
    highlightToken: 'OU',
    param: 'OU',
  },
  {
    id: 't1_contains_at',
    tier: 1,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "AT"',
    sublabel: 'Any valid word with AT',
    highlightToken: 'AT',
    param: 'AT',
  },
  {
    id: 't1_starts_a',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "A"',
    sublabel: 'First letter must be A',
    highlightToken: 'A',
    param: 'A',
  },
  {
    id: 't1_starts_c',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "C"',
    sublabel: 'First letter must be C',
    highlightToken: 'C',
    param: 'C',
  },
  {
    id: 't1_starts_d',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "D"',
    sublabel: 'First letter must be D',
    highlightToken: 'D',
    param: 'D',
  },
  {
    id: 't1_starts_f',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "F"',
    sublabel: 'First letter must be F',
    highlightToken: 'F',
    param: 'F',
  },
  {
    id: 't1_starts_g',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "G"',
    sublabel: 'First letter must be G',
    highlightToken: 'G',
    param: 'G',
  },
  {
    id: 't1_starts_h',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "H"',
    sublabel: 'First letter must be H',
    highlightToken: 'H',
    param: 'H',
  },
  {
    id: 't1_starts_l',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "L"',
    sublabel: 'First letter must be L',
    highlightToken: 'L',
    param: 'L',
  },
  {
    id: 't1_starts_r',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "R"',
    sublabel: 'First letter must be R',
    highlightToken: 'R',
    param: 'R',
  },
  {
    id: 't1_starts_w',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "W"',
    sublabel: 'First letter must be W',
    highlightToken: 'W',
    param: 'W',
  },
  {
    id: 't1_starts_st',
    tier: 1,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "ST"',
    sublabel: 'Must begin with ST (e.g. STAR, STORM)',
    highlightToken: 'ST···',
    param: 'ST',
  },
  {
    id: 't1_ends_ing',
    tier: 1,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ING"',
    sublabel: 'Must end in ING',
    highlightToken: '···ING',
    param: 'ING',
  },
  {
    id: 't1_ends_es',
    tier: 1,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ES"',
    sublabel: 'Must end in ES',
    highlightToken: '···ES',
    param: 'ES',
  },
  {
    id: 't1_ends_al',
    tier: 1,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "AL"',
    sublabel: 'Must end in AL (e.g. METAL, CORAL)',
    highlightToken: '···AL',
    param: 'AL',
  },
  {
    id: 't1_exact_3',
    tier: 1,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '3 LETTERS EXACTLY',
    sublabel: 'Quick 3-letter word only',
    highlightToken: '3',
    exactLength: 3,
  },
  {
    id: 't1_exact_5',
    tier: 1,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '5 LETTERS EXACTLY',
    sublabel: 'Not 4, not 6 — exactly 5 letters',
    highlightToken: '5',
    exactLength: 5,
  },
  {
    id: 't1_range_4_5',
    tier: 1,
    type: 'LENGTH_RANGE',
    categoryGroup: 'LENGTH',
    label: '4 OR 5 LETTERS ONLY',
    sublabel: 'Must be 4 or 5 letters long',
    highlightToken: '4–5',
    minLength: 4,
    maxLength: 5,
  },
  {
    id: 't1_range_5_6',
    tier: 1,
    type: 'LENGTH_RANGE',
    categoryGroup: 'LENGTH',
    label: '5 OR 6 LETTERS ONLY',
    sublabel: 'Must be 5 or 6 letters long',
    highlightToken: '5–6',
    minLength: 5,
    maxLength: 6,
  },
  {
    id: 't1_max_5',
    tier: 1,
    type: 'MAX_LENGTH',
    categoryGroup: 'LENGTH',
    label: '5 LETTERS OR LESS',
    sublabel: 'Maximum 5 letters allowed (3–5)',
    highlightToken: '≤ 5',
    maxLength: 5,
  },
  {
    id: 't1_min_5',
    tier: 1,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '5+ LETTERS LONG',
    sublabel: 'Must be at least 5 letters long',
    highlightToken: '5+',
    minLength: 5,
  },
  {
    id: 't1_min_6',
    tier: 1,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '6+ LETTERS LONG',
    sublabel: 'Must be at least 6 letters long',
    highlightToken: '6+',
    minLength: 6,
  },
  {
    id: 't1_even_length',
    tier: 1,
    type: 'EVEN_LENGTH',
    categoryGroup: 'LENGTH',
    label: 'EVEN NUMBER OF LETTERS',
    sublabel: '4, 6, 8, or 10+ letters long',
    highlightToken: 'EVEN',
    minLength: 4,
  },
  {
    id: 't1_odd_length',
    tier: 1,
    type: 'ODD_LENGTH',
    categoryGroup: 'LENGTH',
    label: 'ODD NUMBER OF LETTERS',
    sublabel: '5, 7, 9, or 11+ letters long',
    highlightToken: 'ODD',
    minLength: 5,
  },
  {
    id: 't1_min_2_vowels',
    tier: 1,
    type: 'MIN_VOWELS',
    categoryGroup: 'VOWELS',
    label: '2+ VOWELS',
    sublabel: 'Must contain at least 2 vowels (A, E, I, O, U)',
    highlightToken: '2+ V',
    count: 2,
    minLength: 4,
  },
  {
    id: 't1_exact_2_vowels',
    tier: 1,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 2 VOWELS (5+)',
    sublabel: '5+ letters with exactly 2 vowels total',
    highlightToken: '2 VOWELS',
    count: 2,
    minLength: 5,
  },
  {
    id: 't1_starts_ends_consonant',
    tier: 1,
    type: 'STARTS_AND_ENDS_CONSONANT',
    categoryGroup: 'CONSONANTS',
    label: 'STARTS & ENDS CONSONANT',
    sublabel: '5+ letters starting and ending with consonants',
    highlightToken: 'C···C',
    minLength: 5,
  },
  {
    id: 't1_exact_3_consonants',
    tier: 1,
    type: 'EXACT_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'EXACTLY 3 CONSONANTS',
    sublabel: 'Must have exactly 3 consonants total',
    highlightToken: '3 C',
    count: 3,
    minLength: 4,
  },
  {
    id: 't1_second_letter_e',
    tier: 1,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "E"',
    sublabel: 'Second letter of the word must be E',
    highlightToken: '_E···',
    param: 'E',
    minLength: 4,
  },
  {
    id: 't1_second_letter_i',
    tier: 1,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "I"',
    sublabel: 'Second letter of the word must be I',
    highlightToken: '_I···',
    param: 'I',
    minLength: 4,
  },
  {
    id: 't1_repeated_letter_2',
    tier: 1,
    type: 'REPEATED_LETTER_MIN',
    categoryGroup: 'STRUCTURE',
    label: 'ANY REPEATED LETTER',
    sublabel: 'At least one letter used 2+ times anywhere',
    highlightToken: '2× SAME',
    count: 2,
    minLength: 4,
  },
  {
    id: 't1_contains_both_d_n',
    tier: 1,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "D" & "N"',
    sublabel: 'Must include both D and N anywhere',
    highlightToken: 'D + N',
    param: 'D',
    param2: 'N',
  },
  {
    id: 't1_contains_both_g_r',
    tier: 1,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "G" & "R"',
    sublabel: 'Must include both G and R anywhere',
    highlightToken: 'G + R',
    param: 'G',
    param2: 'R',
  },
  {
    id: 't1_contains_both_h_t',
    tier: 1,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "H" & "T"',
    sublabel: 'Must include both H and T anywhere',
    highlightToken: 'H + T',
    param: 'H',
    param2: 'T',
  },
  {
    id: 't1_contains_f_or_g',
    tier: 1,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "F" OR "G"',
    sublabel: 'Must contain at least one F or G',
    highlightToken: 'F / G',
    param: 'F',
    param2: 'G',
  },
  {
    id: 't1_contains_w_5',
    tier: 1,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "W" (5+ LETTERS)',
    sublabel: '5+ letters containing W anywhere',
    highlightToken: 'W · 5+',
    param: 'W',
    minLength: 5,
  },
  {
    id: 't1_contains_y_5',
    tier: 1,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "Y" (5+ LETTERS)',
    sublabel: '5+ letters containing Y anywhere',
    highlightToken: 'Y · 5+',
    param: 'Y',
    minLength: 5,
  },
  {
    id: 't1_exact_4_2_vowels',
    tier: 1,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '4 LETTERS · 2 VOWELS',
    sublabel: 'Exactly 4 letters with exactly 2 vowels',
    highlightToken: '4L · 2V',
    exactLength: 4,
    count: 2,
  },

  // ===================== TIER 2 (Waves 3–4: Medium) =====================
  {
    id: 't2_contains_qu',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "QU"',
    sublabel: 'Must contain QU anywhere',
    highlightToken: 'QU',
    param: 'QU',
  },
  {
    id: 't2_contains_ch',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "CH"',
    sublabel: 'Must contain CH anywhere',
    highlightToken: 'CH',
    param: 'CH',
  },
  {
    id: 't2_contains_th',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "TH"',
    sublabel: 'Must contain TH anywhere',
    highlightToken: 'TH',
    param: 'TH',
  },
  {
    id: 't2_contains_sh',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "SH"',
    sublabel: 'Must contain SH anywhere',
    highlightToken: 'SH',
    param: 'SH',
  },
  {
    id: 't2_contains_ck',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "CK"',
    sublabel: 'Must contain CK anywhere',
    highlightToken: 'CK',
    param: 'CK',
  },
  {
    id: 't2_6plus_starts_c',
    tier: 2,
    type: 'MIN_LENGTH_STARTS',
    categoryGroup: 'LENGTH',
    label: '6+ LETTERS · STARTS WITH "C"',
    sublabel: 'At least 6 letters starting with C',
    highlightToken: '6+ / C',
    param: 'C',
    minLength: 6,
  },
  {
    id: 't2_6plus_starts_s',
    tier: 2,
    type: 'MIN_LENGTH_STARTS',
    categoryGroup: 'LENGTH',
    label: '6+ LETTERS · STARTS WITH "S"',
    sublabel: 'At least 6 letters starting with S',
    highlightToken: '6+ / S',
    param: 'S',
    minLength: 6,
  },
  {
    id: 't2_exact_5',
    tier: 2,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '5 LETTERS EXACTLY',
    sublabel: 'Not 4, not 6 — exactly 5 letters',
    highlightToken: '5',
    exactLength: 5,
  },
  {
    id: 't2_exact_6',
    tier: 2,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '6 LETTERS EXACTLY',
    sublabel: 'Exactly 6 letters long',
    highlightToken: '6',
    exactLength: 6,
  },
  {
    id: 't2_min_7',
    tier: 2,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '7+ LETTERS LONG',
    sublabel: 'Must be at least 7 letters long',
    highlightToken: '7+',
    minLength: 7,
  },
  {
    id: 't2_no_e',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "E"',
    sublabel: '5+ letters, zero E allowed',
    highlightToken: 'NO E',
    param: 'E',
    minLength: 5,
  },
  {
    id: 't2_no_a',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "A"',
    sublabel: '5+ letters, zero A allowed',
    highlightToken: 'NO A',
    param: 'A',
    minLength: 5,
  },
  {
    id: 't2_no_s',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "S"',
    sublabel: '5+ letters, zero S allowed',
    highlightToken: 'NO S',
    param: 'S',
    minLength: 5,
  },
  {
    id: 't2_no_o',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "O"',
    sublabel: '5+ letters, zero O allowed',
    highlightToken: 'NO O',
    param: 'O',
    minLength: 5,
  },
  {
    id: 't2_ends_ing_7',
    tier: 2,
    type: 'ENDS_WITH_MIN_LENGTH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ING" (7+ LETTERS)',
    sublabel: 'Minimum 7 letters ending in ING',
    highlightToken: 'ING · 7+',
    param: 'ING',
    minLength: 7,
  },
  {
    id: 't2_ends_le',
    tier: 2,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "LE"',
    sublabel: 'Must end in LE',
    highlightToken: 'LE',
    param: 'LE',
  },
  {
    id: 't2_starts_s_ends_e',
    tier: 2,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "S" · ENDS "E"',
    sublabel: 'Must start with S and end with E',
    highlightToken: 'S···E',
    param: 'S',
    param2: 'E',
    minLength: 4,
  },
  {
    id: 't2_min_3_vowels',
    tier: 2,
    type: 'MIN_VOWELS',
    categoryGroup: 'VOWELS',
    label: '3+ VOWELS',
    sublabel: 'Must contain at least 3 vowels (A, E, I, O, U)',
    highlightToken: '3+ V',
    count: 3,
  },
  {
    id: 't2_exact_1_vowel',
    tier: 2,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 1 VOWEL (4+ LETTERS)',
    sublabel: '4+ letters with only one vowel total',
    highlightToken: '1 VOWEL',
    count: 1,
    minLength: 4,
  },
  {
    id: 't2_ends_two_consonants',
    tier: 2,
    type: 'ENDS_TWO_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'ENDS WITH 2 CONSONANTS',
    sublabel: 'Last two letters must be consonants',
    highlightToken: '···CC',
    minLength: 4,
  },
  {
    id: 't2_min_4_consonants',
    tier: 2,
    type: 'MIN_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: '4+ CONSONANTS',
    sublabel: 'Must contain at least 4 consonants',
    highlightToken: '4+ C',
    count: 4,
  },
  {
    id: 't2_unique_5',
    tier: 2,
    type: 'UNIQUE_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'ALL UNIQUE LETTERS (5+)',
    sublabel: '5+ letters with no repeated letter',
    highlightToken: 'NO DUPES',
    minLength: 5,
  },
  {
    id: 't2_second_letter_r',
    tier: 2,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "R"',
    sublabel: 'Second letter of the word must be R',
    highlightToken: '_R···',
    param: 'R',
    minLength: 4,
  },
  {
    id: 't2_contains_both_c_l',
    tier: 2,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "C" & "L"',
    sublabel: 'Must include both C and L anywhere',
    highlightToken: 'C + L',
    param: 'C',
    param2: 'L',
  },
  {
    id: 't2_contains_both_p_r',
    tier: 2,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "P" & "R"',
    sublabel: 'Must include both P and R anywhere',
    highlightToken: 'P + R',
    param: 'P',
    param2: 'R',
  },
  {
    id: 't2_contains_v_or_w',
    tier: 2,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "V" OR "W"',
    sublabel: 'Must contain at least one V or W',
    highlightToken: 'V / W',
    param: 'V',
    param2: 'W',
  },
  {
    id: 't2_contains_j_or_k',
    tier: 2,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "J" OR "K"',
    sublabel: 'Must contain at least one J or K',
    highlightToken: 'J / K',
    param: 'J',
    param2: 'K',
  },
  // --- Tier 2 Extensions & New Rules ---
  {
    id: 't2_contains_ng',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "NG"',
    sublabel: 'Must contain NG anywhere',
    highlightToken: 'NG',
    param: 'NG',
  },
  {
    id: 't2_contains_nd',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "ND"',
    sublabel: 'Must contain ND anywhere',
    highlightToken: 'ND',
    param: 'ND',
  },
  {
    id: 't2_contains_tr',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "TR"',
    sublabel: 'Must contain TR anywhere',
    highlightToken: 'TR',
    param: 'TR',
  },
  {
    id: 't2_contains_pr',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "PR"',
    sublabel: 'Must contain PR anywhere',
    highlightToken: 'PR',
    param: 'PR',
  },
  {
    id: 't2_contains_gr',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "GR"',
    sublabel: 'Must contain GR anywhere',
    highlightToken: 'GR',
    param: 'GR',
  },
  {
    id: 't2_contains_br',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "BR"',
    sublabel: 'Must contain BR anywhere',
    highlightToken: 'BR',
    param: 'BR',
  },
  {
    id: 't2_contains_cr',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "CR"',
    sublabel: 'Must contain CR anywhere',
    highlightToken: 'CR',
    param: 'CR',
  },
  {
    id: 't2_contains_sp',
    tier: 2,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "SP"',
    sublabel: 'Must contain SP anywhere',
    highlightToken: 'SP',
    param: 'SP',
  },
  {
    id: 't2_starts_ch',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "CH"',
    sublabel: 'Must begin with CH',
    highlightToken: 'CH···',
    param: 'CH',
  },
  {
    id: 't2_starts_sh',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "SH"',
    sublabel: 'Must begin with SH',
    highlightToken: 'SH···',
    param: 'SH',
  },
  {
    id: 't2_starts_tr',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "TR"',
    sublabel: 'Must begin with TR',
    highlightToken: 'TR···',
    param: 'TR',
  },
  {
    id: 't2_starts_pr',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "PR"',
    sublabel: 'Must begin with PR',
    highlightToken: 'PR···',
    param: 'PR',
  },
  {
    id: 't2_starts_br',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "BR"',
    sublabel: 'Must begin with BR',
    highlightToken: 'BR···',
    param: 'BR',
  },
  {
    id: 't2_starts_re',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "RE"',
    sublabel: 'Must begin with RE',
    highlightToken: 'RE···',
    param: 'RE',
  },
  {
    id: 't2_starts_sp',
    tier: 2,
    type: 'STARTS_WITH',
    categoryGroup: 'AFFIX',
    label: 'STARTS WITH "SP"',
    sublabel: 'Must begin with SP',
    highlightToken: 'SP···',
    param: 'SP',
  },
  {
    id: 't2_ends_en',
    tier: 2,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "EN"',
    sublabel: 'Must end in EN (e.g. GARDEN, BROKEN)',
    highlightToken: '···EN',
    param: 'EN',
  },
  {
    id: 't2_ends_or',
    tier: 2,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "OR"',
    sublabel: 'Must end in OR (e.g. DOCTOR, METEOR)',
    highlightToken: '···OR',
    param: 'OR',
  },
  {
    id: 't2_ends_ic',
    tier: 2,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "IC"',
    sublabel: 'Must end in IC (e.g. MAGIC, MUSIC)',
    highlightToken: '···IC',
    param: 'IC',
  },
  {
    id: 't2_ends_nt',
    tier: 2,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "NT"',
    sublabel: 'Must end in NT (e.g. PLANT, GIANT)',
    highlightToken: '···NT',
    param: 'NT',
  },
  {
    id: 't2_ends_st',
    tier: 2,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ST"',
    sublabel: 'Must end in ST (e.g. FOREST, GHOST)',
    highlightToken: '···ST',
    param: 'ST',
  },
  {
    id: 't2_ends_er_7',
    tier: 2,
    type: 'ENDS_WITH_MIN_LENGTH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ER" (7+ LETTERS)',
    sublabel: 'Minimum 7 letters ending in ER',
    highlightToken: 'ER · 7+',
    param: 'ER',
    minLength: 7,
  },
  {
    id: 't2_starts_c_ends_e',
    tier: 2,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "C" · ENDS "E"',
    sublabel: 'Must start with C and end with E',
    highlightToken: 'C···E',
    param: 'C',
    param2: 'E',
    minLength: 4,
  },
  {
    id: 't2_starts_b_ends_r',
    tier: 2,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "B" · ENDS "R"',
    sublabel: 'Must start with B and end with R',
    highlightToken: 'B···R',
    param: 'B',
    param2: 'R',
    minLength: 4,
  },
  {
    id: 't2_starts_t_ends_r',
    tier: 2,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "T" · ENDS "R"',
    sublabel: 'Must start with T and end with R',
    highlightToken: 'T···R',
    param: 'T',
    param2: 'R',
    minLength: 4,
  },
  {
    id: 't2_starts_a_ends_e',
    tier: 2,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "A" · ENDS "E"',
    sublabel: 'Must start with A and end with E',
    highlightToken: 'A···E',
    param: 'A',
    param2: 'E',
    minLength: 4,
  },
  {
    id: 't2_range_6_7',
    tier: 2,
    type: 'LENGTH_RANGE',
    categoryGroup: 'LENGTH',
    label: '6 OR 7 LETTERS ONLY',
    sublabel: 'Must be 6 or 7 letters long',
    highlightToken: '6–7',
    minLength: 6,
    maxLength: 7,
  },
  {
    id: 't2_6plus_starts_m',
    tier: 2,
    type: 'MIN_LENGTH_STARTS',
    categoryGroup: 'LENGTH',
    label: '6+ LETTERS · STARTS WITH "M"',
    sublabel: 'At least 6 letters starting with M',
    highlightToken: '6+ / M',
    param: 'M',
    minLength: 6,
  },
  {
    id: 't2_6plus_starts_p',
    tier: 2,
    type: 'MIN_LENGTH_STARTS',
    categoryGroup: 'LENGTH',
    label: '6+ LETTERS · STARTS WITH "P"',
    sublabel: 'At least 6 letters starting with P',
    highlightToken: '6+ / P',
    param: 'P',
    minLength: 6,
  },
  {
    id: 't2_no_i',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "I"',
    sublabel: '5+ letters, zero I allowed',
    highlightToken: 'NO I',
    param: 'I',
    minLength: 5,
  },
  {
    id: 't2_no_r',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "R"',
    sublabel: '5+ letters, zero R allowed',
    highlightToken: 'NO R',
    param: 'R',
    minLength: 5,
  },
  {
    id: 't2_no_t',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "T"',
    sublabel: '5+ letters, zero T allowed',
    highlightToken: 'NO T',
    param: 'T',
    minLength: 5,
  },
  {
    id: 't2_no_n',
    tier: 2,
    type: 'NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'NO LETTER "N"',
    sublabel: '5+ letters, zero N allowed',
    highlightToken: 'NO N',
    param: 'N',
    minLength: 5,
  },
  {
    id: 't2_no_i_or_o',
    tier: 2,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "I" OR "O" (5+ LETTERS)',
    sublabel: '5+ letters with zero I and zero O',
    highlightToken: 'NO I / O',
    param: 'I',
    param2: 'O',
    minLength: 5,
  },
  {
    id: 't2_exact_3_vowels',
    tier: 2,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 3 VOWELS',
    sublabel: 'Exactly 3 total vowels from A, E, I, O, U (repeats count · e.g. BANANA)',
    highlightToken: '3 VOWELS',
    count: 3,
    minLength: 4,
  },
  {
    id: 't2_distinct_3_vowels',
    tier: 2,
    type: 'DISTINCT_VOWELS',
    categoryGroup: 'VOWELS',
    label: '3 DIFFERENT VOWELS',
    sublabel: '3+ DIFFERENT vowels from A, E, I, O, U (repeats don’t count · e.g. IDEA)',
    highlightToken: '3 DIFF V',
    count: 3,
    minLength: 4,
  },
  {
    id: 't2_starts_and_ends_vowel',
    tier: 2,
    type: 'STARTS_AND_ENDS_VOWEL',
    categoryGroup: 'VOWELS',
    label: 'STARTS & ENDS WITH A VOWEL',
    sublabel: '4+ letters starting & ending in A/E/I/O/U',
    highlightToken: 'V···V',
    minLength: 4,
  },
  {
    id: 't2_double_vowel',
    tier: 2,
    type: 'DOUBLE_VOWEL',
    categoryGroup: 'VOWELS',
    label: 'DOUBLE VOWEL (EE / OO)',
    sublabel: 'Two identical vowels side by side',
    highlightToken: 'EE / OO',
    minLength: 4,
  },
  {
    id: 't2_equal_vowels_consonants',
    tier: 2,
    type: 'EQUAL_VOWELS_CONSONANTS',
    categoryGroup: 'VOWELS',
    label: 'EQUAL VOWELS & CONSONANTS',
    sublabel: '4+ letters with same count of each (e.g. CAKE, ORANGE)',
    highlightToken: 'V = C',
    minLength: 4,
  },
  {
    id: 't2_no_consecutive_vowels',
    tier: 2,
    type: 'NO_CONSECUTIVE_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'NO VOWELS TOUCHING (6+)',
    sublabel: '6+ letters with no two vowels side by side',
    highlightToken: 'NO VV',
    minLength: 6,
  },
  {
    id: 't2_min_5_consonants',
    tier: 2,
    type: 'MIN_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: '5+ CONSONANTS',
    sublabel: 'Must contain at least 5 consonants',
    highlightToken: '5+ C',
    count: 5,
  },
  {
    id: 't2_exact_4_consonants',
    tier: 2,
    type: 'EXACT_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'EXACTLY 4 CONSONANTS',
    sublabel: 'Must contain exactly 4 consonants total',
    highlightToken: '4 C',
    count: 4,
    minLength: 5,
  },
  {
    id: 't2_no_consecutive_consonants',
    tier: 2,
    type: 'NO_CONSECUTIVE_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'NO CONSONANTS TOUCHING (5+)',
    sublabel: '5+ letters with no two consonants side by side',
    highlightToken: 'NO CC',
    minLength: 5,
  },
  {
    id: 't2_second_letter_u',
    tier: 2,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "U"',
    sublabel: 'Second letter of the word must be U',
    highlightToken: '_U···',
    param: 'U',
    minLength: 4,
  },
  {
    id: 't2_second_letter_l',
    tier: 2,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "L"',
    sublabel: 'Second letter of the word must be L',
    highlightToken: '_L···',
    param: 'L',
    minLength: 4,
  },
  {
    id: 't2_second_letter_h',
    tier: 2,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "H"',
    sublabel: 'Second letter of the word must be H',
    highlightToken: '_H···',
    param: 'H',
    minLength: 4,
  },
  {
    id: 't2_third_letter_a',
    tier: 2,
    type: 'THIRD_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '3RD LETTER IS "A"',
    sublabel: 'Third letter of the word must be A',
    highlightToken: '__A··',
    param: 'A',
    minLength: 4,
  },
  {
    id: 't2_third_letter_r',
    tier: 2,
    type: 'THIRD_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '3RD LETTER IS "R"',
    sublabel: 'Third letter of the word must be R',
    highlightToken: '__R··',
    param: 'R',
    minLength: 4,
  },
  {
    id: 't2_third_letter_n',
    tier: 2,
    type: 'THIRD_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '3RD LETTER IS "N"',
    sublabel: 'Third letter of the word must be N',
    highlightToken: '__N··',
    param: 'N',
    minLength: 4,
  },
  {
    id: 't2_second_last_e',
    tier: 2,
    type: 'SECOND_TO_LAST_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND-TO-LAST LETTER IS "E"',
    sublabel: 'Letter right before the end must be E',
    highlightToken: '···E_',
    param: 'E',
    minLength: 4,
  },
  {
    id: 't2_second_last_r',
    tier: 2,
    type: 'SECOND_TO_LAST_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND-TO-LAST LETTER IS "R"',
    sublabel: 'Letter right before the end must be R',
    highlightToken: '···R_',
    param: 'R',
    minLength: 4,
  },
  {
    id: 't2_middle_letter_a',
    tier: 2,
    type: 'MIDDLE_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'MIDDLE LETTER IS "A"',
    sublabel: 'Odd-length word (5+) with A dead center',
    highlightToken: '··A··',
    param: 'A',
    minLength: 5,
  },
  {
    id: 't2_middle_letter_e',
    tier: 2,
    type: 'MIDDLE_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'MIDDLE LETTER IS "E"',
    sublabel: 'Odd-length word (5+) with E dead center',
    highlightToken: '··E··',
    param: 'E',
    minLength: 5,
  },
  {
    id: 't2_middle_letter_o',
    tier: 2,
    type: 'MIDDLE_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'MIDDLE LETTER IS "O"',
    sublabel: 'Odd-length word (5+) with O dead center',
    highlightToken: '··O··',
    param: 'O',
    minLength: 5,
  },
  {
    id: 't2_two_e',
    tier: 2,
    type: 'REPEATED_SPECIFIC_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'AT LEAST TWO "E"s',
    sublabel: 'Must contain 2 or more E letters anywhere',
    highlightToken: '2+ E',
    param: 'E',
    count: 2,
    minLength: 4,
  },
  {
    id: 't2_two_a',
    tier: 2,
    type: 'REPEATED_SPECIFIC_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'AT LEAST TWO "A"s',
    sublabel: 'Must contain 2 or more A letters anywhere',
    highlightToken: '2+ A',
    param: 'A',
    count: 2,
    minLength: 4,
  },
  {
    id: 't2_two_s',
    tier: 2,
    type: 'REPEATED_SPECIFIC_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'AT LEAST TWO "S"s',
    sublabel: 'Must contain 2 or more S letters anywhere',
    highlightToken: '2+ S',
    param: 'S',
    count: 2,
    minLength: 4,
  },
  {
    id: 't2_two_o',
    tier: 2,
    type: 'REPEATED_SPECIFIC_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'AT LEAST TWO "O"s',
    sublabel: 'Must contain 2 or more O letters anywhere',
    highlightToken: '2+ O',
    param: 'O',
    count: 2,
    minLength: 4,
  },
  {
    id: 't2_two_t',
    tier: 2,
    type: 'REPEATED_SPECIFIC_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'AT LEAST TWO "T"s',
    sublabel: 'Must contain 2 or more T letters anywhere',
    highlightToken: '2+ T',
    param: 'T',
    count: 2,
    minLength: 4,
  },
  {
    id: 't2_two_l',
    tier: 2,
    type: 'REPEATED_SPECIFIC_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'AT LEAST TWO "L"s',
    sublabel: 'Must contain 2 or more L letters anywhere',
    highlightToken: '2+ L',
    param: 'L',
    count: 2,
    minLength: 4,
  },
  {
    id: 't2_contains_both_f_r',
    tier: 2,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "F" & "R"',
    sublabel: 'Must include both F and R anywhere',
    highlightToken: 'F + R',
    param: 'F',
    param2: 'R',
  },
  {
    id: 't2_contains_both_w_r',
    tier: 2,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "W" & "R"',
    sublabel: 'Must include both W and R anywhere',
    highlightToken: 'W + R',
    param: 'W',
    param2: 'R',
  },
  {
    id: 't2_contains_both_b_l',
    tier: 2,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "B" & "L"',
    sublabel: 'Must include both B and L anywhere',
    highlightToken: 'B + L',
    param: 'B',
    param2: 'L',
  },
  {
    id: 't2_contains_all_s_t_r',
    tier: 2,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "S", "T", & "R"',
    sublabel: 'Must include S, T, and R anywhere',
    highlightToken: 'S + T + R',
    param: 'S',
    param2: 'T',
    param3: 'R',
  },
  {
    id: 't2_contains_all_c_a_r',
    tier: 2,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "C", "A", & "R"',
    sublabel: 'Must include C, A, and R anywhere',
    highlightToken: 'C + A + R',
    param: 'C',
    param2: 'A',
    param3: 'R',
  },
  {
    id: 't2_contains_all_p_l_e',
    tier: 2,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "P", "L", & "E"',
    sublabel: 'Must include P, L, and E anywhere',
    highlightToken: 'P + L + E',
    param: 'P',
    param2: 'L',
    param3: 'E',
  },
  {
    id: 't2_contains_all_m_a_n',
    tier: 2,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "M", "A", & "N"',
    sublabel: 'Must include M, A, and N anywhere',
    highlightToken: 'M + A + N',
    param: 'M',
    param2: 'A',
    param3: 'N',
  },
  {
    id: 't2_a_before_e',
    tier: 2,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"A" BEFORE "E"',
    sublabel: 'Must contain A appearing earlier than E',
    highlightToken: 'A → E',
    param: 'A',
    param2: 'E',
    minLength: 4,
  },
  {
    id: 't2_c_before_t',
    tier: 2,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"C" BEFORE "T"',
    sublabel: 'Must contain C appearing earlier than T',
    highlightToken: 'C → T',
    param: 'C',
    param2: 'T',
    minLength: 4,
  },
  {
    id: 't2_s_before_p',
    tier: 2,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"S" BEFORE "P"',
    sublabel: 'Must contain S appearing earlier than P',
    highlightToken: 'S → P',
    param: 'S',
    param2: 'P',
    minLength: 4,
  },
  {
    id: 't2_contains_k_5',
    tier: 2,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "K" (5+ LETTERS)',
    sublabel: '5+ letters containing K anywhere',
    highlightToken: 'K · 5+',
    param: 'K',
    minLength: 5,
  },
  {
    id: 't2_contains_v_5',
    tier: 2,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "V" (5+ LETTERS)',
    sublabel: '5+ letters containing V anywhere',
    highlightToken: 'V · 5+',
    param: 'V',
    minLength: 5,
  },
  {
    id: 't2_contains_xyz',
    tier: 2,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "X", "Y", OR "Z"',
    sublabel: 'Must include at least one X, Y, or Z',
    highlightToken: 'X / Y / Z',
    param: 'X',
    param2: 'Y',
    param3: 'Z',
  },
  {
    id: 't2_contains_kvx',
    tier: 2,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "K", "V", OR "X"',
    sublabel: 'Must include at least one K, V, or X',
    highlightToken: 'K / V / X',
    param: 'K',
    param2: 'V',
    param3: 'X',
  },
  {
    id: 't2_alphabetical_pair',
    tier: 2,
    type: 'ALPHABETICAL_PAIR',
    categoryGroup: 'SPECIAL',
    label: 'ABC NEIGHBOR PAIR',
    sublabel: '2 consecutive alphabet letters side by side (ST, DE, HI, NO...)',
    highlightToken: 'A→B',
    minLength: 4,
  },
  {
    id: 't2_scrabble_10',
    tier: 2,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '10+ SCRABBLE POINTS',
    sublabel: 'Word must score at least 10 Scrabble points',
    highlightToken: '10+ PTS',
    count: 10,
  },
  // --- Tier 2 Compound (2-in-1) Rules ---
  {
    id: 't2_exact_5_starts_s',
    tier: 2,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · STARTS "S"',
    sublabel: 'Exactly 5 letters starting with S',
    highlightToken: '5L · S',
    exactLength: 5,
    param: 'S',
  },
  {
    id: 't2_exact_5_starts_c',
    tier: 2,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · STARTS "C"',
    sublabel: 'Exactly 5 letters starting with C',
    highlightToken: '5L · C',
    exactLength: 5,
    param: 'C',
  },
  {
    id: 't2_exact_5_starts_b',
    tier: 2,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · STARTS "B"',
    sublabel: 'Exactly 5 letters starting with B',
    highlightToken: '5L · B',
    exactLength: 5,
    param: 'B',
  },
  {
    id: 't2_exact_5_starts_p',
    tier: 2,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · STARTS "P"',
    sublabel: 'Exactly 5 letters starting with P',
    highlightToken: '5L · P',
    exactLength: 5,
    param: 'P',
  },
  {
    id: 't2_exact_5_ends_e',
    tier: 2,
    type: 'EXACT_LENGTH_ENDS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · ENDS "E"',
    sublabel: 'Exactly 5 letters ending with E',
    highlightToken: '5L · E',
    exactLength: 5,
    param: 'E',
  },
  {
    id: 't2_exact_5_ends_y',
    tier: 2,
    type: 'EXACT_LENGTH_ENDS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · ENDS "Y"',
    sublabel: 'Exactly 5 letters ending with Y',
    highlightToken: '5L · Y',
    exactLength: 5,
    param: 'Y',
  },
  {
    id: 't2_exact_5_2_vowels',
    tier: 2,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · EXACTLY 2 VOWELS',
    sublabel: 'Exactly 5 letters with exactly 2 vowels',
    highlightToken: '5L · 2V',
    exactLength: 5,
    count: 2,
  },
  {
    id: 't2_exact_6_2_vowels',
    tier: 2,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · EXACTLY 2 VOWELS',
    sublabel: 'Exactly 6 letters with exactly 2 vowels',
    highlightToken: '6L · 2V',
    exactLength: 6,
    count: 2,
  },
  {
    id: 't2_exact_5_double',
    tier: 2,
    type: 'EXACT_LENGTH_DOUBLE',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · DOUBLE LETTER',
    sublabel: 'Exactly 5 letters with a double letter (e.g. APPLE)',
    highlightToken: '5L · AA',
    exactLength: 5,
  },
  {
    id: 't2_exact_5_no_e',
    tier: 2,
    type: 'EXACT_LENGTH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · NO LETTER "E"',
    sublabel: 'Exactly 5 letters with zero E',
    highlightToken: '5L · NO E',
    exactLength: 5,
    param: 'E',
  },
  {
    id: 't2_exact_5_no_a',
    tier: 2,
    type: 'EXACT_LENGTH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · NO LETTER "A"',
    sublabel: 'Exactly 5 letters with zero A',
    highlightToken: '5L · NO A',
    exactLength: 5,
    param: 'A',
  },
  {
    id: 't2_exact_5_contains_r',
    tier: 2,
    type: 'EXACT_LENGTH_CONTAINS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · CONTAINS "R"',
    sublabel: 'Exactly 5 letters with R anywhere',
    highlightToken: '5L · R',
    exactLength: 5,
    param: 'R',
  },
  {
    id: 't2_starts_s_no_e',
    tier: 2,
    type: 'STARTS_WITH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: 'STARTS "S" · NO LETTER "E"',
    sublabel: '5+ letters starting with S and zero E',
    highlightToken: 'S · NO E',
    param: 'S',
    param2: 'E',
    minLength: 5,
  },
  {
    id: 't2_contains_r_3_vowels',
    tier: 2,
    type: 'CONTAINS_WITH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: 'CONTAINS "R" · 3+ VOWELS',
    sublabel: 'Must include R and at least 3 vowels',
    highlightToken: 'R · 3+V',
    param: 'R',
    count: 3,
  },

  // ===================== TIER 3 (Waves 5+: Sudden Death Hardcore) =====================
  {
    id: 't3_contains_xz',
    tier: 3,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "X" OR "Z"',
    sublabel: 'High-value rare letter required',
    highlightToken: 'X / Z',
    param: 'X',
    param2: 'Z',
  },
  {
    id: 't3_contains_jq',
    tier: 3,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "J" OR "Q"',
    sublabel: 'Must include a J or Q anywhere',
    highlightToken: 'J / Q',
    param: 'J',
    param2: 'Q',
  },
  {
    id: 't3_contains_yk',
    tier: 3,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "M" & "N"',
    sublabel: 'Must include both M and N anywhere',
    highlightToken: 'M + N',
    param: 'M',
    param2: 'N',
  },
  {
    id: 't3_contains_both_b_r',
    tier: 3,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS BOTH "B" & "R"',
    sublabel: 'Must include both B and R anywhere',
    highlightToken: 'B + R',
    param: 'B',
    param2: 'R',
  },
  {
    id: 't3_double_letters',
    tier: 3,
    type: 'DOUBLE_LETTERS',
    categoryGroup: 'SPECIAL',
    label: 'DOUBLE LETTERS',
    sublabel: 'Two identical letters side by side',
    highlightToken: 'AA / EE',
  },
  {
    id: 't3_double_consonant',
    tier: 3,
    type: 'DOUBLE_CONSONANT',
    categoryGroup: 'CONSONANTS',
    label: 'DOUBLE CONSONANT',
    sublabel: 'Two identical consonants side by side',
    highlightToken: 'TT / LL',
  },
  {
    id: 't3_consonant_cluster_3',
    tier: 3,
    type: 'CONSONANT_CLUSTER',
    categoryGroup: 'CONSONANTS',
    label: '3 CONSONANTS IN A ROW',
    sublabel: 'Three consecutive consonants anywhere',
    highlightToken: 'CCC',
    count: 3,
  },
  {
    id: 't3_same_start_end',
    tier: 3,
    type: 'SAME_START_END',
    categoryGroup: 'SPECIAL',
    label: 'STARTS & ENDS SAME LETTER',
    sublabel: 'First and last letter must match',
    highlightToken: 'A···A',
    minLength: 4,
  },
  {
    id: 't3_7plus_no_e',
    tier: 3,
    type: 'MIN_LENGTH_NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: '7+ LETTERS · NO LETTER "E"',
    sublabel: 'Long word without a single E',
    highlightToken: '7+ · NO E',
    param: 'E',
    minLength: 7,
  },
  {
    id: 't3_no_e_or_a',
    tier: 3,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "E" OR "A" (4+ LETTERS)',
    sublabel: '4+ letters with zero E and zero A',
    highlightToken: 'NO E / A',
    param: 'E',
    param2: 'A',
    minLength: 4,
  },
  {
    id: 't3_contains_ph_gh',
    tier: 3,
    type: 'CONTAINS_ANY',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "PH" OR "GH"',
    sublabel: 'Must contain PH or GH anywhere',
    highlightToken: 'PH / GH',
    param: 'PH',
    param2: 'GH',
  },
  {
    id: 't3_contains_wh_wr',
    tier: 3,
    type: 'CONTAINS_ANY',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "WH" OR "WR"',
    sublabel: 'Must contain WH or WR anywhere',
    highlightToken: 'WH / WR',
    param: 'WH',
    param2: 'WR',
  },
  {
    id: 't3_min_4_vowels',
    tier: 3,
    type: 'MIN_VOWELS',
    categoryGroup: 'VOWELS',
    label: '4+ VOWELS (TOTAL)',
    sublabel: 'At least 4 total vowels from A, E, I, O, U (repeats count · e.g. QUEUE, AUDIO)',
    highlightToken: '4+ V',
    count: 4,
    minLength: 4,
  },
  {
    id: 't3_unique_6',
    tier: 3,
    type: 'UNIQUE_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'ALL UNIQUE LETTERS (6+)',
    sublabel: '6+ letters with zero repeated letters',
    highlightToken: '6+ UNIQUE',
    minLength: 6,
  },
  {
    id: 't3_exact_7',
    tier: 3,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '7 LETTERS EXACTLY',
    sublabel: 'Exactly 7 letters long',
    highlightToken: '7',
    exactLength: 7,
  },
  {
    id: 't3_min_8',
    tier: 3,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '8+ LETTERS LONG',
    sublabel: 'Must be at least 8 letters long',
    highlightToken: '8+',
    minLength: 8,
  },
  {
    id: 't3_ends_tion',
    tier: 3,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "TION"',
    sublabel: 'Must end in TION',
    highlightToken: 'TION',
    param: 'TION',
  },
  {
    id: 't3_palindrome_or_6',
    tier: 3,
    type: 'PALINDROME_OR_MIN_LENGTH',
    categoryGroup: 'SPECIAL',
    label: 'PALINDROME OR 6+ LETTERS',
    sublabel: 'Reads same forwards & backwards, or 6+ letters',
    highlightToken: 'PALINDROME',
    minLength: 6,
  },
  // --- Tier 3 Extensions & Sudden Death Rules ---
  {
    id: 't3_contains_str',
    tier: 3,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "STR"',
    sublabel: 'Must contain STR anywhere (e.g. STREAM, STRONG)',
    highlightToken: 'STR',
    param: 'STR',
  },
  {
    id: 't3_contains_tch',
    tier: 3,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "TCH"',
    sublabel: 'Must contain TCH anywhere (e.g. WATCH, MATCH)',
    highlightToken: 'TCH',
    param: 'TCH',
  },
  {
    id: 't3_contains_ack',
    tier: 3,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "ACK"',
    sublabel: 'Must contain ACK anywhere (e.g. TRACK, SNACK)',
    highlightToken: 'ACK',
    param: 'ACK',
  },
  {
    id: 't3_contains_igh',
    tier: 3,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "IGH"',
    sublabel: 'Must contain IGH anywhere (e.g. LIGHT, NIGHT)',
    highlightToken: 'IGH',
    param: 'IGH',
  },
  {
    id: 't3_contains_ear',
    tier: 3,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "EAR"',
    sublabel: 'Must contain EAR anywhere (e.g. EARTH, HEART)',
    highlightToken: 'EAR',
    param: 'EAR',
  },
  {
    id: 't3_contains_out',
    tier: 3,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "OUT"',
    sublabel: 'Must contain OUT anywhere (e.g. SHOUT, ROUTE)',
    highlightToken: 'OUT',
    param: 'OUT',
  },
  {
    id: 't3_ends_ment',
    tier: 3,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "MENT"',
    sublabel: 'Must end in MENT (e.g. MOMENT, ELEMENT)',
    highlightToken: '···MENT',
    param: 'MENT',
  },
  {
    id: 't3_ends_ness',
    tier: 3,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "NESS"',
    sublabel: 'Must end in NESS (e.g. DARKNESS, FITNESS)',
    highlightToken: '···NESS',
    param: 'NESS',
  },
  {
    id: 't3_ends_able',
    tier: 3,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "ABLE"',
    sublabel: 'Must end in ABLE (e.g. TABLE, CABLE, CAPABLE)',
    highlightToken: '···ABLE',
    param: 'ABLE',
  },
  {
    id: 't3_ends_ous',
    tier: 3,
    type: 'ENDS_WITH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "OUS"',
    sublabel: 'Must end in OUS (e.g. FAMOUS, CURIOUS)',
    highlightToken: '···OUS',
    param: 'OUS',
  },
  {
    id: 't3_starts_m_ends_n',
    tier: 3,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "M" · ENDS "N"',
    sublabel: 'Must start with M and end with N',
    highlightToken: 'M···N',
    param: 'M',
    param2: 'N',
    minLength: 4,
  },
  {
    id: 't3_starts_p_ends_t',
    tier: 3,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "P" · ENDS "T"',
    sublabel: 'Must start with P and end with T',
    highlightToken: 'P···T',
    param: 'P',
    param2: 'T',
    minLength: 4,
  },
  {
    id: 't3_exact_8',
    tier: 3,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '8 LETTERS EXACTLY',
    sublabel: 'Exactly 8 letters — count carefully!',
    highlightToken: '8',
    exactLength: 8,
  },
  {
    id: 't3_exact_9',
    tier: 3,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: '9 LETTERS EXACTLY',
    sublabel: 'Exactly 9 letters long',
    highlightToken: '9',
    exactLength: 9,
  },
  {
    id: 't3_min_9',
    tier: 3,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '9+ LETTERS LONG',
    sublabel: 'Must be at least 9 letters long',
    highlightToken: '9+',
    minLength: 9,
  },
  {
    id: 't3_min_10',
    tier: 3,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '10+ LETTERS LONG',
    sublabel: 'Big word showdown — 10 letters minimum',
    highlightToken: '10+',
    minLength: 10,
  },
  {
    id: 't3_range_7_8',
    tier: 3,
    type: 'LENGTH_RANGE',
    categoryGroup: 'LENGTH',
    label: '7 OR 8 LETTERS ONLY',
    sublabel: 'Must be 7 or 8 letters long',
    highlightToken: '7–8',
    minLength: 7,
    maxLength: 8,
  },
  {
    id: 't3_7plus_starts_r',
    tier: 3,
    type: 'MIN_LENGTH_STARTS',
    categoryGroup: 'LENGTH',
    label: '7+ LETTERS · STARTS WITH "R"',
    sublabel: 'At least 7 letters starting with R',
    highlightToken: '7+ / R',
    param: 'R',
    minLength: 7,
  },
  {
    id: 't3_7plus_no_a',
    tier: 3,
    type: 'MIN_LENGTH_NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: '7+ LETTERS · NO LETTER "A"',
    sublabel: 'Long word without a single A',
    highlightToken: '7+ · NO A',
    param: 'A',
    minLength: 7,
  },
  {
    id: 't3_7plus_no_s',
    tier: 3,
    type: 'MIN_LENGTH_NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: '7+ LETTERS · NO LETTER "S"',
    sublabel: 'Long word without a single S',
    highlightToken: '7+ · NO S',
    param: 'S',
    minLength: 7,
  },
  {
    id: 't3_no_e_or_s',
    tier: 3,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "E" OR "S" (5+ LETTERS)',
    sublabel: '5+ letters with zero E and zero S',
    highlightToken: 'NO E / S',
    param: 'E',
    param2: 'S',
    minLength: 5,
  },
  {
    id: 't3_no_a_or_o',
    tier: 3,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "A" OR "O" (5+ LETTERS)',
    sublabel: '5+ letters with zero A and zero O',
    highlightToken: 'NO A / O',
    param: 'A',
    param2: 'O',
    minLength: 5,
  },
  {
    id: 't3_no_r_or_t',
    tier: 3,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "R" OR "T" (5+ LETTERS)',
    sublabel: '5+ letters with zero R and zero T',
    highlightToken: 'NO R / T',
    param: 'R',
    param2: 'T',
    minLength: 5,
  },
  {
    id: 't3_no_e_a_i',
    tier: 3,
    type: 'NO_THREE_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "E", "A", OR "I" (4+)',
    sublabel: '4+ letters using zero E, A, or I (e.g. CLOUD, STORM)',
    highlightToken: 'NO E/A/I',
    param: 'E',
    param2: 'A',
    param3: 'I',
    minLength: 4,
  },
  {
    id: 't3_no_r_s_t',
    tier: 3,
    type: 'NO_THREE_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "R", "S", OR "T" (5+)',
    sublabel: '5+ letters without R, S, or T',
    highlightToken: 'NO R/S/T',
    param: 'R',
    param2: 'S',
    param3: 'T',
    minLength: 5,
  },
  {
    id: 't3_exact_1_vowel_5',
    tier: 3,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 1 VOWEL (5+ LETTERS)',
    sublabel: '5+ letters with only one vowel total (e.g. STORM, CRISP)',
    highlightToken: '1 V · 5+',
    count: 1,
    minLength: 5,
  },
  {
    id: 't3_exact_4_vowels',
    tier: 3,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 4 VOWELS (TOTAL)',
    sublabel: 'Exactly 4 total vowels from A, E, I, O, U (repeats count · e.g. QUEUE, AUDIO)',
    highlightToken: '4 VOWELS',
    count: 4,
    minLength: 4,
  },
  {
    id: 't3_distinct_4_vowels',
    tier: 3,
    type: 'DISTINCT_VOWELS',
    categoryGroup: 'VOWELS',
    label: '4 DIFFERENT VOWELS',
    sublabel: '4 UNIQUE vowels from A, E, I, O, U (repeats don’t count · e.g. AUDIO, ADIEU)',
    highlightToken: '4 DIFF V',
    count: 4,
    minLength: 4,
  },
  {
    id: 't3_single_vowel_type',
    tier: 3,
    type: 'SINGLE_VOWEL_TYPE',
    categoryGroup: 'VOWELS',
    label: 'ONLY ONE VOWEL TYPE (5+)',
    sublabel: '5+ letters using just 1 kind of vowel (e.g. BANANA, GREEN)',
    highlightToken: '1 V TYPE',
    minLength: 5,
  },
  {
    id: 't3_more_vowels_than_consonants',
    tier: 3,
    type: 'MORE_VOWELS_THAN_CONSONANTS',
    categoryGroup: 'VOWELS',
    label: 'MORE VOWELS THAN CONSONANTS',
    sublabel: '4+ letters with more vowels than consonants (e.g. AUDIO, OCEAN)',
    highlightToken: 'V > C',
    minLength: 4,
  },
  {
    id: 't3_min_6_consonants',
    tier: 3,
    type: 'MIN_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: '6+ CONSONANTS',
    sublabel: 'Must contain at least 6 consonants',
    highlightToken: '6+ C',
    count: 6,
  },
  {
    id: 't3_exact_5_consonants',
    tier: 3,
    type: 'EXACT_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'EXACTLY 5 CONSONANTS',
    sublabel: 'Must contain exactly 5 consonants total',
    highlightToken: '5 C',
    count: 5,
    minLength: 6,
  },
  {
    id: 't3_alternating_vc',
    tier: 3,
    type: 'ALTERNATING_VC',
    categoryGroup: 'CONSONANTS',
    label: 'ALTERNATING VOWEL/CONSONANT',
    sublabel: '5+ letters switching C-V-C-V... (e.g. TIGER, LEMON, WATER)',
    highlightToken: 'C-V-C-V',
    minLength: 5,
  },
  {
    id: 't3_unique_7',
    tier: 3,
    type: 'UNIQUE_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'ALL UNIQUE LETTERS (7+)',
    sublabel: '7+ letters with zero repeated letters',
    highlightToken: '7+ UNIQUE',
    minLength: 7,
  },
  {
    id: 't3_repeated_letter_3',
    tier: 3,
    type: 'REPEATED_LETTER_MIN',
    categoryGroup: 'STRUCTURE',
    label: 'ONE LETTER USED 3+ TIMES',
    sublabel: 'Same letter appears 3+ times (e.g. BANANA, CHEESE, PEPPER)',
    highlightToken: '3× SAME',
    count: 3,
    minLength: 5,
  },
  {
    id: 't3_middle_letter_r',
    tier: 3,
    type: 'MIDDLE_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'MIDDLE LETTER IS "R"',
    sublabel: 'Odd-length word (5+) with R dead center',
    highlightToken: '··R··',
    param: 'R',
    minLength: 5,
  },
  {
    id: 't3_contains_all_b_e_r',
    tier: 3,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "B", "E", & "R"',
    sublabel: 'Must include B, E, and R anywhere',
    highlightToken: 'B + E + R',
    param: 'B',
    param2: 'E',
    param3: 'R',
  },
  {
    id: 't3_contains_all_g_r_n',
    tier: 3,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "G", "R", & "N"',
    sublabel: 'Must include G, R, and N anywhere',
    highlightToken: 'G + R + N',
    param: 'G',
    param2: 'R',
    param3: 'N',
  },
  {
    id: 't3_b_before_r',
    tier: 3,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"B" BEFORE "R"',
    sublabel: 'Must contain B appearing earlier than R',
    highlightToken: 'B → R',
    param: 'B',
    param2: 'R',
    minLength: 5,
  },
  {
    id: 't3_contains_jqz',
    tier: 3,
    type: 'CONTAINS_ANY',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "J", "Q", OR "Z"',
    sublabel: 'Must include at least one J, Q, or Z',
    highlightToken: 'J / Q / Z',
    param: 'J',
    param2: 'Q',
    param3: 'Z',
  },
  {
    id: 't3_contains_z_4',
    tier: 3,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "Z" (4+ LETTERS)',
    sublabel: '4+ letters containing Z anywhere',
    highlightToken: 'Z · 4+',
    param: 'Z',
    minLength: 4,
  },
  {
    id: 't3_contains_x_4',
    tier: 3,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "X" (4+ LETTERS)',
    sublabel: '4+ letters containing X anywhere',
    highlightToken: 'X · 4+',
    param: 'X',
    minLength: 4,
  },
  {
    id: 't3_two_double_letters',
    tier: 3,
    type: 'TWO_DOUBLE_LETTERS',
    categoryGroup: 'SPECIAL',
    label: 'TWO DOUBLE LETTERS',
    sublabel: 'Two double-letter pairs (e.g. COFFEE, BALLOON, RACCOON)',
    highlightToken: 'AA + BB',
    minLength: 6,
  },
  {
    id: 't3_first_half_alphabet',
    tier: 3,
    type: 'FIRST_HALF_ALPHABET',
    categoryGroup: 'SPECIAL',
    label: 'ONLY LETTERS A–M (4+)',
    sublabel: '4+ letters using only A through M (e.g. FLAME, MAGIC)',
    highlightToken: 'A–M ONLY',
    minLength: 4,
  },
  {
    id: 't3_second_half_alphabet',
    tier: 3,
    type: 'SECOND_HALF_ALPHABET',
    categoryGroup: 'SPECIAL',
    label: 'ONLY LETTERS N–Z (4+)',
    sublabel: '4+ letters using only N through Z (e.g. SNOW, STORM)',
    highlightToken: 'N–Z ONLY',
    minLength: 4,
  },
  {
    id: 't3_top_keyboard_row',
    tier: 3,
    type: 'TOP_KEYBOARD_ROW',
    categoryGroup: 'SPECIAL',
    label: 'TOP KEYBOARD ROW ONLY',
    sublabel: '4+ letters from Q W E R T Y U I O P only (e.g. POWER, QUIET)',
    highlightToken: 'QWERTYUIOP',
    minLength: 4,
  },
  {
    id: 't3_scrabble_14',
    tier: 3,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '14+ SCRABBLE POINTS',
    sublabel: 'High-value word scoring 14+ Scrabble points',
    highlightToken: '14+ PTS',
    count: 14,
  },
  {
    id: 't3_same_start_end_5',
    tier: 3,
    type: 'SAME_START_END',
    categoryGroup: 'SPECIAL',
    label: 'SAME START & END (5+)',
    sublabel: '5+ letters starting & ending with same letter',
    highlightToken: 'A····A',
    minLength: 5,
  },
  // --- Tier 3 Compound (2-in-1) Rules ---
  {
    id: 't3_exact_5_3plus_vowels',
    tier: 3,
    type: 'EXACT_LENGTH_MIN_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '5 LETTERS · 3+ VOWELS',
    sublabel: 'Exactly 5 letters with at least 3 vowels (e.g. OCEAN, EAGLE)',
    highlightToken: '5L · 3+V',
    exactLength: 5,
    count: 3,
  },
  {
    id: 't3_exact_6_3_vowels',
    tier: 3,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · EXACTLY 3 VOWELS',
    sublabel: 'Exactly 6 letters with exactly 3 vowels (e.g. ORANGE, BANANA)',
    highlightToken: '6L · 3V',
    exactLength: 6,
    count: 3,
  },
  {
    id: 't3_exact_7_3_vowels',
    tier: 3,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '7 LETTERS · EXACTLY 3 VOWELS',
    sublabel: 'Exactly 7 letters with exactly 3 vowels',
    highlightToken: '7L · 3V',
    exactLength: 7,
    count: 3,
  },
  {
    id: 't3_exact_6_starts_t',
    tier: 3,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · STARTS "T"',
    sublabel: 'Exactly 6 letters starting with T',
    highlightToken: '6L · T',
    exactLength: 6,
    param: 'T',
  },
  {
    id: 't3_exact_6_starts_m',
    tier: 3,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · STARTS "M"',
    sublabel: 'Exactly 6 letters starting with M',
    highlightToken: '6L · M',
    exactLength: 6,
    param: 'M',
  },
  {
    id: 't3_exact_6_ends_r',
    tier: 3,
    type: 'EXACT_LENGTH_ENDS',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · ENDS "R"',
    sublabel: 'Exactly 6 letters ending with R',
    highlightToken: '6L · R',
    exactLength: 6,
    param: 'R',
  },
  {
    id: 't3_exact_6_double',
    tier: 3,
    type: 'EXACT_LENGTH_DOUBLE',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · DOUBLE LETTER',
    sublabel: 'Exactly 6 letters with a double letter (e.g. RABBIT, SUMMER)',
    highlightToken: '6L · AA',
    exactLength: 6,
  },
  {
    id: 't3_exact_6_no_e',
    tier: 3,
    type: 'EXACT_LENGTH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · NO LETTER "E"',
    sublabel: 'Exactly 6 letters with zero E (e.g. DRAGON, ISLAND)',
    highlightToken: '6L · NO E',
    exactLength: 6,
    param: 'E',
  },
  {
    id: 't3_starts_c_no_e',
    tier: 3,
    type: 'STARTS_WITH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: 'STARTS "C" · NO LETTER "E"',
    sublabel: '5+ letters starting with C and zero E',
    highlightToken: 'C · NO E',
    param: 'C',
    param2: 'E',
    minLength: 5,
  },
  {
    id: 't3_contains_s_3_vowels',
    tier: 3,
    type: 'CONTAINS_WITH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: 'CONTAINS "S" · 3+ VOWELS',
    sublabel: 'Must include S and at least 3 vowels',
    highlightToken: 'S · 3+V',
    param: 'S',
    count: 3,
  },

  // ===================== EXTRA NUMBER RULES (Tiers 1–3) =====================
  {
    id: 't1_num_exact_2_vowels',
    tier: 1,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 2 VOWELS',
    sublabel: '4+ letters with exactly 2 vowels (A,E,I,O,U)',
    highlightToken: '2 VOWELS',
    count: 2,
    minLength: 4,
  },
  {
    id: 't1_num_scrabble_8',
    tier: 1,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '8+ SCRABBLE POINTS',
    sublabel: 'Letter values must add up to at least 8',
    highlightToken: '8+ PTS',
    count: 8,
  },
  {
    id: 't1_num_distinct_4',
    tier: 1,
    type: 'EXACT_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'EXACTLY 4 UNIQUE LETTERS',
    sublabel: 'Uses 4 different letters (repeats allowed)',
    highlightToken: '4 UNIQUE',
    count: 4,
    minLength: 4,
  },
  {
    id: 't1_num_mult_3',
    tier: 1,
    type: 'LENGTH_MULTIPLE',
    categoryGroup: 'LENGTH',
    label: 'MULTIPLE OF 3 LETTERS',
    sublabel: 'Word length must be 3, 6, 9, or 12 letters',
    highlightToken: '3 · 6 · 9 · 12',
    count: 3,
    minLength: 3,
  },
  {
    id: 't2_num_exact_7_len',
    tier: 2,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: 'EXACTLY 7 LETTERS',
    sublabel: 'Must be a 7-letter word',
    highlightToken: '7 LETTERS',
    exactLength: 7,
  },
  {
    id: 't2_num_exact_3_vowels',
    tier: 2,
    type: 'EXACT_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'EXACTLY 3 VOWELS',
    sublabel: '5+ letters with exactly 3 vowels',
    highlightToken: '3 VOWELS',
    count: 3,
    minLength: 5,
  },
  {
    id: 't2_num_distinct_5',
    tier: 2,
    type: 'EXACT_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'EXACTLY 5 UNIQUE LETTERS',
    sublabel: 'Uses 5 different letters (repeats allowed)',
    highlightToken: '5 UNIQUE',
    count: 5,
    minLength: 5,
  },
  {
    id: 't2_num_min_6_distinct',
    tier: 2,
    type: 'MIN_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: '6+ UNIQUE LETTERS',
    sublabel: 'At least 6 different letters in the word',
    highlightToken: '6+ UNIQUE',
    count: 6,
  },
  {
    id: 't2_num_mult_4',
    tier: 2,
    type: 'LENGTH_MULTIPLE',
    categoryGroup: 'LENGTH',
    label: 'MULTIPLE OF 4 LETTERS',
    sublabel: 'Word length must be 4, 8, or 12 letters',
    highlightToken: '4 · 8 · 12',
    count: 4,
    minLength: 4,
  },
  {
    id: 't2_num_scrabble_11',
    tier: 2,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '11+ SCRABBLE POINTS',
    sublabel: 'Letter values must add up to at least 11',
    highlightToken: '11+ PTS',
    count: 11,
  },
  {
    id: 't2_num_6l_4c',
    tier: 2,
    type: 'EXACT_LENGTH_CONSONANTS',
    categoryGroup: 'COMPOUND',
    label: '6 LETTERS · 4 CONSONANTS',
    sublabel: 'Exactly 6 letters and exactly 4 consonants',
    highlightToken: '6L · 4C',
    exactLength: 6,
    count: 4,
  },
  {
    id: 't2_num_cons_plus_2',
    tier: 2,
    type: 'CONSONANTS_MINUS_VOWELS_MIN',
    categoryGroup: 'CONSONANTS',
    label: '2+ MORE CONSONANTS THAN VOWELS',
    sublabel: '5+ letters · consonants beat vowels by 2+',
    highlightToken: 'C - V >= 2',
    count: 2,
    minLength: 5,
  },
  {
    id: 't3_num_7l_5c',
    tier: 3,
    type: 'EXACT_LENGTH_CONSONANTS',
    categoryGroup: 'COMPOUND',
    label: '7 LETTERS · 5 CONSONANTS',
    sublabel: 'Exactly 7 letters and exactly 5 consonants',
    highlightToken: '7L · 5C',
    exactLength: 7,
    count: 5,
  },
  {
    id: 't3_num_distinct_6',
    tier: 3,
    type: 'EXACT_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'EXACTLY 6 UNIQUE LETTERS',
    sublabel: 'Uses 6 different letters (repeats allowed)',
    highlightToken: '6 UNIQUE',
    count: 6,
    minLength: 6,
  },
  {
    id: 't3_num_min_7_distinct',
    tier: 3,
    type: 'MIN_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: '7+ UNIQUE LETTERS',
    sublabel: 'At least 7 different letters in the word',
    highlightToken: '7+ UNIQUE',
    count: 7,
  },
  {
    id: 't3_num_scrabble_13',
    tier: 3,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '13+ SCRABBLE POINTS',
    sublabel: 'Letter values must add up to at least 13',
    highlightToken: '13+ PTS',
    count: 13,
  },
  {
    id: 't3_num_scrabble_range_10_14',
    tier: 3,
    type: 'SCRABBLE_SCORE_RANGE',
    categoryGroup: 'SPECIAL',
    label: '10–14 SCRABBLE POINTS',
    sublabel: 'Total Scrabble letter score between 10 and 14',
    highlightToken: '10–14 PTS',
    minLength: 10,
    maxLength: 14,
  },
  {
    id: 't3_num_2_repeated_letters',
    tier: 3,
    type: 'EXACT_REPEATED_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: '2+ DIFFERENT REPEATED LETTERS',
    sublabel: 'At least 2 separate letters appear twice or more',
    highlightToken: '2+ REPEATS',
    count: 2,
    minLength: 6,
  },
  {
    id: 't3_num_cons_plus_3',
    tier: 3,
    type: 'CONSONANTS_MINUS_VOWELS_MIN',
    categoryGroup: 'CONSONANTS',
    label: '3+ MORE CONSONANTS THAN VOWELS',
    sublabel: '6+ letters · consonants beat vowels by 3+',
    highlightToken: 'C - V >= 3',
    count: 3,
    minLength: 6,
  },

  // ===================== TIER 4 (Waves 6+: EXTREME / OVERDRIVE) =====================
  {
    id: 't4_num_exact_9_len',
    tier: 4,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: 'EXACTLY 9 LETTERS',
    sublabel: 'Must be an exact 9-letter word',
    highlightToken: '9 LETTERS',
    exactLength: 9,
  },
  {
    id: 't4_num_exact_10_len',
    tier: 4,
    type: 'EXACT_LENGTH',
    categoryGroup: 'LENGTH',
    label: 'EXACTLY 10 LETTERS',
    sublabel: 'Must be an exact 10-letter word',
    highlightToken: '10 LETTERS',
    exactLength: 10,
  },
  {
    id: 't4_num_min_9_len',
    tier: 4,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '9+ LETTERS LONG',
    sublabel: 'Must be 9 or more letters long',
    highlightToken: '9+ LETTERS',
    minLength: 9,
  },
  {
    id: 't4_num_min_10_len',
    tier: 4,
    type: 'MIN_LENGTH',
    categoryGroup: 'LENGTH',
    label: '10+ LETTERS LONG',
    sublabel: 'Must be 10 or more letters long',
    highlightToken: '10+ LETTERS',
    minLength: 10,
  },
  {
    id: 't4_num_8l_5c',
    tier: 4,
    type: 'EXACT_LENGTH_CONSONANTS',
    categoryGroup: 'COMPOUND',
    label: '8 LETTERS · 5 CONSONANTS',
    sublabel: 'Exactly 8 letters and exactly 5 consonants',
    highlightToken: '8L · 5C',
    exactLength: 8,
    count: 5,
  },
  {
    id: 't4_num_8l_3v',
    tier: 4,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '8 LETTERS · 3 VOWELS',
    sublabel: 'Exactly 8 letters and exactly 3 vowels',
    highlightToken: '8L · 3V',
    exactLength: 8,
    count: 3,
  },
  {
    id: 't4_num_8l_4v',
    tier: 4,
    type: 'EXACT_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '8 LETTERS · 4 VOWELS',
    sublabel: 'Exactly 8 letters and exactly 4 vowels',
    highlightToken: '8L · 4V',
    exactLength: 8,
    count: 4,
  },
  {
    id: 't4_num_9l_4v',
    tier: 4,
    type: 'MIN_LENGTH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: '9+ LETTERS · 4+ VOWELS',
    sublabel: 'At least 9 letters and at least 4 vowels',
    highlightToken: '9+L · 4+V',
    minLength: 9,
    count: 4,
  },
  {
    id: 't4_num_8l_6c',
    tier: 4,
    type: 'MIN_LENGTH_CONSONANTS',
    categoryGroup: 'COMPOUND',
    label: '8+ LETTERS · 6+ CONSONANTS',
    sublabel: 'At least 8 letters and at least 6 consonants',
    highlightToken: '8+L · 6+C',
    minLength: 8,
    count: 6,
  },
  {
    id: 't4_num_exact_6_consonants',
    tier: 4,
    type: 'EXACT_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: 'EXACTLY 6 CONSONANTS',
    sublabel: '7+ letters with exactly 6 consonants',
    highlightToken: '6 CONSONANTS',
    count: 6,
    minLength: 7,
  },
  {
    id: 't4_num_min_7_consonants',
    tier: 4,
    type: 'MIN_CONSONANTS',
    categoryGroup: 'CONSONANTS',
    label: '7+ CONSONANTS',
    sublabel: 'Must contain at least 7 consonants',
    highlightToken: '7+ CONS',
    count: 7,
  },
  {
    id: 't4_num_min_4_vowels',
    tier: 4,
    type: 'MIN_VOWELS',
    categoryGroup: 'VOWELS',
    label: '4+ VOWELS · 8+ LETTERS',
    sublabel: 'At least 8 letters with 4 or more vowels',
    highlightToken: '4+ VOWELS',
    count: 4,
    minLength: 8,
  },
  {
    id: 't4_num_min_8_distinct',
    tier: 4,
    type: 'MIN_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: '8+ UNIQUE LETTERS',
    sublabel: 'At least 8 different letters in one word',
    highlightToken: '8+ UNIQUE',
    count: 8,
  },
  {
    id: 't4_num_exact_7_distinct',
    tier: 4,
    type: 'EXACT_DISTINCT_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: 'EXACTLY 7 UNIQUE LETTERS',
    sublabel: 'Uses 7 different letters (repeats allowed)',
    highlightToken: '7 UNIQUE',
    count: 7,
    minLength: 7,
  },
  {
    id: 't4_num_unique_8',
    tier: 4,
    type: 'UNIQUE_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: '8+ LETTERS · ZERO REPEATS',
    sublabel: '8+ letters where every letter is unique',
    highlightToken: '8+ ISOGRAM',
    minLength: 8,
  },
  {
    id: 't4_num_scrabble_15',
    tier: 4,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '15+ SCRABBLE POINTS',
    sublabel: 'High-value word scoring 15+ Scrabble points',
    highlightToken: '15+ PTS',
    count: 15,
  },
  {
    id: 't4_num_scrabble_17',
    tier: 4,
    type: 'SCRABBLE_SCORE_MIN',
    categoryGroup: 'SPECIAL',
    label: '17+ SCRABBLE POINTS',
    sublabel: 'Monster word scoring 17+ Scrabble points',
    highlightToken: '17+ PTS',
    count: 17,
  },
  {
    id: 't4_num_triple_letter',
    tier: 4,
    type: 'REPEATED_LETTER_MIN',
    categoryGroup: 'STRUCTURE',
    label: '1 LETTER USED 3+ TIMES',
    sublabel: '6+ letters · one letter appears at least 3 times',
    highlightToken: '3× LETTER',
    count: 3,
    minLength: 6,
  },
  {
    id: 't4_num_2_repeated_7l',
    tier: 4,
    type: 'EXACT_REPEATED_LETTERS',
    categoryGroup: 'STRUCTURE',
    label: '7+ LETTERS · 2+ REPEATED LETTERS',
    sublabel: 'At least 2 different letters appear 2+ times',
    highlightToken: '7+L · 2× REP',
    count: 2,
    minLength: 7,
  },
  {
    id: 't4_num_cons_plus_4',
    tier: 4,
    type: 'CONSONANTS_MINUS_VOWELS_MIN',
    categoryGroup: 'CONSONANTS',
    label: '4+ MORE CONSONANTS THAN VOWELS',
    sublabel: '7+ letters · consonants beat vowels by 4+',
    highlightToken: 'C - V >= 4',
    count: 4,
    minLength: 7,
  },
  {
    id: 't4_num_mult_3_min_9',
    tier: 4,
    type: 'LENGTH_MULTIPLE',
    categoryGroup: 'LENGTH',
    label: '9 OR 12 LETTERS (MULTIPLE OF 3)',
    sublabel: 'Must be 9 or 12 letters long',
    highlightToken: '9 · 12',
    count: 3,
    minLength: 9,
  },
  {
    id: 't4_num_7l_no_e',
    tier: 4,
    type: 'EXACT_LENGTH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: '7 LETTERS · NO LETTER "E"',
    sublabel: 'Exactly 7 letters with zero E',
    highlightToken: '7L · NO E',
    exactLength: 7,
    param: 'E',
  },
  {
    id: 't4_num_8l_no_e',
    tier: 4,
    type: 'MIN_LENGTH_NO_LETTER',
    categoryGroup: 'COMPOUND',
    label: '8+ LETTERS · NO LETTER "E"',
    sublabel: 'At least 8 letters with zero E',
    highlightToken: '8+L · NO E',
    minLength: 8,
    param: 'E',
  },
  {
    id: 't4_num_8l_double',
    tier: 4,
    type: 'EXACT_LENGTH_DOUBLE',
    categoryGroup: 'COMPOUND',
    label: '8 LETTERS · DOUBLE LETTER',
    sublabel: 'Exactly 8 letters containing a double letter',
    highlightToken: '8L · AA',
    exactLength: 8,
  },
  {
    id: 't4_num_no_e_no_a_6l',
    tier: 4,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: '6+ LETTERS · NO "E" OR "A"',
    sublabel: '6+ letters with zero E and zero A',
    highlightToken: '6+L · NO E/A',
    param: 'E',
    param2: 'A',
    minLength: 6,
  },
  {
    id: 't4_num_distinct_4_vowels',
    tier: 4,
    type: 'DISTINCT_VOWELS',
    categoryGroup: 'VOWELS',
    label: '4+ DIFFERENT VOWELS',
    sublabel: '7+ letters using 4 different vowels (A,E,I,O,U)',
    highlightToken: '4 DIFF VOWELS',
    count: 4,
    minLength: 7,
  },
  // ===================== TIER 4 VARIETY EXPANSION (Non-Length & Multi-Category) =====================
  {
    id: 't4_sub_ght',
    tier: 4,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "GHT"',
    sublabel: 'Must include the sequence G-H-T',
    highlightToken: 'GHT',
    param: 'GHT',
  },
  {
    id: 't4_sub_nce',
    tier: 4,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "NCE"',
    sublabel: 'Must include the sequence N-C-E',
    highlightToken: 'NCE',
    param: 'NCE',
  },
  {
    id: 't4_sub_que',
    tier: 4,
    type: 'CONTAINS',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "QUE"',
    sublabel: 'Must include the sequence Q-U-E',
    highlightToken: 'QUE',
    param: 'QUE',
  },
  {
    id: 't4_sub_str_7',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "STR" (7+ LETTERS)',
    sublabel: '7+ letters containing S-T-R',
    highlightToken: 'STR · 7+',
    param: 'STR',
    minLength: 7,
  },
  {
    id: 't4_sub_tch_6',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "TCH" (6+ LETTERS)',
    sublabel: '6+ letters containing T-C-H',
    highlightToken: 'TCH · 6+',
    param: 'TCH',
    minLength: 6,
  },
  {
    id: 't4_sub_ch_7',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "CH" (7+ LETTERS)',
    sublabel: '7+ letters containing C-H',
    highlightToken: 'CH · 7+',
    param: 'CH',
    minLength: 7,
  },
  {
    id: 't4_sub_ph_6',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "PH" (6+ LETTERS)',
    sublabel: '6+ letters containing P-H',
    highlightToken: 'PH · 6+',
    param: 'PH',
    minLength: 6,
  },
  {
    id: 't4_sub_qu_6',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'SUBSTRING',
    label: 'CONTAINS "QU" (6+ LETTERS)',
    sublabel: '6+ letters containing Q-U',
    highlightToken: 'QU · 6+',
    param: 'QU',
    minLength: 6,
  },
  {
    id: 't4_affix_starts_c_ends_n_6',
    tier: 4,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "C" · ENDS "N" (6+)',
    sublabel: '6+ letters starting with C and ending with N',
    highlightToken: 'C ... N',
    param: 'C',
    param2: 'N',
    minLength: 6,
  },
  {
    id: 't4_affix_starts_s_ends_e_7',
    tier: 4,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "S" · ENDS "E" (7+)',
    sublabel: '7+ letters starting with S and ending with E',
    highlightToken: 'S ... E',
    param: 'S',
    param2: 'E',
    minLength: 7,
  },
  {
    id: 't4_affix_starts_p_ends_r_6',
    tier: 4,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "P" · ENDS "R" (6+)',
    sublabel: '6+ letters starting with P and ending with R',
    highlightToken: 'P ... R',
    param: 'P',
    param2: 'R',
    minLength: 6,
  },
  {
    id: 't4_affix_starts_b_ends_t_6',
    tier: 4,
    type: 'STARTS_AND_ENDS',
    categoryGroup: 'AFFIX',
    label: 'STARTS "B" · ENDS "T" (6+)',
    sublabel: '6+ letters starting with B and ending with T',
    highlightToken: 'B ... T',
    param: 'B',
    param2: 'T',
    minLength: 6,
  },
  {
    id: 't4_affix_ends_tion_7',
    tier: 4,
    type: 'ENDS_WITH_MIN_LENGTH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "TION" (7+)',
    sublabel: '7+ letters ending in T-I-O-N',
    highlightToken: '-TION · 7+',
    param: 'TION',
    minLength: 7,
  },
  {
    id: 't4_affix_ends_ous_7',
    tier: 4,
    type: 'ENDS_WITH_MIN_LENGTH',
    categoryGroup: 'AFFIX',
    label: 'ENDS WITH "OUS" (7+)',
    sublabel: '7+ letters ending in O-U-S',
    highlightToken: '-OUS · 7+',
    param: 'OUS',
    minLength: 7,
  },
  {
    id: 't4_rare_q_5',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "Q" (5+ LETTERS)',
    sublabel: '5+ letters containing the letter Q',
    highlightToken: 'Q · 5+',
    param: 'Q',
    minLength: 5,
  },
  {
    id: 't4_rare_z_5',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "Z" (5+ LETTERS)',
    sublabel: '5+ letters containing the letter Z',
    highlightToken: 'Z · 5+',
    param: 'Z',
    minLength: 5,
  },
  {
    id: 't4_rare_x_5',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "X" (5+ LETTERS)',
    sublabel: '5+ letters containing the letter X',
    highlightToken: 'X · 5+',
    param: 'X',
    minLength: 5,
  },
  {
    id: 't4_rare_j_5',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "J" (5+ LETTERS)',
    sublabel: '5+ letters containing the letter J',
    highlightToken: 'J · 5+',
    param: 'J',
    minLength: 5,
  },
  {
    id: 't4_rare_k_7',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "K" (7+ LETTERS)',
    sublabel: '7+ letters containing the letter K',
    highlightToken: 'K · 7+',
    param: 'K',
    minLength: 7,
  },
  {
    id: 't4_rare_v_7',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "V" (7+ LETTERS)',
    sublabel: '7+ letters containing the letter V',
    highlightToken: 'V · 7+',
    param: 'V',
    minLength: 7,
  },
  {
    id: 't4_rare_w_7',
    tier: 4,
    type: 'CONTAINS_MIN_LENGTH',
    categoryGroup: 'RARE_LETTERS',
    label: 'CONTAINS "W" (7+ LETTERS)',
    sublabel: '7+ letters containing the letter W',
    highlightToken: 'W · 7+',
    param: 'W',
    minLength: 7,
  },
  {
    id: 't4_combo_c_r_t',
    tier: 4,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "C", "R", & "T"',
    sublabel: '6+ letters containing C, R, and T',
    highlightToken: 'C · R · T',
    param: 'C',
    param2: 'R',
    param3: 'T',
    minLength: 6,
  },
  {
    id: 't4_combo_p_r_s',
    tier: 4,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "P", "R", & "S"',
    sublabel: '6+ letters containing P, R, and S',
    highlightToken: 'P · R · S',
    param: 'P',
    param2: 'R',
    param3: 'S',
    minLength: 6,
  },
  {
    id: 't4_combo_m_n_t',
    tier: 4,
    type: 'CONTAINS_ALL_THREE',
    categoryGroup: 'LETTER_COMBO',
    label: 'CONTAINS "M", "N", & "T"',
    sublabel: '6+ letters containing M, N, and T',
    highlightToken: 'M · N · T',
    param: 'M',
    param2: 'N',
    param3: 'T',
    minLength: 6,
  },
  {
    id: 't4_combo_k_before_e',
    tier: 4,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"K" BEFORE "E" (6+)',
    sublabel: '6+ letters where K appears before E',
    highlightToken: 'K -> E',
    param: 'K',
    param2: 'E',
    minLength: 6,
  },
  {
    id: 't4_combo_v_before_r',
    tier: 4,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"V" BEFORE "R" (6+)',
    sublabel: '6+ letters where V appears before R',
    highlightToken: 'V -> R',
    param: 'V',
    param2: 'R',
    minLength: 6,
  },
  {
    id: 't4_combo_g_before_n',
    tier: 4,
    type: 'LETTER_BEFORE_LETTER',
    categoryGroup: 'LETTER_COMBO',
    label: '"G" BEFORE "N" (6+)',
    sublabel: '6+ letters where G appears before N',
    highlightToken: 'G -> N',
    param: 'G',
    param2: 'N',
    minLength: 6,
  },
  {
    id: 't4_combo_f_and_r_7',
    tier: 4,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'BOTH "F" & "R" (7+)',
    sublabel: '7+ letters containing both F and R',
    highlightToken: 'F + R · 7+',
    param: 'F',
    param2: 'R',
    minLength: 7,
  },
  {
    id: 't4_combo_w_and_r_6',
    tier: 4,
    type: 'CONTAINS_BOTH',
    categoryGroup: 'LETTER_COMBO',
    label: 'BOTH "W" & "R" (6+)',
    sublabel: '6+ letters containing both W and R',
    highlightToken: 'W + R · 6+',
    param: 'W',
    param2: 'R',
    minLength: 6,
  },
  {
    id: 't4_forb_no_e_s_6',
    tier: 4,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: '6+ LETTERS · NO "E" OR "S"',
    sublabel: '6+ letters with zero E and zero S',
    highlightToken: 'NO E/S · 6+',
    param: 'E',
    param2: 'S',
    minLength: 6,
  },
  {
    id: 't4_forb_no_e_r_6',
    tier: 4,
    type: 'NO_TWO_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: '6+ LETTERS · NO "E" OR "R"',
    sublabel: '6+ letters with zero E and zero R',
    highlightToken: 'NO E/R · 6+',
    param: 'E',
    param2: 'R',
    minLength: 6,
  },
  {
    id: 't4_forb_no_e_a_s_5',
    tier: 4,
    type: 'NO_THREE_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "E", "A", OR "S" (5+)',
    sublabel: '5+ letters with zero E, A, or S',
    highlightToken: 'NO E/A/S',
    param: 'E',
    param2: 'A',
    param3: 'S',
    minLength: 5,
  },
  {
    id: 't4_forb_no_e_t_r_5',
    tier: 4,
    type: 'NO_THREE_LETTERS',
    categoryGroup: 'FORBIDDEN',
    label: 'NO "E", "T", OR "R" (5+)',
    sublabel: '5+ letters with zero E, T, or R',
    highlightToken: 'NO E/T/R',
    param: 'E',
    param2: 'T',
    param3: 'R',
    minLength: 5,
  },
  {
    id: 't4_forb_starts_s_no_e_6',
    tier: 4,
    type: 'STARTS_WITH_NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'STARTS "S" · NO "E" (6+)',
    sublabel: '6+ letters starting with S and zero E',
    highlightToken: 'S · NO E',
    param: 'S',
    param2: 'E',
    minLength: 6,
  },
  {
    id: 't4_forb_starts_p_no_e_6',
    tier: 4,
    type: 'STARTS_WITH_NO_LETTER',
    categoryGroup: 'FORBIDDEN',
    label: 'STARTS "P" · NO "E" (6+)',
    sublabel: '6+ letters starting with P and zero E',
    highlightToken: 'P · NO E',
    param: 'P',
    param2: 'E',
    minLength: 6,
  },
  {
    id: 't4_spec_same_start_end_6',
    tier: 4,
    type: 'SAME_START_END',
    categoryGroup: 'SPECIAL',
    label: 'SAME START & END (6+)',
    sublabel: '6+ letters starting and ending with the same letter',
    highlightToken: 'A ... A',
    minLength: 6,
  },
  {
    id: 't4_spec_two_double_7',
    tier: 4,
    type: 'TWO_DOUBLE_LETTERS',
    categoryGroup: 'SPECIAL',
    label: 'TWO DOUBLE LETTERS (7+)',
    sublabel: '7+ letters with 2 separate double-letter pairs',
    highlightToken: 'AA + BB',
    minLength: 7,
  },
  {
    id: 't4_spec_first_half_6',
    tier: 4,
    type: 'FIRST_HALF_ALPHABET',
    categoryGroup: 'SPECIAL',
    label: 'ONLY LETTERS A–M (6+)',
    sublabel: '6+ letters using only A through M',
    highlightToken: 'A–M · 6+',
    minLength: 6,
  },
  {
    id: 't4_spec_second_half_5',
    tier: 4,
    type: 'SECOND_HALF_ALPHABET',
    categoryGroup: 'SPECIAL',
    label: 'ONLY LETTERS N–Z (5+)',
    sublabel: '5+ letters using only N through Z',
    highlightToken: 'N–Z · 5+',
    minLength: 5,
  },
  {
    id: 't4_vow_double_vowel_6',
    tier: 4,
    type: 'DOUBLE_VOWEL',
    categoryGroup: 'VOWELS',
    label: 'DOUBLE VOWEL (6+ LETTERS)',
    sublabel: '6+ letters with AA, EE, II, OO, or UU',
    highlightToken: 'EE / OO · 6+',
    minLength: 6,
  },
  {
    id: 't4_vow_starts_ends_vowel_6',
    tier: 4,
    type: 'STARTS_AND_ENDS_VOWEL',
    categoryGroup: 'VOWELS',
    label: 'STARTS & ENDS VOWEL (6+)',
    sublabel: '6+ letters beginning and ending with a vowel',
    highlightToken: 'V ... V · 6+',
    minLength: 6,
  },
  {
    id: 't4_vow_single_vowel_6',
    tier: 4,
    type: 'SINGLE_VOWEL_TYPE',
    categoryGroup: 'VOWELS',
    label: 'ONLY ONE VOWEL TYPE (6+)',
    sublabel: '6+ letters using just one kind of vowel',
    highlightToken: '1 VOWEL TYPE',
    minLength: 6,
  },
  {
    id: 't4_vow_no_consec_7',
    tier: 4,
    type: 'NO_CONSECUTIVE_VOWELS',
    categoryGroup: 'VOWELS',
    label: 'NO ADJACENT VOWELS (7+)',
    sublabel: '7+ letters with no two vowels side by side',
    highlightToken: 'NO VV · 7+',
    minLength: 7,
  },
  {
    id: 't4_cons_cluster_4',
    tier: 4,
    type: 'CONSONANT_CLUSTER',
    categoryGroup: 'CONSONANTS',
    label: '4 CONSONANTS IN A ROW',
    sublabel: 'Must contain 4 consecutive consonants',
    highlightToken: 'CCCC',
    count: 4,
  },
  {
    id: 't4_cons_alternating_6',
    tier: 4,
    type: 'ALTERNATING_VC',
    categoryGroup: 'CONSONANTS',
    label: 'ALTERNATING V/C (6+)',
    sublabel: '6+ letters strictly alternating vowel & consonant',
    highlightToken: 'CVCVCV',
    minLength: 6,
  },
  {
    id: 't4_struct_mid_a_7',
    tier: 4,
    type: 'MIDDLE_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'MIDDLE LETTER IS "A" (7+)',
    sublabel: 'Odd-length 7+ word with A dead center',
    highlightToken: 'MID = A',
    param: 'A',
    minLength: 7,
  },
  {
    id: 't4_struct_mid_e_7',
    tier: 4,
    type: 'MIDDLE_LETTER',
    categoryGroup: 'STRUCTURE',
    label: 'MIDDLE LETTER IS "E" (7+)',
    sublabel: 'Odd-length 7+ word with E dead center',
    highlightToken: 'MID = E',
    param: 'E',
    minLength: 7,
  },
  {
    id: 't4_struct_2nd_u_6',
    tier: 4,
    type: 'SECOND_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND LETTER IS "U" (6+)',
    sublabel: '6+ letters with U as the 2nd letter',
    highlightToken: '_U____',
    param: 'U',
    minLength: 6,
  },
  {
    id: 't4_struct_penult_c_6',
    tier: 4,
    type: 'SECOND_TO_LAST_LETTER',
    categoryGroup: 'STRUCTURE',
    label: '2ND-TO-LAST LETTER "C" (6+)',
    sublabel: '6+ letters with C right before the final letter',
    highlightToken: '____C_',
    param: 'C',
    minLength: 6,
  },
  {
    id: 't4_comp_7l_starts_s',
    tier: 4,
    type: 'EXACT_LENGTH_STARTS',
    categoryGroup: 'COMPOUND',
    label: '7 LETTERS · STARTS "S"',
    sublabel: 'Exactly 7 letters starting with S',
    highlightToken: '7L · S...',
    exactLength: 7,
    param: 'S',
  },
  {
    id: 't4_comp_7l_ends_t',
    tier: 4,
    type: 'EXACT_LENGTH_ENDS',
    categoryGroup: 'COMPOUND',
    label: '7 LETTERS · ENDS "T"',
    sublabel: 'Exactly 7 letters ending with T',
    highlightToken: '7L · ...T',
    exactLength: 7,
    param: 'T',
  },
  {
    id: 't4_comp_c_3v_7',
    tier: 4,
    type: 'CONTAINS_WITH_VOWELS',
    categoryGroup: 'COMPOUND',
    label: 'CONTAINS "C" · 3+ VOWELS (7+)',
    sublabel: '7+ letters containing C and 3+ vowels',
    highlightToken: 'C · 3+V · 7+',
    param: 'C',
    count: 3,
    minLength: 7,
  },
];

const VOWEL_SET = new Set(['A', 'E', 'I', 'O', 'U']);
const TOP_ROW_SET = new Set(['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P']);
const SCRABBLE_POINTS: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

function isVowel(ch: string): boolean {
  return VOWEL_SET.has(ch);
}

function isConsonant(ch: string): boolean {
  return ch >= 'A' && ch <= 'Z' && !VOWEL_SET.has(ch);
}

function countVowels(word: string): number {
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    if (VOWEL_SET.has(word[i])) count++;
  }
  return count;
}

function countDistinctVowels(word: string): number {
  const seen = new Set<string>();
  for (let i = 0; i < word.length; i++) {
    if (VOWEL_SET.has(word[i])) seen.add(word[i]);
  }
  return seen.size;
}

function countConsonants(word: string): number {
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    if (isConsonant(word[i])) count++;
  }
  return count;
}

function hasConsecutiveConsonants(word: string, needed: number): boolean {
  let streak = 0;
  for (let i = 0; i < word.length; i++) {
    if (isConsonant(word[i])) {
      streak++;
      if (streak >= needed) return true;
    } else {
      streak = 0;
    }
  }
  return false;
}

function isAlternatingVC(word: string): boolean {
  if (word.length < 2) return false;
  for (let i = 1; i < word.length; i++) {
    if (isVowel(word[i]) === isVowel(word[i - 1])) return false;
  }
  return true;
}

function countDoubleLetterPairs(word: string): number {
  let pairs = 0;
  let i = 0;
  while (i < word.length - 1) {
    if (word[i] === word[i + 1]) {
      pairs++;
      i += 2;
    } else {
      i += 1;
    }
  }
  return pairs;
}

function maxLetterFrequency(word: string): number {
  const counts: Record<string, number> = {};
  let max = 0;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const next = (counts[ch] ?? 0) + 1;
    counts[ch] = next;
    if (next > max) max = next;
  }
  return max;
}

function countSpecificLetter(word: string, target: string): number {
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    if (word[i] === target) count++;
  }
  return count;
}

function countRepeatedDistinctLetters(word: string): number {
  const counts: Record<string, number> = {};
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    counts[ch] = (counts[ch] ?? 0) + 1;
  }
  let repeated = 0;
  for (const key in counts) {
    if (counts[key] >= 2) repeated++;
  }
  return repeated;
}

function hasAlphabeticalPair(word: string): boolean {
  for (let i = 0; i < word.length - 1; i++) {
    if (word.charCodeAt(i + 1) - word.charCodeAt(i) === 1) return true;
  }
  return false;
}

function getScrabbleScore(word: string): number {
  let total = 0;
  for (let i = 0; i < word.length; i++) {
    total += SCRABBLE_POINTS[word[i]] ?? 0;
  }
  return total;
}

function isPalindrome(word: string): boolean {
  if (word.length < 3) return false;
  let left = 0;
  let right = word.length - 1;
  while (left < right) {
    if (word[left] !== word[right]) return false;
    left++;
    right--;
  }
  return true;
}

/**
 * Exact validation for every prompt rule type with zero false positives/negatives.
 */
export function validatePromptRule(word: string, rule: PromptRule): boolean {
  const clean = word.trim().toUpperCase();
  if (clean.length < 3 || !/^[A-Z]+$/.test(clean)) return false;

  switch (rule.type) {
    case 'CONTAINS':
      return !!rule.param && clean.includes(rule.param);

    case 'CONTAINS_MIN_LENGTH':
      return (
        !!rule.param &&
        clean.length >= (rule.minLength ?? 4) &&
        clean.includes(rule.param)
      );

    case 'STARTS_WITH':
      return !!rule.param && clean.startsWith(rule.param);

    case 'ENDS_WITH':
      return !!rule.param && clean.endsWith(rule.param);

    case 'EXACT_LENGTH':
      return rule.exactLength !== undefined && clean.length === rule.exactLength;

    case 'LENGTH_RANGE':
      return (
        rule.minLength !== undefined &&
        rule.maxLength !== undefined &&
        clean.length >= rule.minLength &&
        clean.length <= rule.maxLength
      );

    case 'EVEN_LENGTH':
      return clean.length >= (rule.minLength ?? 4) && clean.length % 2 === 0;

    case 'ODD_LENGTH':
      return clean.length >= (rule.minLength ?? 5) && clean.length % 2 === 1;

    case 'LENGTH_MULTIPLE':
      return (
        rule.count !== undefined &&
        rule.count > 0 &&
        clean.length >= (rule.minLength ?? rule.count) &&
        clean.length % rule.count === 0
      );

    case 'MIN_LENGTH':
      return rule.minLength !== undefined && clean.length >= rule.minLength;

    case 'MAX_LENGTH':
      return rule.maxLength !== undefined && clean.length <= rule.maxLength;

    case 'MIN_LENGTH_STARTS':
      return (
        !!rule.param &&
        rule.minLength !== undefined &&
        clean.length >= rule.minLength &&
        clean.startsWith(rule.param)
      );

    case 'MIN_LENGTH_VOWELS':
      return (
        rule.minLength !== undefined &&
        rule.count !== undefined &&
        clean.length >= rule.minLength &&
        countVowels(clean) >= rule.count
      );

    case 'MIN_LENGTH_CONSONANTS':
      return (
        rule.minLength !== undefined &&
        rule.count !== undefined &&
        clean.length >= rule.minLength &&
        countConsonants(clean) >= rule.count
      );

    case 'EXACT_LENGTH_STARTS':
      return (
        !!rule.param &&
        rule.exactLength !== undefined &&
        clean.length === rule.exactLength &&
        clean.startsWith(rule.param)
      );

    case 'EXACT_LENGTH_ENDS':
      return (
        !!rule.param &&
        rule.exactLength !== undefined &&
        clean.length === rule.exactLength &&
        clean.endsWith(rule.param)
      );

    case 'EXACT_LENGTH_VOWELS':
      return (
        rule.exactLength !== undefined &&
        rule.count !== undefined &&
        clean.length === rule.exactLength &&
        countVowels(clean) === rule.count
      );

    case 'EXACT_LENGTH_CONSONANTS':
      return (
        rule.exactLength !== undefined &&
        rule.count !== undefined &&
        clean.length === rule.exactLength &&
        countConsonants(clean) === rule.count
      );

    case 'EXACT_LENGTH_MIN_VOWELS':
      return (
        rule.exactLength !== undefined &&
        rule.count !== undefined &&
        clean.length === rule.exactLength &&
        countVowels(clean) >= rule.count
      );

    case 'EXACT_LENGTH_DOUBLE':
      return (
        rule.exactLength !== undefined &&
        clean.length === rule.exactLength &&
        /([A-Z])\1/.test(clean)
      );

    case 'EXACT_LENGTH_NO_LETTER':
      return (
        !!rule.param &&
        rule.exactLength !== undefined &&
        clean.length === rule.exactLength &&
        !clean.includes(rule.param)
      );

    case 'EXACT_LENGTH_CONTAINS':
      return (
        !!rule.param &&
        rule.exactLength !== undefined &&
        clean.length === rule.exactLength &&
        clean.includes(rule.param)
      );

    case 'NO_LETTER':
      return (
        !!rule.param &&
        clean.length >= (rule.minLength ?? 4) &&
        !clean.includes(rule.param)
      );

    case 'NO_TWO_LETTERS':
      return (
        !!rule.param &&
        !!rule.param2 &&
        clean.length >= (rule.minLength ?? 4) &&
        !clean.includes(rule.param) &&
        !clean.includes(rule.param2)
      );

    case 'NO_THREE_LETTERS':
      return (
        !!rule.param &&
        !!rule.param2 &&
        !!rule.param3 &&
        clean.length >= (rule.minLength ?? 4) &&
        !clean.includes(rule.param) &&
        !clean.includes(rule.param2) &&
        !clean.includes(rule.param3)
      );

    case 'ENDS_WITH_MIN_LENGTH':
      return (
        !!rule.param &&
        rule.minLength !== undefined &&
        clean.length >= rule.minLength &&
        clean.endsWith(rule.param)
      );

    case 'STARTS_AND_ENDS':
      return (
        !!rule.param &&
        !!rule.param2 &&
        clean.length >= (rule.minLength ?? 3) &&
        clean.startsWith(rule.param) &&
        clean.endsWith(rule.param2)
      );

    case 'STARTS_WITH_NO_LETTER':
      return (
        !!rule.param &&
        !!rule.param2 &&
        clean.length >= (rule.minLength ?? 4) &&
        clean.startsWith(rule.param) &&
        !clean.includes(rule.param2)
      );

    case 'CONTAINS_ANY': {
      const hasFirst = !!rule.param && clean.includes(rule.param);
      const hasSecond = !!rule.param2 && clean.includes(rule.param2);
      const hasThird = !!rule.param3 && clean.includes(rule.param3);
      return hasFirst || hasSecond || hasThird;
    }

    case 'CONTAINS_BOTH':
      return (
        !!rule.param &&
        !!rule.param2 &&
        clean.length >= (rule.minLength ?? 3) &&
        clean.includes(rule.param) &&
        clean.includes(rule.param2)
      );

    case 'CONTAINS_ALL_THREE':
      return (
        !!rule.param &&
        !!rule.param2 &&
        !!rule.param3 &&
        clean.length >= (rule.minLength ?? 4) &&
        clean.includes(rule.param) &&
        clean.includes(rule.param2) &&
        clean.includes(rule.param3)
      );

    case 'CONTAINS_WITH_VOWELS':
      return (
        !!rule.param &&
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 4) &&
        clean.includes(rule.param) &&
        countVowels(clean) >= rule.count
      );

    case 'LETTER_BEFORE_LETTER': {
      if (!rule.param || !rule.param2 || clean.length < (rule.minLength ?? 4)) return false;
      const firstIdx = clean.indexOf(rule.param);
      if (firstIdx === -1) return false;
      return clean.indexOf(rule.param2, firstIdx + rule.param.length) !== -1;
    }

    case 'DOUBLE_LETTERS':
      return /([A-Z])\1/.test(clean);

    case 'TWO_DOUBLE_LETTERS':
      return clean.length >= (rule.minLength ?? 6) && countDoubleLetterPairs(clean) >= 2;

    case 'DOUBLE_CONSONANT':
      return /([BCDFGHJKLMNPQRSTVWXYZ])\1/.test(clean);

    case 'DOUBLE_VOWEL':
      return clean.length >= (rule.minLength ?? 4) && /([AEIOU])\1/.test(clean);

    case 'SAME_START_END':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        clean[0] === clean[clean.length - 1]
      );

    case 'MIN_LENGTH_NO_LETTER':
      return (
        !!rule.param &&
        rule.minLength !== undefined &&
        clean.length >= rule.minLength &&
        !clean.includes(rule.param)
      );

    case 'PALINDROME_OR_MIN_LENGTH':
      return isPalindrome(clean) || clean.length >= (rule.minLength ?? 6);

    case 'MIN_VOWELS':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 3) &&
        countVowels(clean) >= rule.count
      );

    case 'EXACT_VOWELS':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 4) &&
        countVowels(clean) === rule.count
      );

    case 'DISTINCT_VOWELS':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 4) &&
        countDistinctVowels(clean) >= rule.count
      );

    case 'SINGLE_VOWEL_TYPE':
      return (
        clean.length >= (rule.minLength ?? 5) &&
        countDistinctVowels(clean) === 1
      );

    case 'CONSECUTIVE_VOWELS':
      return clean.length >= (rule.minLength ?? 3) && /[AEIOU]{2}/.test(clean);

    case 'NO_CONSECUTIVE_VOWELS':
      return clean.length >= (rule.minLength ?? 5) && !/[AEIOU]{2}/.test(clean);

    case 'STARTS_VOWEL':
      return clean.length >= (rule.minLength ?? 3) && isVowel(clean[0]);

    case 'ENDS_VOWEL':
      return clean.length >= (rule.minLength ?? 3) && isVowel(clean[clean.length - 1]);

    case 'STARTS_AND_ENDS_VOWEL':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        isVowel(clean[0]) &&
        isVowel(clean[clean.length - 1])
      );

    case 'MORE_VOWELS_THAN_CONSONANTS':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        countVowels(clean) > countConsonants(clean)
      );

    case 'EQUAL_VOWELS_CONSONANTS':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        countVowels(clean) === countConsonants(clean)
      );

    case 'CONSONANTS_MINUS_VOWELS_MIN':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 5) &&
        countConsonants(clean) - countVowels(clean) >= rule.count
      );

    case 'STARTS_TWO_CONSONANTS':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        isConsonant(clean[0]) &&
        isConsonant(clean[1])
      );

    case 'ENDS_TWO_CONSONANTS':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        isConsonant(clean[clean.length - 2]) &&
        isConsonant(clean[clean.length - 1])
      );

    case 'STARTS_AND_ENDS_CONSONANT':
      return (
        clean.length >= (rule.minLength ?? 5) &&
        isConsonant(clean[0]) &&
        isConsonant(clean[clean.length - 1])
      );

    case 'CONSONANT_CLUSTER':
      return (
        rule.count !== undefined &&
        hasConsecutiveConsonants(clean, rule.count)
      );

    case 'NO_CONSECUTIVE_CONSONANTS':
      return (
        clean.length >= (rule.minLength ?? 5) &&
        !hasConsecutiveConsonants(clean, 2)
      );

    case 'ALTERNATING_VC':
      return clean.length >= (rule.minLength ?? 5) && isAlternatingVC(clean);

    case 'MIN_CONSONANTS':
      return (
        rule.count !== undefined &&
        countConsonants(clean) >= rule.count
      );

    case 'EXACT_CONSONANTS':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 4) &&
        countConsonants(clean) === rule.count
      );

    case 'UNIQUE_LETTERS':
      return (
        clean.length >= (rule.minLength ?? 5) &&
        new Set(clean.split('')).size === clean.length
      );

    case 'EXACT_DISTINCT_LETTERS':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? rule.count) &&
        new Set(clean.split('')).size === rule.count
      );

    case 'MIN_DISTINCT_LETTERS':
      return (
        rule.count !== undefined &&
        new Set(clean.split('')).size >= rule.count
      );

    case 'REPEATED_LETTER_MIN':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 4) &&
        maxLetterFrequency(clean) >= rule.count
      );

    case 'EXACT_REPEATED_LETTERS':
      return (
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 5) &&
        countRepeatedDistinctLetters(clean) >= rule.count
      );

    case 'REPEATED_SPECIFIC_LETTER':
      return (
        !!rule.param &&
        rule.count !== undefined &&
        clean.length >= (rule.minLength ?? 4) &&
        countSpecificLetter(clean, rule.param) >= rule.count
      );

    case 'SECOND_LETTER':
      return (
        !!rule.param &&
        clean.length >= (rule.minLength ?? 4) &&
        clean[1] === rule.param
      );

    case 'THIRD_LETTER':
      return (
        !!rule.param &&
        clean.length >= (rule.minLength ?? 4) &&
        clean[2] === rule.param
      );

    case 'SECOND_TO_LAST_LETTER':
      return (
        !!rule.param &&
        clean.length >= (rule.minLength ?? 4) &&
        clean[clean.length - 2] === rule.param
      );

    case 'MIDDLE_LETTER':
      return (
        !!rule.param &&
        clean.length >= (rule.minLength ?? 5) &&
        clean.length % 2 === 1 &&
        clean[Math.floor(clean.length / 2)] === rule.param
      );

    case 'ALPHABETICAL_PAIR':
      return clean.length >= (rule.minLength ?? 4) && hasAlphabeticalPair(clean);

    case 'FIRST_HALF_ALPHABET':
      return clean.length >= (rule.minLength ?? 4) && /^[A-M]+$/.test(clean);

    case 'SECOND_HALF_ALPHABET':
      return clean.length >= (rule.minLength ?? 4) && /^[N-Z]+$/.test(clean);

    case 'TOP_KEYBOARD_ROW':
      return (
        clean.length >= (rule.minLength ?? 4) &&
        [...clean].every((ch) => TOP_ROW_SET.has(ch))
      );

    case 'SCRABBLE_SCORE_MIN':
      return rule.count !== undefined && getScrabbleScore(clean) >= rule.count;

    case 'SCRABBLE_SCORE_RANGE': {
      if (rule.minLength === undefined || rule.maxLength === undefined) return false;
      const pts = getScrabbleScore(clean);
      return pts >= rule.minLength && pts <= rule.maxLength;
    }

    default:
      return false;
  }
}

export function hasBannedLetter(word: string, bannedLetters: string[]): string | null {
  if (!bannedLetters.length) return null;
  const upper = word.toUpperCase();
  for (const letter of bannedLetters) {
    if (upper.includes(letter.toUpperCase())) {
      return letter.toUpperCase();
    }
  }
  return null;
}

/**
 * Checks if a prompt rule is compatible with the streamer's custom banned letters
 * and ensures enough valid words exist in the active word category.
 */
function isRuleCompatible(rule: PromptRule, customRules: CustomGameRules): boolean {
  if (customRules.enabledRuleGroups[rule.categoryGroup] === false) return false;

  const banned = new Set(customRules.bannedLetters.map((l) => l.toUpperCase()));
  if (banned.size > 0) {
    // Reject rules that directly require a banned letter in param
    if (
      (rule.type === 'CONTAINS' ||
        rule.type === 'CONTAINS_MIN_LENGTH' ||
        rule.type === 'STARTS_WITH' ||
        rule.type === 'ENDS_WITH' ||
        rule.type === 'MIN_LENGTH_STARTS' ||
        rule.type === 'EXACT_LENGTH_STARTS' ||
        rule.type === 'EXACT_LENGTH_ENDS' ||
        rule.type === 'EXACT_LENGTH_CONTAINS' ||
        rule.type === 'ENDS_WITH_MIN_LENGTH' ||
        rule.type === 'STARTS_WITH_NO_LETTER' ||
        rule.type === 'CONTAINS_WITH_VOWELS' ||
        rule.type === 'REPEATED_SPECIFIC_LETTER' ||
        rule.type === 'SECOND_LETTER' ||
        rule.type === 'THIRD_LETTER' ||
        rule.type === 'SECOND_TO_LAST_LETTER' ||
        rule.type === 'MIDDLE_LETTER') &&
      rule.param
    ) {
      for (const ch of rule.param) {
        if (banned.has(ch)) return false;
      }
    }
    if (
      (rule.type === 'CONTAINS_BOTH' ||
        rule.type === 'STARTS_AND_ENDS' ||
        rule.type === 'LETTER_BEFORE_LETTER') &&
      rule.param &&
      rule.param2
    ) {
      if (
        [...rule.param].some((ch) => banned.has(ch)) ||
        [...rule.param2].some((ch) => banned.has(ch))
      ) {
        return false;
      }
    }
    if (rule.type === 'CONTAINS_ALL_THREE' && rule.param && rule.param2 && rule.param3) {
      if (
        [...rule.param].some((ch) => banned.has(ch)) ||
        [...rule.param2].some((ch) => banned.has(ch)) ||
        [...rule.param3].some((ch) => banned.has(ch))
      ) {
        return false;
      }
    }
    if (rule.type === 'CONTAINS_ANY') {
      const options = [rule.param, rule.param2, rule.param3].filter(Boolean) as string[];
      if (
        options.length > 0 &&
        options.every((opt) => [...opt].some((ch) => banned.has(ch)))
      ) {
        return false;
      }
    }
  }

  // Verify at least 12 valid words exist in the active dictionary/category
  const matches = getMatchingWordsForRule(rule, customRules, 15);
  return matches.length >= 12;
}

const LENGTH_FOCUSED_RULE_TYPES = new Set<PromptRule['type']>([
  'EXACT_LENGTH',
  'LENGTH_RANGE',
  'EVEN_LENGTH',
  'ODD_LENGTH',
  'LENGTH_MULTIPLE',
  'MIN_LENGTH',
  'MAX_LENGTH',
  'MIN_LENGTH_STARTS',
  'MIN_LENGTH_VOWELS',
  'MIN_LENGTH_CONSONANTS',
  'MIN_LENGTH_NO_LETTER',
  'EXACT_LENGTH_STARTS',
  'EXACT_LENGTH_ENDS',
  'EXACT_LENGTH_VOWELS',
  'EXACT_LENGTH_CONSONANTS',
  'EXACT_LENGTH_MIN_VOWELS',
  'EXACT_LENGTH_DOUBLE',
  'EXACT_LENGTH_NO_LETTER',
  'EXACT_LENGTH_CONTAINS',
]);

function isEightLetterRule(rule: PromptRule): boolean {
  return (
    rule.exactLength === 8 ||
    rule.minLength === 8 ||
    (rule.type === 'MIN_DISTINCT_LETTERS' && rule.count === 8) ||
    /\b8\+?\s*(LETTERS|L\b|UNIQUE)/i.test(rule.label)
  );
}

function isLengthFocusedRule(rule: PromptRule): boolean {
  return rule.categoryGroup === 'LENGTH' || LENGTH_FOCUSED_RULE_TYPES.has(rule.type);
}

function getRuleCooldownSignature(rule: PromptRule): string {
  return [
    rule.type,
    rule.param ?? '',
    rule.param2 ?? '',
    rule.param3 ?? '',
    rule.exactLength ?? '',
    rule.minLength ?? '',
    rule.maxLength ?? '',
    rule.count ?? '',
  ].join('|');
}

export function getTierForWave(wave: number): PromptTier {
  if (wave <= 1) return 1;
  if (wave <= 3) return 2;
  if (wave <= 5) return 3;
  return 4;
}

export function getWaveDurationSec(wave: number, rules: CustomGameRules): number {
  // Progressive difficulty: steady timer drop early, then extra squeeze from Wave 4 onward
  const baseDecay = (wave - 1) * rules.waveDecaySec;
  const lateWaveAcceleration = wave > 3 ? (wave - 3) * 1.25 : 0;
  const raw = rules.baseWaveDurationSec - baseDecay - lateWaveAcceleration;
  return Math.max(rules.minWaveDurationSec, Math.round(raw * 10) / 10);
}

export function pickNextPromptRule(
  wave: number,
  customRules: CustomGameRules,
  previousRuleId?: string,
  recentRuleIds: string[] = []
): PromptRule {
  const tier = getTierForWave(wave);

  // Build ordered recency list (oldest -> newest)
  const historyIds = recentRuleIds.slice();
  if (previousRuleId && historyIds[historyIds.length - 1] !== previousRuleId) {
    historyIds.push(previousRuleId);
  }
  const ruleById = new Map<string, PromptRule>();
  for (const r of ALL_PROMPT_RULES) {
    ruleById.set(r.id, r);
  }
  const historyRules = historyIds
    .map((id) => ruleById.get(id))
    .filter((r): r is PromptRule => Boolean(r));

  const recentIdSlice = (n: number) => new Set(historyIds.slice(-n));
  const recentSigSlice = (n: number) =>
    new Set(historyRules.slice(-n).map(getRuleCooldownSignature));
  const recentTypeSlice = (n: number) => new Set(historyRules.slice(-n).map((r) => r.type));
  const recentGroupSlice = (n: number) =>
    new Set(historyRules.slice(-n).map((r) => r.categoryGroup));

  // Primary pool for current tier; compute broader fallback pools lazily only if needed
  const compatibleTierPool = ALL_PROMPT_RULES.filter(
    (r) => r.tier === tier && isRuleCompatible(r, customRules)
  );
  let _upperPool: PromptRule[] | null = null;
  const getCompatibleUpperPool = () => {
    if (!_upperPool) {
      _upperPool = ALL_PROMPT_RULES.filter(
        (r) => r.tier >= Math.max(1, tier - 1) && isRuleCompatible(r, customRules)
      );
    }
    return _upperPool;
  };
  let _allPool: PromptRule[] | null = null;
  const getCompatibleAllPool = () => {
    if (!_allPool) {
      _allPool = ALL_PROMPT_RULES.filter((r) => isRuleCompatible(r, customRules));
    }
    return _allPool;
  };

  const filterUnseen = (pool: PromptRule[], windowSize: number): PromptRule[] => {
    if (windowSize <= 0) return pool;
    const blockedIds = recentIdSlice(windowSize);
    const blockedSigs = recentSigSlice(windowSize);
    return pool.filter(
      (r) => !blockedIds.has(r.id) && !blockedSigs.has(getRuleCooldownSignature(r))
    );
  };

  // Step 1: Strongly prevent repeating any rule (or equivalent rule signature) within recent rounds
  let candidates = filterUnseen(compatibleTierPool, 20);
  if (candidates.length < 6 && tier >= 4) {
    const blended = filterUnseen(getCompatibleUpperPool(), 20);
    if (blended.length > candidates.length) {
      candidates = blended;
    }
  }
  if (candidates.length === 0) {
    for (const w of [12, 6, 3, 1]) {
      candidates = filterUnseen(compatibleTierPool, w);
      if (candidates.length > 0) break;
    }
  }
  if (candidates.length === 0) {
    for (const w of [12, 6, 3, 1]) {
      candidates = filterUnseen(getCompatibleUpperPool(), w);
      if (candidates.length > 0) break;
    }
  }
  if (candidates.length === 0) {
    for (const w of [6, 3, 1, 0]) {
      candidates = filterUnseen(getCompatibleAllPool(), w);
      if (candidates.length > 0) break;
    }
  }

  // Step 2: Enforce 8-letter rule cooldown (never repeat an 8-letter rule within 4 rounds)
  if (candidates.length > 1 && historyRules.slice(-4).some(isEightLetterRule)) {
    const noEight = candidates.filter((r) => !isEightLetterRule(r));
    if (noEight.length > 0) {
      candidates = noEight;
    }
  }

  // Step 3: Space out length-focused rules so late waves don't feel like endless letter-counting
  if (candidates.length > 1 && historyRules.slice(-2).some(isLengthFocusedRule)) {
    const nonLength = candidates.filter((r) => !isLengthFocusedRule(r));
    if (nonLength.length > 0) {
      candidates = nonLength;
    }
  }

  // Step 4: Prefer fresh rule types (avoid repeating same rule type within last 3 rounds)
  if (candidates.length > 1) {
    for (const w of [3, 2, 1]) {
      const blockedTypes = recentTypeSlice(w);
      const freshTypes = candidates.filter((r) => !blockedTypes.has(r.type));
      if (freshTypes.length > 0) {
        candidates = freshTypes;
        break;
      }
    }
  }

  // Step 5: Prefer fresh category groups (avoid repeating same category within last 2 rounds)
  if (candidates.length > 1) {
    for (const w of [2, 1]) {
      const blockedGroups = recentGroupSlice(w);
      const freshGroups = candidates.filter((r) => !blockedGroups.has(r.categoryGroup));
      if (freshGroups.length > 0) {
        candidates = freshGroups;
        break;
      }
    }
  }

  // Final safety fallback if user banned almost the entire alphabet
  if (candidates.length === 0) {
    candidates = ALL_PROMPT_RULES.filter((r) => r.id !== previousRuleId);
  }
  if (candidates.length === 0) {
    return ALL_PROMPT_RULES[0];
  }

  // Step 6: Balanced category-group pick (smooth sqrt weighting prevents small or huge groups from dominating)
  const byGroup = new Map<string, PromptRule[]>();
  for (const r of candidates) {
    const list = byGroup.get(r.categoryGroup);
    if (list) list.push(r);
    else byGroup.set(r.categoryGroup, [r]);
  }

  const groupEntries = Array.from(byGroup.entries()).map(([group, list]) => ({
    group,
    list,
    // Slightly soften LENGTH/COMPOUND dominance in late waves so wordplay categories shine equally
    weight:
      Math.sqrt(list.length) *
      (wave >= 6 && (group === 'LENGTH' || group === 'COMPOUND') ? 0.72 : 1),
  }));
  const totalGroupWeight = groupEntries.reduce((sum, g) => sum + g.weight, 0);
  let roll = Math.random() * totalGroupWeight;
  let pickedList = groupEntries[0].list;
  for (const entry of groupEntries) {
    roll -= entry.weight;
    if (roll <= 0) {
      pickedList = entry.list;
      break;
    }
  }

  // Inside the chosen category group, gently de-weight 8-letter rules so they remain occasional
  const weightedRules = pickedList.map((r) => ({
    rule: r,
    weight: isEightLetterRule(r) ? 0.5 : 1,
  }));
  const totalRuleWeight = weightedRules.reduce((sum, item) => sum + item.weight, 0);
  let ruleRoll = Math.random() * totalRuleWeight;
  for (const item of weightedRules) {
    ruleRoll -= item.weight;
    if (ruleRoll <= 0) return item.rule;
  }

  return pickedList[pickedList.length - 1] ?? ALL_PROMPT_RULES[0];
}

export function getMatchingWordsForRule(
  rule: PromptRule,
  customRules: CustomGameRules,
  limit?: number
): string[] {
  const dict = getDictionaryForCategory(customRules.globalCategory);
  const results: string[] = [];
  for (let i = 0; i < dict.length; i++) {
    const w = dict[i];
    if (validatePromptRule(w, rule) && !hasBannedLetter(w, customRules.bannedLetters)) {
      results.push(w);
      if (limit && results.length >= limit) break;
    }
  }
  return results;
}
