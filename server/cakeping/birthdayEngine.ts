export interface TimezoneOption {
  label: string;
  offsetMinutes: number;
  regionHint: string;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { label: 'UTC-12:00', offsetMinutes: -720, regionHint: 'Baker Island' },
  { label: 'UTC-11:00', offsetMinutes: -660, regionHint: 'Pago Pago' },
  { label: 'UTC-10:00', offsetMinutes: -600, regionHint: 'Honolulu (HST)' },
  { label: 'UTC-09:00', offsetMinutes: -540, regionHint: 'Anchorage (AKST)' },
  { label: 'UTC-08:00', offsetMinutes: -480, regionHint: 'Los Angeles / Vancouver (PST)' },
  { label: 'UTC-07:00', offsetMinutes: -420, regionHint: 'Denver / Phoenix (MST)' },
  { label: 'UTC-06:00', offsetMinutes: -360, regionHint: 'Chicago / Mexico City (CST)' },
  { label: 'UTC-05:00', offsetMinutes: -300, regionHint: 'New York / Toronto (EST)' },
  { label: 'UTC-04:00', offsetMinutes: -240, regionHint: 'Santiago / Halifax (AST)' },
  { label: 'UTC-03:00', offsetMinutes: -180, regionHint: 'São Paulo / Buenos Aires (BRT)' },
  { label: 'UTC-02:00', offsetMinutes: -120, regionHint: 'Mid-Atlantic' },
  { label: 'UTC-01:00', offsetMinutes: -60, regionHint: 'Azores' },
  { label: 'UTC+00:00', offsetMinutes: 0, regionHint: 'London / Lisbon (UTC/GMT)' },
  { label: 'UTC+01:00', offsetMinutes: 60, regionHint: 'Berlin / Paris / Lagos (CET)' },
  { label: 'UTC+02:00', offsetMinutes: 120, regionHint: 'Athens / Cairo / Johannesburg (EET)' },
  { label: 'UTC+03:00', offsetMinutes: 180, regionHint: 'Istanbul / Nairobi / Riyadh' },
  { label: 'UTC+03:30', offsetMinutes: 210, regionHint: 'Tehran (IRST)' },
  { label: 'UTC+04:00', offsetMinutes: 240, regionHint: 'Dubai / Baku (GST)' },
  { label: 'UTC+05:00', offsetMinutes: 300, regionHint: 'Karachi / Tashkent (PKT)' },
  { label: 'UTC+05:30', offsetMinutes: 330, regionHint: 'Mumbai / Bengaluru (IST)' },
  { label: 'UTC+06:00', offsetMinutes: 360, regionHint: 'Dhaka / Almaty' },
  { label: 'UTC+07:00', offsetMinutes: 420, regionHint: 'Bangkok / Jakarta (ICT)' },
  { label: 'UTC+08:00', offsetMinutes: 480, regionHint: 'Singapore / Taipei / Perth (SGT)' },
  { label: 'UTC+09:00', offsetMinutes: 540, regionHint: 'Tokyo / Seoul (JST/KST)' },
  { label: 'UTC+09:30', offsetMinutes: 570, regionHint: 'Adelaide (ACST)' },
  { label: 'UTC+10:00', offsetMinutes: 600, regionHint: 'Sydney / Melbourne (AEST)' },
  { label: 'UTC+11:00', offsetMinutes: 660, regionHint: 'Nouméa' },
  { label: 'UTC+12:00', offsetMinutes: 720, regionHint: 'Auckland (NZST)' },
  { label: 'UTC+13:00', offsetMinutes: 780, regionHint: 'Apia / Tonga' },
];

const TIMEZONE_ABBREVIATIONS: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  WET: 0,
  BST: 60,
  CET: 60,
  CEST: 120,
  EET: 120,
  EEST: 180,
  MSK: 180,
  GST: 240,
  PKT: 300,
  IST: 330,
  ICT: 420,
  SGT: 480,
  CST_CN: 480,
  HKT: 480,
  AWST: 480,
  JST: 540,
  KST: 540,
  ACST: 570,
  AEST: 600,
  AEDT: 660,
  NZST: 720,
  NZDT: 780,
  HST: -600,
  AKST: -540,
  AKDT: -480,
  PST: -480,
  PDT: -420,
  MST: -420,
  MDT: -360,
  CST: -360,
  CDT: -300,
  EST: -300,
  EDT: -240,
  AST: -240,
  BRT: -180,
  ART: -180,
};

const MONTH_NAMES: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(month: number, year = 2024): number {
  if (month < 1 || month > 12) return 0;
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

export function isValidBirthdayDate(
  month: number,
  day: number,
  year?: number | null
): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  if (year !== undefined && year !== null) {
    if (!Number.isInteger(year) || year < 1900 || year > 2100) return false;
    return day <= daysInMonth(month, year);
  }
  // Allow Feb 29 when year is omitted
  return day <= daysInMonth(month, 2024);
}

export function formatTimezoneOffset(offsetMinutes: number): string {
  const clamped = Math.max(-720, Math.min(840, Math.round(offsetMinutes)));
  const sign = clamped >= 0 ? '+' : '-';
  const abs = Math.abs(clamped);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return `UTC${sign}${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function parseTimezoneOffset(
  input?: string | number | null
): { offsetMinutes: number; label: string } | null {
  if (input === undefined || input === null || input === '') return null;
  if (typeof input === 'number' && Number.isFinite(input)) {
    // Support both hour offsets (e.g. -5, +9) and minute offsets (e.g. -300, +330)
    const minutes = Math.abs(input) <= 14 ? Math.round(input * 60) : Math.round(input);
    if (minutes < -720 || minutes > 840) return null;
    return { offsetMinutes: minutes, label: formatTimezoneOffset(minutes) };
  }

  const cleaned = String(input).trim().replace(/[()]/g, '').toUpperCase();
  if (!cleaned) return null;

  if (cleaned in TIMEZONE_ABBREVIATIONS) {
    const mins = TIMEZONE_ABBREVIATIONS[cleaned];
    return { offsetMinutes: mins, label: formatTimezoneOffset(mins) };
  }

  // Matches UTC+5, UTC-05:00, GMT+5:30, +09:00, -8, +5.5
  const match = cleaned.match(/^(?:UTC|GMT)?\s*([+-])\s*(\d{1,2})(?::(\d{2})|\.(\d+))?$/);
  if (match) {
    const sign = match[1] === '-' ? -1 : 1;
    const hours = parseInt(match[2], 10);
    let mins = 0;
    if (match[3] !== undefined) {
      mins = parseInt(match[3], 10);
    } else if (match[4] !== undefined) {
      mins = Math.round(parseFloat(`0.${match[4]}`) * 60);
    }
    if (hours > 14 || mins >= 60) return null;
    const total = sign * (hours * 60 + mins);
    if (total < -720 || total > 840) return null;
    return { offsetMinutes: total, label: formatTimezoneOffset(total) };
  }

  return null;
}

export function normalizeUsername(username: string): string {
  return username.trim().replace(/^@+/, '').replace(/\s+/g, ' ').toLowerCase();
}

export function cleanUsername(username: string): string {
  return username.trim().replace(/^@+/, '').replace(/\s+/g, ' ');
}

export interface ParsedDateResult {
  month: number;
  day: number;
  year: number | null;
}

export function parseFlexibleDate(
  raw: string,
  defaultMonth?: number | null
): ParsedDateResult | null {
  const value = raw.trim().replace(/(\d+)(st|nd|rd|th)\b/gi, '$1');
  if (!value) return null;

  // 1. ISO YYYY-MM-DD or YYYY/MM/DD
  let match = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const day = parseInt(match[3], 10);
    if (isValidBirthdayDate(month, day, year)) {
      return { month, day, year };
    }
    return null;
  }

  // 2. MM-DD-YYYY or MM/DD/YYYY (or DD/MM/YYYY if first > 12)
  match = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (match) {
    const a = parseInt(match[1], 10);
    const b = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);
    if (a <= 12 && isValidBirthdayDate(a, b, year)) {
      return { month: a, day: b, year };
    }
    if (a > 12 && b <= 12 && isValidBirthdayDate(b, a, year)) {
      return { month: b, day: a, year };
    }
    return null;
  }

  // 3. MM-DD or MM/DD (no year)
  match = value.match(/^(\d{1,2})[-/.](\d{1,2})$/);
  if (match) {
    const a = parseInt(match[1], 10);
    const b = parseInt(match[2], 10);
    if (a <= 12 && isValidBirthdayDate(a, b, null)) {
      return { month: a, day: b, year: null };
    }
    if (a > 12 && b <= 12 && isValidBirthdayDate(b, a, null)) {
      return { month: b, day: a, year: null };
    }
    return null;
  }

  // 4. "Month DD, YYYY" or "Month DD" (e.g., "Nov 28", "March 3, 2001")
  match = value.match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?$/);
  if (match) {
    const month = MONTH_NAMES[match[1].toLowerCase()];
    const day = parseInt(match[2], 10);
    const year = match[3] ? parseInt(match[3], 10) : null;
    if (month && isValidBirthdayDate(month, day, year)) {
      return { month, day, year };
    }
    return null;
  }

  // 5. "DD [of] Month YYYY" or "DD [of] Month" (e.g., "28 Nov 1995", "4th of July")
  match = value.match(/^(\d{1,2})\s+(?:of\s+)?([A-Za-z]+)\.?(?:,?\s*(\d{4}))?$/i);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = MONTH_NAMES[match[2].toLowerCase()];
    const year = match[3] ? parseInt(match[3], 10) : null;
    if (month && isValidBirthdayDate(month, day, year)) {
      return { month, day, year };
    }
    return null;
  }

  // 6. Day-only (with optional year) when an assumed month is selected for per-month channels
  // e.g. "14", "14th", "the 14th", "14, 1995", "14 1995"
  if (
    typeof defaultMonth === 'number' &&
    Number.isInteger(defaultMonth) &&
    defaultMonth >= 1 &&
    defaultMonth <= 12
  ) {
    match = value.match(/^(?:the\s+)?(\d{1,2})(?:,?\s*((?:19|20)\d{2}))?$/i);
    if (match) {
      const day = parseInt(match[1], 10);
      const year = match[2] ? parseInt(match[2], 10) : null;
      if (isValidBirthdayDate(defaultMonth, day, year)) {
        return { month: defaultMonth, day, year };
      }
    }
  }

  return null;
}

const MONTH_WORD_PATTERN =
  'january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec';

const UNAMBIGUOUS_TZ_ABBR_RE =
  /\b(PST|PDT|EDT|CST|CDT|MST|MDT|BST|CET|CEST|EET|EEST|MSK|GST|PKT|IST|ICT|SGT|HKT|AWST|JST|KST|ACST|AEST|AEDT|NZST|NZDT|HST|AKST|AKDT|BRT|UTC|GMT)\b/i;

const CASE_SENSITIVE_TZ_ABBR_RE = /\b(EST|AST|ART|WET)\b/;
const CONTEXTUAL_AMBIGUOUS_TZ_RE = /(?:[(,]\s*|\b(?:in|tz|timezone)\s+)(est|ast|art|wet)(?:\s*\)|\b)/i;

/**
 * Extracts a timezone offset from casual plain-text chat messages like
 * "my bday is oct 12, PST" or "July 4th (UTC-5)".
 */
export function extractTimezoneFromFreeText(
  text: string
): { offsetMinutes: number; label: string } | null {
  const utcOffsetMatch = text.match(/\b(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::(\d{2}))?\b/i);
  if (utcOffsetMatch) {
    const parsed = parseTimezoneOffset(utcOffsetMatch[0]);
    if (parsed) return parsed;
  }

  const unambiguousMatch = text.match(UNAMBIGUOUS_TZ_ABBR_RE);
  if (unambiguousMatch) {
    const parsed = parseTimezoneOffset(unambiguousMatch[1]);
    if (parsed) return parsed;
  }

  const caseSensitiveMatch = text.match(CASE_SENSITIVE_TZ_ABBR_RE);
  if (caseSensitiveMatch) {
    const parsed = parseTimezoneOffset(caseSensitiveMatch[1]);
    if (parsed) return parsed;
  }

  const contextualMatch = text.match(CONTEXTUAL_AMBIGUOUS_TZ_RE);
  if (contextualMatch) {
    const parsed = parseTimezoneOffset(contextualMatch[1]);
    if (parsed) return parsed;
  }

  return null;
}

export interface ExtractedMessageBirthday {
  date: ParsedDateResult;
  timezone: { offsetMinutes: number; label: string } | null;
}

/**
 * Extracts a birthday date and optional timezone from casual plain-text Discord messages
 * such as "hey everyone! my bday is oct 12, PST" or "born on 4th of July 1998 (UTC-5)".
 * When `defaultMonth` (1–12) is supplied (for per-month channels like #october), day-only
 * replies such as "14th", "the 23rd PST", or "7" are also recognized.
 */
export function extractBirthdayFromMessage(
  text: string,
  options: { defaultMonth?: number | null } = {}
): ExtractedMessageBirthday | null {
  if (!text || !text.trim()) return null;

  // Strip Discord formatting noise (custom emojis, mentions, timestamps, URLs, clock times)
  const sanitized = text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/<a?:[a-zA-Z0-9_]+:\d+>/g, ' ')
    .replace(/<t:\d+(?::[tTdDfFR])?>/g, ' ')
    .replace(/<[@#&!]?\d+>/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)\b/gi, ' ')
    .replace(/\b\d{1,2}:\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!sanitized) return null;

  const timezone = extractTimezoneFromFreeText(sanitized);

  // 1. ISO date YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = sanitized.match(/\b((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (isValidBirthdayDate(month, day, year)) {
      return { date: { month, day, year }, timezone };
    }
  }

  // 2. Month DD[, YYYY] e.g. "oct 12", "October 12th, 1998", "Mar. 3rd 2001"
  const monthDayRe = new RegExp(
    `\\b(${MONTH_WORD_PATTERN})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:(?:\\s*,\\s*|\\s+)((?:19|20)\\d{2}))?\\b`,
    'i'
  );
  const monthDayMatch = sanitized.match(monthDayRe);
  if (monthDayMatch) {
    const month = MONTH_NAMES[monthDayMatch[1].toLowerCase()];
    const day = parseInt(monthDayMatch[2], 10);
    const year = monthDayMatch[3] ? parseInt(monthDayMatch[3], 10) : null;
    if (month && isValidBirthdayDate(month, day, year)) {
      return { date: { month, day, year }, timezone };
    }
  }

  // 3. DD [of] Month [YYYY] e.g. "12th of Oct", "4 July 1996", "28th November"
  const dayMonthRe = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_WORD_PATTERN})\\.?(?:(?:\\s*,\\s*|\\s+)((?:19|20)\\d{2}))?\\b`,
    'i'
  );
  const dayMonthMatch = sanitized.match(dayMonthRe);
  if (dayMonthMatch) {
    const day = parseInt(dayMonthMatch[1], 10);
    const month = MONTH_NAMES[dayMonthMatch[2].toLowerCase()];
    const year = dayMonthMatch[3] ? parseInt(dayMonthMatch[3], 10) : null;
    if (month && isValidBirthdayDate(month, day, year)) {
      return { date: { month, day, year }, timezone };
    }
  }

  // 4. Numeric MM/DD/YYYY or DD/MM/YYYY
  const numericYearMatch = sanitized.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/);
  if (numericYearMatch) {
    const parsed = parseFlexibleDate(numericYearMatch[0]);
    if (parsed) {
      return { date: parsed, timezone };
    }
  }

  // 5. Numeric MM/DD or DD/MM (slash or hyphen; avoid decimals like 3.5)
  const numericShortMatch = sanitized.match(/(?<![\d:])(\d{1,2})([/-])(\d{1,2})(?![\d/-])/);
  if (numericShortMatch) {
    const parsed = parseFlexibleDate(`${numericShortMatch[1]}${numericShortMatch[2]}${numericShortMatch[3]}`);
    if (parsed) {
      return { date: parsed, timezone };
    }
  }

  // 6. Assumed month fallback (for per-month channels where members only post a day number)
  const defaultMonth = options.defaultMonth ?? null;
  if (
    typeof defaultMonth === 'number' &&
    Number.isInteger(defaultMonth) &&
    defaultMonth >= 1 &&
    defaultMonth <= 12
  ) {
    // Strip UTC/GMT numeric offsets and known TZ abbreviations so e.g. "UTC-5" isn't read as day 5
    const withoutTz = sanitized
      .replace(/\b(?:UTC|GMT)\s*[+-]\s*\d{1,2}(?::\d{2})?\b/gi, ' ')
      .replace(UNAMBIGUOUS_TZ_ABBR_RE, ' ')
      .replace(CASE_SENSITIVE_TZ_ABBR_RE, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Capture an optional 4-digit birth year if mentioned (e.g. "14th 1998" or "23, 1994")
    const yearMatch = withoutTz.match(/\b((?:19|20)\d{2})\b/);
    const candidateYear = yearMatch ? parseInt(yearMatch[1], 10) : null;

    // 6a. Ordinal day (e.g., "14th", "the 23rd", "1st!", "mine is 22nd")
    // Skip age ordinals like "my 25th birthday" unless preceded by "on the"
    const ordinalMatches = withoutTz.matchAll(/\b(\d{1,2})(st|nd|rd|th)\b/gi);
    for (const m of ordinalMatches) {
      const day = parseInt(m[1], 10);
      const matchIndex = m.index ?? 0;
      const afterText = withoutTz.slice(matchIndex + m[0].length);
      const beforeText = withoutTz.slice(Math.max(0, matchIndex - 12), matchIndex);
      if (/^\s*(?:birthday|bday|b-day|year)\b/i.test(afterText) && !/\b(?:on|the)\s*$/i.test(beforeText)) {
        continue;
      }
      const year = candidateYear && isValidBirthdayDate(defaultMonth, day, candidateYear) ? candidateYear : null;
      if (isValidBirthdayDate(defaultMonth, day, year)) {
        return { date: { month: defaultMonth, day, year }, timezone };
      }
    }

    // Remove age phrases like "turning 30", "I'm 25", "25 years old", "25 yo" before checking plain numbers
    const withoutAges = withoutTz
      .replace(/\b(?:turning|turn|turned|age|i'?m|im)\s+\d{1,3}\b/gi, ' ')
      .replace(/\b\d{1,3}\s*(?:years?\s*old|yrs?\s*old|y\/o|yo)\b/gi, ' ')
      .replace(/\b(?:19|20)\d{2}\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // 6b. Contextual day phrase (e.g. "mine is 14", "on the 7", "bday 22", "day 5", "me: 19")
    const contextualDayMatch = withoutAges.match(
      /(?:\b(?:the|day|on|is|bday|birthday|born|mine|me|its|it's)\s*[:=-]?\s*|[:=-]\s*)(\d{1,2})\b(?![.:/]\d)/i
    );
    if (contextualDayMatch) {
      const day = parseInt(contextualDayMatch[1], 10);
      const year = candidateYear && isValidBirthdayDate(defaultMonth, day, candidateYear) ? candidateYear : null;
      if (isValidBirthdayDate(defaultMonth, day, year)) {
        return { date: { month: defaultMonth, day, year }, timezone };
      }
    }

    // 6c. Standalone day number in a short reply (e.g., "14", "07!", "23 :)", "14 (EST)")
    const strippedPunct = withoutAges
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const standaloneMatch = strippedPunct.match(/^(\d{1,2})$/);
    if (standaloneMatch) {
      const day = parseInt(standaloneMatch[1], 10);
      const year = candidateYear && isValidBirthdayDate(defaultMonth, day, candidateYear) ? candidateYear : null;
      if (isValidBirthdayDate(defaultMonth, day, year)) {
        return { date: { month: defaultMonth, day, year }, timezone };
      }
    }

    // 6d. Short casual reply containing a single valid day number (<= 6 words, e.g. "hey 14", "14 please", "mine 9")
    const words = strippedPunct ? strippedPunct.split(' ') : [];
    if (words.length > 0 && words.length <= 6) {
      const numTokens = words.filter((w) => /^\d{1,2}$/.test(w));
      if (numTokens.length === 1) {
        const day = parseInt(numTokens[0], 10);
        const year = candidateYear && isValidBirthdayDate(defaultMonth, day, candidateYear) ? candidateYear : null;
        if (isValidBirthdayDate(defaultMonth, day, year)) {
          return { date: { month: defaultMonth, day, year }, timezone };
        }
      }
    }
  }

  return null;
}

export function formatBirthdayDisplay(month: number, day: number, year?: number | null): string {
  const monthLabel = SHORT_MONTHS[month - 1] ?? `M${month}`;
  return year ? `${monthLabel} ${day}, ${year}` : `${monthLabel} ${day}`;
}

export interface CollatedRow {
  lineNumber: number;
  raw: string;
  username: string;
  nickname?: string | null;
  normalizedUsername: string;
  discordUserId?: string | null;
  birthMonth: number;
  birthDay: number;
  birthYear: number | null;
  timezoneOffset: number;
  timezoneLabel: string;
  notes?: string | null;
  status: 'new' | 'duplicate_in_batch' | 'existing_conflict';
}

export interface InvalidCollatedRow {
  lineNumber: number;
  raw: string;
  reason: string;
}

export interface CollationPreview {
  validRows: CollatedRow[];
  invalidRows: InvalidCollatedRow[];
  detectedFormat?: 'discord_chat' | 'structured' | 'json' | 'discord_scan';
  summary: {
    totalLines: number;
    validCount: number;
    newCount: number;
    existingConflictCount: number;
    duplicateInBatchCount: number;
    invalidCount: number;
    ignoredChatterCount?: number;
  };
}

// Discord timestamp patterns produced by desktop, web, and mobile copy-paste
const DISCORD_TIMESTAMP_CORE =
  '(?:(?:Today|Yesterday)\\s+at\\s+\\d{1,2}:\\d{2}(?:\\s*[AP]M)?|(?:\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})(?:,?\\s+\\d{1,2}:\\d{2}(?:\\s*[AP]M)?)?|\\d{1,2}:\\d{2}\\s*[AP]M)';

const DISCORD_SINGLE_LINE_HEADER_RE = new RegExp(
  `^(.+?)\\s*(?:[—–-]\\s*|\\s+)(${DISCORD_TIMESTAMP_CORE})\\s*$`,
  'i'
);

const DISCORD_STANDALONE_TIMESTAMP_RE = new RegExp(
  `^[—–-]?\\s*(${DISCORD_TIMESTAMP_CORE})\\s*$`,
  'i'
);

const DISCORD_BRACKET_LOG_RE = new RegExp(
  `^\\[(${DISCORD_TIMESTAMP_CORE})\\]\\s+([^:]{1,64}):\\s*(.*)$`,
  'i'
);

const DISCORD_DATE_DIVIDER_RE = new RegExp(
  `^(?:${MONTH_WORD_PATTERN})\\s+\\d{1,2},\\s+\\d{4}$`,
  'i'
);

const DISCORD_BOT_BADGE_RE = /^(?:APP|BOT|SYSTEM|WEBHOOK|SERVER)$/i;
const DISCORD_NOISE_LINE_RE =
  /^(?:NEW|—|–|-|\(edited\)|edited|forwarded|image|video|attachment|click to see attachment|pinned a message\.?|started a thread\.?|\d{1,3})$/i;

function sanitizeDiscordAuthorName(raw: string): { username: string; isBot: boolean } {
  let name = raw.replace(/\u00A0/g, ' ').trim();
  let isBot = false;
  if (/\s+(?:APP|BOT)$/i.test(name)) {
    isBot = true;
    name = name.replace(/\s+(?:APP|BOT)$/i, '').trim();
  }
  name = cleanUsername(name);
  return { username: name, isBot };
}

interface DiscordChatBlock {
  author: string;
  isBot: boolean;
  startLine: number;
  messages: string[];
}

function tryParseDiscordChatTranscript(
  lines: string[],
  defaultOffset: number,
  defaultTzLabel: string,
  existing: Set<string>,
  defaultMonth: number | null = null
): CollationPreview | null {
  // Detect whether input looks like a copy-pasted Discord chat log
  let headerSignalCount = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].replace(/\u00A0/g, ' ').trim();
    if (!trimmed) continue;
    if (
      DISCORD_SINGLE_LINE_HEADER_RE.test(trimmed) ||
      DISCORD_BRACKET_LOG_RE.test(trimmed) ||
      (DISCORD_STANDALONE_TIMESTAMP_RE.test(trimmed) && i > 0)
    ) {
      headerSignalCount += 1;
    }
  }

  if (headerSignalCount === 0) {
    return null;
  }

  const blocks: DiscordChatBlock[] = [];
  let current: DiscordChatBlock | null = null;

  const pushCurrent = () => {
    if (current && current.author) {
      blocks.push(current);
    }
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].replace(/\u00A0/g, ' ');
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Date divider line e.g. "October 12, 2024"
    if (DISCORD_DATE_DIVIDER_RE.test(trimmed)) {
      pushCurrent();
      continue;
    }

    // Pattern C: [10/12/2024 3:42 PM] username: message
    const bracketMatch = trimmed.match(DISCORD_BRACKET_LOG_RE);
    if (bracketMatch) {
      pushCurrent();
      const { username, isBot } = sanitizeDiscordAuthorName(bracketMatch[2]);
      current = {
        author: username,
        isBot,
        startLine: i + 1,
        messages: bracketMatch[3]?.trim() ? [bracketMatch[3].trim()] : [],
      };
      continue;
    }

    // Pattern A: "Username — Today at 3:42 PM" or "Username — 10/12/2024 3:42 PM"
    const singleHeaderMatch = trimmed.match(DISCORD_SINGLE_LINE_HEADER_RE);
    if (singleHeaderMatch && !DISCORD_STANDALONE_TIMESTAMP_RE.test(trimmed)) {
      const candidateAuthor = singleHeaderMatch[1].trim();
      if (candidateAuthor.length > 0 && candidateAuthor.length <= 64) {
        pushCurrent();
        const { username, isBot } = sanitizeDiscordAuthorName(candidateAuthor);
        current = {
          author: username,
          isBot,
          startLine: i + 1,
          messages: [],
        };
        continue;
      }
    }

    // Pattern B: Multi-line Discord header:
    //   Username
    //   [APP|BOT]
    //   — Today at 3:42 PM
    const nextTrimmed = lines[i + 1]?.replace(/\u00A0/g, ' ').trim() ?? '';
    const nextNextTrimmed = lines[i + 2]?.replace(/\u00A0/g, ' ').trim() ?? '';
    if (
      !DISCORD_NOISE_LINE_RE.test(trimmed) &&
      !DISCORD_BOT_BADGE_RE.test(trimmed) &&
      trimmed.length <= 64
    ) {
      if (DISCORD_STANDALONE_TIMESTAMP_RE.test(nextTrimmed)) {
        pushCurrent();
        const { username, isBot } = sanitizeDiscordAuthorName(trimmed);
        current = {
          author: username,
          isBot,
          startLine: i + 1,
          messages: [],
        };
        i += 1; // skip timestamp line
        continue;
      }
      if (
        DISCORD_BOT_BADGE_RE.test(nextTrimmed) &&
        DISCORD_STANDALONE_TIMESTAMP_RE.test(nextNextTrimmed)
      ) {
        pushCurrent();
        const { username } = sanitizeDiscordAuthorName(trimmed);
        current = {
          author: username,
          isBot: true,
          startLine: i + 1,
          messages: [],
        };
        i += 2; // skip badge + timestamp line
        continue;
      }
    }

    // Skip standalone timestamps, bot badges, and Discord UI noise
    // Note: when an assumed month is selected, preserve bare day numbers (1–31) as message text
    // for the current author instead of dropping them as Discord reaction counts.
    const isBareDayForCurrentAuthor =
      defaultMonth !== null &&
      current !== null &&
      current.messages.length === 0 &&
      /^\d{1,2}$/.test(trimmed) &&
      isValidBirthdayDate(defaultMonth, parseInt(trimmed, 10), null);

    if (
      !isBareDayForCurrentAuthor &&
      (DISCORD_STANDALONE_TIMESTAMP_RE.test(trimmed) ||
        DISCORD_BOT_BADGE_RE.test(trimmed) ||
        DISCORD_NOISE_LINE_RE.test(trimmed))
    ) {
      continue;
    }

    // Append message content to current author
    if (current) {
      const cleanedMsg = trimmed.replace(/\s*\(edited\)\s*$/i, '').trim();
      if (cleanedMsg) {
        current.messages.push(cleanedMsg);
      }
    }
  }
  pushCurrent();

  if (blocks.length === 0) {
    return null;
  }

  const validRows: CollatedRow[] = [];
  const invalidRows: InvalidCollatedRow[] = [];
  const seenInBatch = new Set<string>();
  let ignoredChatterCount = 0;

  for (const block of blocks) {
    if (block.isBot || !block.author || block.author.length > 64) {
      ignoredChatterCount += 1;
      continue;
    }

    let extracted: ExtractedMessageBirthday | null = null;
    let matchedText = '';

    for (const msg of block.messages) {
      const candidate = extractBirthdayFromMessage(msg, { defaultMonth });
      if (candidate) {
        extracted = candidate;
        matchedText = msg;
        break;
      }
    }

    if (!extracted && block.messages.length > 1) {
      const combined = block.messages.join(' ');
      const candidate = extractBirthdayFromMessage(combined, { defaultMonth });
      if (candidate) {
        extracted = candidate;
        matchedText = combined;
      }
    }

    if (!extracted) {
      ignoredChatterCount += 1;
      continue;
    }

    const normalized = normalizeUsername(block.author);
    const status: CollatedRow['status'] = seenInBatch.has(normalized)
      ? 'duplicate_in_batch'
      : existing.has(normalized)
        ? 'existing_conflict'
        : 'new';
    seenInBatch.add(normalized);

    validRows.push({
      lineNumber: block.startLine,
      raw: matchedText.slice(0, 140),
      username: block.author,
      normalizedUsername: normalized,
      discordUserId: null,
      birthMonth: extracted.date.month,
      birthDay: extracted.date.day,
      birthYear: extracted.date.year,
      timezoneOffset: extracted.timezone?.offsetMinutes ?? defaultOffset,
      timezoneLabel: extracted.timezone?.label ?? defaultTzLabel,
      notes: null,
      status,
    });
  }

  return buildCollationSummary(
    validRows,
    invalidRows,
    blocks.length,
    'discord_chat',
    ignoredChatterCount
  );
}

/**
 * Collates existing usernames and birthday dates from CSV, TSV, JSON arrays,
 * raw Discord channel copy-pastes, or freeform lists into normalized, validated entries.
 */
export function parseBirthdayBatch(
  rawText: string,
  options: {
    defaultTimezoneOffset?: number;
    defaultMonth?: number | null;
    existingNormalizedUsernames?: Set<string>;
  } = {}
): CollationPreview {
  const defaultOffset = options.defaultTimezoneOffset ?? 0;
  const defaultMonth =
    typeof options.defaultMonth === 'number' &&
    Number.isInteger(options.defaultMonth) &&
    options.defaultMonth >= 1 &&
    options.defaultMonth <= 12
      ? options.defaultMonth
      : null;
  const defaultTzLabel = formatTimezoneOffset(defaultOffset);
  const existing = options.existingNormalizedUsernames ?? new Set<string>();

  const validRows: CollatedRow[] = [];
  const invalidRows: InvalidCollatedRow[] = [];
  const seenInBatch = new Set<string>();

  const trimmedInput = rawText.trim();
  if (!trimmedInput) {
    return {
      validRows: [],
      invalidRows: [],
      detectedFormat: 'structured',
      summary: {
        totalLines: 0,
        validCount: 0,
        newCount: 0,
        existingConflictCount: 0,
        duplicateInBatchCount: 0,
        invalidCount: 0,
        ignoredChatterCount: 0,
      },
    };
  }

  // Support JSON array input directly
  if (trimmedInput.startsWith('[')) {
    try {
      const parsedJson = JSON.parse(trimmedInput);
      if (Array.isArray(parsedJson)) {
        parsedJson.forEach((item, idx) => {
          const lineNumber = idx + 1;
          const rawLine = JSON.stringify(item);
          if (!item || typeof item !== 'object') {
            invalidRows.push({ lineNumber, raw: rawLine, reason: 'JSON entry must be an object.' });
            return;
          }
          const rec = item as Record<string, unknown>;
          const rawName = String(rec.username ?? rec.name ?? rec.member ?? '').trim();
          const rawNickname = rec.nickname ?? rec.displayName ?? rec.nick;
          const nickname = rawNickname ? String(rawNickname).trim().slice(0, 120) || null : null;
          const rawDate = String(rec.date ?? rec.birthday ?? rec.dob ?? '').trim();
          const rawTz = rec.timezone ?? rec.tz ?? rec.timezoneOffset;
          const discordUserId = rec.discordUserId ? String(rec.discordUserId).trim() : null;
          const notes = rec.notes ? String(rec.notes).trim() : null;

          if (!rawName) {
            invalidRows.push({ lineNumber, raw: rawLine, reason: 'Missing username field.' });
            return;
          }
          const parsedDate =
            parseFlexibleDate(rawDate, defaultMonth) ??
            extractBirthdayFromMessage(rawDate, { defaultMonth })?.date ??
            null;
          if (!parsedDate) {
            invalidRows.push({ lineNumber, raw: rawLine, reason: `Unrecognized date "${rawDate}".` });
            return;
          }
          const parsedTz = parseTimezoneOffset(
            typeof rawTz === 'number' || typeof rawTz === 'string' ? rawTz : null
          );
          const cleanedName = cleanUsername(rawName);
          const normalized = normalizeUsername(cleanedName);
          const status = seenInBatch.has(normalized)
            ? 'duplicate_in_batch'
            : existing.has(normalized)
              ? 'existing_conflict'
              : 'new';
          seenInBatch.add(normalized);

          validRows.push({
            lineNumber,
            raw: rawLine,
            username: cleanedName,
            nickname,
            normalizedUsername: normalized,
            discordUserId,
            birthMonth: parsedDate.month,
            birthDay: parsedDate.day,
            birthYear: parsedDate.year,
            timezoneOffset: parsedTz?.offsetMinutes ?? defaultOffset,
            timezoneLabel: parsedTz?.label ?? defaultTzLabel,
            notes,
            status,
          });
        });

        return buildCollationSummary(validRows, invalidRows, parsedJson.length, 'json', 0);
      }
    } catch {
      // Fall through to Discord chat / line-by-line parser
    }
  }

  const lines = trimmedInput.split(/\r?\n/);

  // Option B: Smart Discord copy-paste detection (multi-line & timestamped Discord chat)
  const discordPreview = tryParseDiscordChatTranscript(
    lines,
    defaultOffset,
    defaultTzLabel,
    existing,
    defaultMonth
  );
  if (discordPreview) {
    return discordPreview;
  }

  let processedLines = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const line = lines[i].trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) {
      continue;
    }

    // Skip CSV header rows
    if (
      processedLines === 0 &&
      /^(username|user|member|name)\s*[,;\t|]\s*(date|birthday|dob)/i.test(line)
    ) {
      continue;
    }

    processedLines += 1;

    // Extract optional trailing parenthetical timezone e.g. "(UTC+9)" or "(EST)"
    let workingLine = line;
    let extractedTz = null as { offsetMinutes: number; label: string } | null;
    const parenTzMatch = workingLine.match(/\(([^()]+)\)\s*$/);
    if (parenTzMatch) {
      const candidateTz = parseTimezoneOffset(parenTzMatch[1]);
      if (candidateTz) {
        extractedTz = candidateTz;
        workingLine = workingLine.slice(0, parenTzMatch.index).trim();
      }
    }

    // Split by structured delimiters: tab, pipe, semicolon, comma (preserve "Month D, YYYY"), " - ", or ":"
    let parts: string[] = [];
    if (workingLine.includes('\t')) {
      parts = workingLine.split('\t').map((s) => s.trim());
    } else if (workingLine.includes('|')) {
      parts = workingLine.split('|').map((s) => s.trim());
    } else if (workingLine.includes(';')) {
      parts = workingLine.split(';').map((s) => s.trim());
    } else if (/\s+[-–—]\s+/.test(workingLine)) {
      parts = workingLine.split(/\s+[-–—]\s+/).map((s) => s.trim());
    } else if (/^[^:]{1,64}:\s+/.test(workingLine)) {
      const idx = workingLine.indexOf(':');
      parts = [workingLine.slice(0, idx).trim(), workingLine.slice(idx + 1).trim()];
    } else if (workingLine.includes(',')) {
      // Handle CSV while preserving commas inside "March 3, 2001"
      const rawCommaParts = workingLine.split(',').map((s) => s.trim());
      if (
        rawCommaParts.length >= 3 &&
        /^[A-Za-z]+\.?\s+\d{1,2}$/.test(rawCommaParts[1]) &&
        /^\d{4}$/.test(rawCommaParts[2])
      ) {
        parts = [
          rawCommaParts[0],
          `${rawCommaParts[1]}, ${rawCommaParts[2]}`,
          ...rawCommaParts.slice(3),
        ];
      } else {
        parts = rawCommaParts;
      }
    } else {
      // Space-separated fallback: e.g. "@sofia 12/06 UTC-5" or "alex 1995-04-12"
      const tokens = workingLine.split(/\s+/);
      if (tokens.length >= 2) {
        const lastTokenTz = parseTimezoneOffset(tokens[tokens.length - 1]);
        if (lastTokenTz && tokens.length >= 3) {
          extractedTz = extractedTz ?? lastTokenTz;
          tokens.pop();
        }
        // Try parsing last 1, 2, or 3 tokens as date
        let matched = false;
        for (const count of [3, 2, 1]) {
          if (tokens.length > count) {
            const candidateDate = tokens.slice(tokens.length - count).join(' ');
            if (parseFlexibleDate(candidateDate, defaultMonth)) {
              parts = [tokens.slice(0, tokens.length - count).join(' '), candidateDate];
              matched = true;
              break;
            }
          }
        }
        if (!matched) {
          parts = [tokens[0], tokens.slice(1).join(' ')];
        }
      }
    }

    parts = parts.filter((p) => p.length > 0);
    if (parts.length < 2) {
      invalidRows.push({
        lineNumber,
        raw: line,
        reason: 'Expected both a username and a birthday date (e.g. "alice, 1998-04-15, UTC-5").',
      });
      continue;
    }

    const rawUsername = parts[0];
    let rawDatePart = parts[1];
    const rawTzPart = parts[2] ?? '';
    let rawNotesPart = parts[3] ?? '';

    // Check if date part has a trailing timezone token e.g. "1998-04-15 UTC-5"
    if (!rawTzPart) {
      const dateTokens = rawDatePart.split(/\s+/);
      if (dateTokens.length >= 2) {
        const maybeTz = parseTimezoneOffset(dateTokens[dateTokens.length - 1]);
        if (maybeTz) {
          extractedTz = extractedTz ?? maybeTz;
          rawDatePart = dateTokens.slice(0, -1).join(' ');
        }
      }
    }

    // Check for Discord mention <@123456789012345678>
    let discordUserId: string | null = null;
    const mentionMatch = rawUsername.match(/^<@!?(\d{15,22})>$/);
    if (mentionMatch) {
      discordUserId = mentionMatch[1];
    }

    const cleanedName = cleanUsername(rawUsername);
    const normalized = normalizeUsername(cleanedName);
    if (!cleanedName || cleanedName.length > 64) {
      invalidRows.push({
        lineNumber,
        raw: line,
        reason: 'Username must be between 1 and 64 characters.',
      });
      continue;
    }

    let parsedDate = parseFlexibleDate(rawDatePart, defaultMonth);
    let parsedTz = extractedTz ?? (rawTzPart ? parseTimezoneOffset(rawTzPart) : null);

    // Fallback: extract birthday date & timezone from casual freeform wording on the right side
    if (!parsedDate) {
      const freeformRight = parts.slice(1).join(', ');
      const freeExtracted = extractBirthdayFromMessage(freeformRight, { defaultMonth });
      if (freeExtracted) {
        parsedDate = freeExtracted.date;
        parsedTz = parsedTz ?? freeExtracted.timezone;
      }
    }

    if (!parsedDate) {
      invalidRows.push({
        lineNumber,
        raw: line,
        reason: `Could not parse birthday date "${rawDatePart}".`,
      });
      continue;
    }

    if (rawTzPart && !parseTimezoneOffset(rawTzPart) && parseFlexibleDate(rawDatePart, defaultMonth)) {
      // Treat non-timezone 3rd column as notes (only when structured date matched directly)
      rawNotesPart = rawNotesPart ? `${rawTzPart} · ${rawNotesPart}` : rawTzPart;
    }

    const status = seenInBatch.has(normalized)
      ? 'duplicate_in_batch'
      : existing.has(normalized)
        ? 'existing_conflict'
        : 'new';
    seenInBatch.add(normalized);

    validRows.push({
      lineNumber,
      raw: line,
      username: cleanedName,
      normalizedUsername: normalized,
      discordUserId,
      birthMonth: parsedDate.month,
      birthDay: parsedDate.day,
      birthYear: parsedDate.year,
      timezoneOffset: parsedTz?.offsetMinutes ?? defaultOffset,
      timezoneLabel: parsedTz?.label ?? defaultTzLabel,
      notes: rawNotesPart || null,
      status,
    });
  }

  return buildCollationSummary(validRows, invalidRows, processedLines, 'structured', 0);
}

export function buildCollationSummary(
  validRows: CollatedRow[],
  invalidRows: InvalidCollatedRow[],
  totalLines: number,
  detectedFormat: CollationPreview['detectedFormat'] = 'structured',
  ignoredChatterCount = 0
): CollationPreview {
  const newCount = validRows.filter((r) => r.status === 'new').length;
  const existingConflictCount = validRows.filter((r) => r.status === 'existing_conflict').length;
  const duplicateInBatchCount = validRows.filter((r) => r.status === 'duplicate_in_batch').length;
  return {
    validRows,
    invalidRows,
    detectedFormat,
    summary: {
      totalLines,
      validCount: validRows.length,
      newCount,
      existingConflictCount,
      duplicateInBatchCount,
      invalidCount: invalidRows.length,
      ignoredChatterCount,
    },
  };
}

export interface LocalTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export function getLocalTimeParts(nowUtc: Date, offsetMinutes: number): LocalTimeParts {
  const shifted = new Date(nowUtc.getTime() + offsetMinutes * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export interface BirthdayScheduleComputation {
  localYear: number;
  localMonth: number;
  localDay: number;
  localHour: number;
  localTimeFormatted: string;
  daysUntil: number;
  isToday: boolean;
  isUpcoming: boolean;
  nextOccurrenceIso: string;
  turningAge: number | null;
  celebratedOnLeapFallback: boolean;
}

export function computeBirthdaySchedule(
  entry: {
    birthMonth: number;
    birthDay: number;
    birthYear?: number | null;
    timezoneOffset: number;
  },
  upcomingDaysBefore: number,
  nowUtc = new Date()
): BirthdayScheduleComputation {
  const local = getLocalTimeParts(nowUtc, entry.timezoneOffset);
  const todayUtcMid = Date.UTC(local.year, local.month - 1, local.day);

  const getCelebrationDay = (year: number) => {
    if (entry.birthMonth === 2 && entry.birthDay === 29 && !isLeapYear(year)) {
      return { day: 28, leapFallback: true };
    }
    return { day: entry.birthDay, leapFallback: false };
  };

  let targetYear = local.year;
  let celebration = getCelebrationDay(targetYear);
  let targetUtcMid = Date.UTC(targetYear, entry.birthMonth - 1, celebration.day);

  if (targetUtcMid < todayUtcMid) {
    targetYear += 1;
    celebration = getCelebrationDay(targetYear);
    targetUtcMid = Date.UTC(targetYear, entry.birthMonth - 1, celebration.day);
  }

  const daysUntil = Math.round((targetUtcMid - todayUtcMid) / (24 * 60 * 60 * 1000));
  const isToday = daysUntil === 0;
  const isUpcoming = daysUntil > 0 && daysUntil <= upcomingDaysBefore;
  const turningAge = entry.birthYear ? targetYear - entry.birthYear : null;

  const nextOccurrenceIso = `${targetYear}-${String(entry.birthMonth).padStart(2, '0')}-${String(
    celebration.day
  ).padStart(2, '0')}`;

  const localTimeFormatted = `${String(local.hour).padStart(2, '0')}:${String(
    local.minute
  ).padStart(2, '0')}`;

  return {
    localYear: local.year,
    localMonth: local.month,
    localDay: local.day,
    localHour: local.hour,
    localTimeFormatted,
    daysUntil,
    isToday,
    isUpcoming,
    nextOccurrenceIso,
    turningAge,
    celebratedOnLeapFallback: celebration.leapFallback,
  };
}

export function renderNotificationTemplate(
  template: string,
  params: {
    username: string;
    nickname?: string | null;
    discordUserId?: string | null;
    birthMonth: number;
    birthDay: number;
    birthYear?: number | null;
    daysUntil: number;
    turningAge?: number | null;
    mentionEveryone?: boolean;
  }
): string {
  const mention = params.discordUserId ? `<@${params.discordUserId}>` : `@${params.username}`;
  const displayName = params.nickname?.trim() || params.username;
  const dateLabel = formatBirthdayDisplay(params.birthMonth, params.birthDay, null);
  const ageText = params.turningAge ? `${params.turningAge}` : '';

  let rendered = template
    .replace(/\{mention\}/gi, mention)
    .replace(/\{username\}/gi, params.username)
    .replace(/\{nickname\}/gi, displayName)
    .replace(/\{date\}/gi, dateLabel)
    .replace(/\{days\}/gi, String(params.daysUntil))
    .replace(/\{age\}/gi, ageText);

  if (params.mentionEveryone && !rendered.includes('@everyone')) {
    rendered = `@everyone ${rendered}`;
  }

  return rendered.trim();
}
