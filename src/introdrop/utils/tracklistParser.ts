import type { QuizTrack } from '../types/quiz';

export interface ParsedLine {
  rawInput: string;
  queryArtist: string;
  queryTitle: string;
}

function parseCsvRow(line: string, delimiter: ',' | '\t' | ';'): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function isUriOrNoise(val: string): boolean {
  const v = val.trim().toLowerCase();
  return (
    v.startsWith('spotify:') ||
    v.startsWith('https://') ||
    v.startsWith('http://') ||
    /^\d{1,2}:\d{2}$/.test(v) ||
    /^\d{4,}$/.test(v) ||
    /^\d{4}-\d{2}-\d{2}/.test(v)
  );
}

function cleanArtistField(artist: string): string {
  return artist
    .replace(/;\s*/g, ', ')
    .replace(/^["']|["']$/g, '')
    .trim();
}

export function parseTracklistInput(input: string): ParsedLine[] {
  const rawLines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) return [];

  const firstLine = rawLines[0];
  const hasTabs =
    rawLines.filter((l) => l.includes('\t')).length >= Math.ceil(rawLines.length * 0.5);
  const commaCountFirst = parseCsvRow(firstLine, ',').length;
  const hasCsvStructure =
    !hasTabs &&
    commaCountFirst >= 2 &&
    rawLines.slice(0, Math.min(5, rawLines.length)).every((l) => parseCsvRow(l, ',').length >= 2);

  if (hasTabs || hasCsvStructure) {
    const delimiter: '\t' | ',' = hasTabs ? '\t' : ',';
    const headerCells = parseCsvRow(firstLine, delimiter).map((c) => c.toLowerCase());

    const titleCol = headerCells.findIndex((c) =>
      /^(track\s*name|song\s*name|song\s*title|track|title|song)$/.test(c)
    );
    const artistCol = headerCells.findIndex((c) =>
      /^(artist\s*name\(s\)|artist\s*names?|artist|performer|band)$/.test(c)
    );

    const hasHeaderRow =
      titleCol !== -1 ||
      artistCol !== -1 ||
      headerCells.some((c) =>
        /(spotify\s*uri|track\s*uri|album\s*name|duration|added\s*at|isrc)/i.test(c)
      );

    const dataLines = hasHeaderRow ? rawLines.slice(1) : rawLines;
    const results: ParsedLine[] = [];

    for (const line of dataLines) {
      const cols = parseCsvRow(line, delimiter);
      if (cols.length < 2) continue;

      let title = '';
      let artist = '';

      if (titleCol !== -1 && artistCol !== -1) {
        title = cols[titleCol] ?? '';
        artist = cleanArtistField(cols[artistCol] ?? '');
      } else {
        const meaningful = cols.filter((c) => c.length > 0 && !isUriOrNoise(c));
        if (meaningful.length >= 2) {
          if (titleCol !== -1) {
            title = cols[titleCol] ?? meaningful[0];
            artist = cleanArtistField(meaningful.find((m) => m !== title) ?? '');
          } else if (artistCol !== -1) {
            artist = cleanArtistField(cols[artistCol] ?? meaningful[0]);
            title = meaningful.find((m) => m !== cols[artistCol]) ?? '';
          } else {
            const startedWithUri = cols[0].toLowerCase().startsWith('spotify:');
            if (startedWithUri) {
              title = meaningful[0];
              artist = cleanArtistField(meaningful[1]);
            } else {
              artist = cleanArtistField(meaningful[0]);
              title = meaningful[1];
            }
          }
        } else if (meaningful.length === 1) {
          title = meaningful[0];
        }
      }

      if (title || artist) {
        results.push({
          rawInput: line,
          queryArtist: artist,
          queryTitle: title,
        });
      }
    }

    if (results.length > 0) return results;
  }

  const parsed: ParsedLine[] = [];
  for (const originalLine of rawLines) {
    const cleaned = originalLine.replace(/^(?:#?\d{1,3}[\.\)\-:\s]+)\s*/, '').trim();
    if (!cleaned) continue;

    const dashParts = cleaned.split(/\s+[-–—]\s+/);
    if (dashParts.length >= 2) {
      const artist = dashParts[0].trim();
      const title = dashParts.slice(1).join(' - ').trim();
      parsed.push({ rawInput: originalLine, queryArtist: artist, queryTitle: title });
      continue;
    }

    const byMatch = cleaned.match(/^(.+?)\s+by\s+(.+)$/i);
    if (byMatch) {
      parsed.push({
        rawInput: originalLine,
        queryArtist: byMatch[2].trim(),
        queryTitle: byMatch[1].trim(),
      });
      continue;
    }

    parsed.push({ rawInput: originalLine, queryArtist: '', queryTitle: cleaned });
  }

  return parsed;
}

export function createPendingTracks(lines: ParsedLine[]): QuizTrack[] {
  return lines.map((line, index) => ({
    id: `trk_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
    rawInput: line.rawInput,
    queryArtist: line.queryArtist,
    queryTitle: line.queryTitle,
    status: 'pending',
    selectedMatch: null,
    alternatives: [],
    startOffset: 0,
  }));
}

function normalizeTrackKeyPart(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\((?:[^)]*(?:remaster|radio edit|single version|album version|explicit|clean|bonus track|feat\.?|ft\.?)[^)]*)\)/gi, ' ')
    .replace(/\[(?:[^\]]*(?:remaster|radio edit|single version|album version|explicit|clean|bonus track|feat\.?|ft\.?)[^\]]*)\]/gi, ' ')
    .replace(/\s*[-–—]\s*(?:\d{4}\s*)?remaster.*$/i, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractTrackFingerprints(track: QuizTrack): {
  itunesId: number | null;
  pairKeys: string[];
  titleKeys: string[];
  hasArtist: boolean;
  rawKey: string;
} {
  const pairKeys: string[] = [];
  const titleKeys: string[] = [];

  const qArtist = normalizeTrackKeyPart(track.queryArtist || '');
  const qTitle = normalizeTrackKeyPart(track.queryTitle || '');
  if (qArtist && qTitle) {
    pairKeys.push(`${qArtist}::${qTitle}`);
  }
  if (qTitle) {
    titleKeys.push(qTitle);
  }

  const mArtist = normalizeTrackKeyPart(track.selectedMatch?.artistName || '');
  const mTitle = normalizeTrackKeyPart(track.selectedMatch?.trackName || '');
  if (mArtist && mTitle) {
    const key = `${mArtist}::${mTitle}`;
    if (!pairKeys.includes(key)) pairKeys.push(key);
  }
  if (mTitle && !titleKeys.includes(mTitle)) {
    titleKeys.push(mTitle);
  }

  const hasArtist = Boolean(qArtist || mArtist);
  const rawKey = normalizeTrackKeyPart(track.rawInput || '');

  return {
    itunesId: track.selectedMatch?.trackId ?? null,
    pairKeys,
    titleKeys,
    hasArtist,
    rawKey,
  };
}

/**
 * Filters out incoming tracks that duplicate either an existing track in the playlist
 * or an earlier track within the same incoming batch.
 */
export function dedupeAppendedTracks(
  existingTracks: QuizTrack[],
  incomingTracks: QuizTrack[]
): { added: QuizTrack[]; skippedCount: number } {
  const seenItunesIds = new Set<number>();
  const seenPairs = new Set<string>();
  const seenAllTitles = new Set<string>();
  const seenNoArtistTitles = new Set<string>();
  const seenRawFallback = new Set<string>();

  const registerTrack = (track: QuizTrack) => {
    const fp = extractTrackFingerprints(track);
    if (fp.itunesId !== null) seenItunesIds.add(fp.itunesId);
    for (const pk of fp.pairKeys) seenPairs.add(pk);
    for (const tk of fp.titleKeys) {
      seenAllTitles.add(tk);
      if (!fp.hasArtist) seenNoArtistTitles.add(tk);
    }
    if (fp.pairKeys.length === 0 && fp.titleKeys.length === 0 && fp.rawKey) {
      seenRawFallback.add(fp.rawKey);
    }
  };

  for (const existing of existingTracks) {
    registerTrack(existing);
  }

  const added: QuizTrack[] = [];
  let skippedCount = 0;

  for (const candidate of incomingTracks) {
    const fp = extractTrackFingerprints(candidate);

    const isDuplicate =
      (fp.itunesId !== null && seenItunesIds.has(fp.itunesId)) ||
      fp.pairKeys.some((pk) => seenPairs.has(pk)) ||
      (!fp.hasArtist && fp.titleKeys.some((tk) => seenAllTitles.has(tk))) ||
      (fp.hasArtist && fp.titleKeys.some((tk) => seenNoArtistTitles.has(tk))) ||
      (fp.pairKeys.length === 0 &&
        fp.titleKeys.length === 0 &&
        Boolean(fp.rawKey) &&
        seenRawFallback.has(fp.rawKey));

    if (isDuplicate) {
      skippedCount++;
      continue;
    }

    registerTrack(candidate);
    added.push(candidate);
  }

  return { added, skippedCount };
}
