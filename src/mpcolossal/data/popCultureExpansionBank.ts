import type { SectorInfo, VocabEntry } from './wordBank';
import { POP_CULTURE_MUSIC_MOVIES } from './popCultureMusicMovies';
import { POP_CULTURE_BOOKS_TV } from './popCultureBooksTv';
import { POP_CULTURE_GAMES_COMICS } from './popCultureGamesComics';
import { POP_CULTURE_EXTRA_MUSIC_MOVIES } from './popCultureExtraMusicMovies';
import { POP_CULTURE_EXTRA_BOOKS_TV_ICONS } from './popCultureExtraBooksTvIcons';
import { POP_CULTURE_CHART_HITS_CLASSICS } from './popCultureChartHitsAndClassics';

/**
 * 15 brand-new Popular Culture sectors wrapping the East (col 7) and South (row 7)
 * outer wings of the expanded 320×320 REALLY Colossal Atlas (8×8 = 64 sectors total).
 */
export const COLOSSAL2_POP_CULTURE_SECTORS: SectorInfo[] = [
  // East Wing (sCol === 7, sRow = 0..6)
  {
    id: 49,
    name: 'Chart-Toppers Row',
    subtitle: 'Pop anthems, global icons, and billboard royalty',
    questTitle: 'Platinum Record Run',
    questDescription: 'Spin through chart-topping singers, hit singles, and stadium legends.',
  },
  {
    id: 50,
    name: 'Silver Screen Boulevard',
    subtitle: 'Hollywood blockbusters, Oscar winners, and iconic film quotes',
    questTitle: 'Opening Night Premiere',
    questDescription: 'Walk the red carpet across classic and modern cinema milestones.',
  },
  {
    id: 51,
    name: 'Bestseller Alcove',
    subtitle: 'Beloved novels, page-turning sagas, and legendary authors',
    questTitle: 'First Edition Hunt',
    questDescription: 'Uncover classic literature, BookTok hits, and unforgettable characters.',
  },
  {
    id: 52,
    name: 'Primetime Plaza',
    subtitle: 'Prestige dramas, cult sitcoms, and binge-worthy series',
    questTitle: 'Season Finale Marathon',
    questDescription: 'Tune into iconic television moments from golden-age sitcoms to streaming hits.',
  },
  {
    id: 53,
    name: 'Vinyl & Festival Stage',
    subtitle: 'Rock bands, hip-hop pioneers, indie gems, and live headliners',
    questTitle: 'Backstage All-Access',
    questDescription: 'Decode legendary albums, festival headliners, and genre-defining acts.',
  },
  {
    id: 54,
    name: 'Director’s Cut Studio',
    subtitle: 'Visionary auteurs, cult classics, and movie magic behind the lens',
    questTitle: 'Final Cut Approval',
    questDescription: 'Explore celebrated directors, memorable characters, and film craft.',
  },
  {
    id: 55,
    name: 'Arcade & Console Alley',
    subtitle: 'Video game legends, beloved heroes, and indie favorites',
    questTitle: 'High Score Champion',
    questDescription: 'Level up through retro arcade cabinets, RPG realms, and console icons.',
  },

  // South Wing (sRow === 7, sCol = 0..6)
  {
    id: 56,
    name: 'Paperback Sanctum',
    subtitle: 'Sci-fi realms, gothic mysteries, and fantasy worlds in print',
    questTitle: 'Archivist of Lore',
    questDescription: 'Journey across imaginary literary universes and timeless storytellers.',
  },
  {
    id: 57,
    name: 'Soundtrack Amphitheater',
    subtitle: 'Unforgettable scores, musicals, and show-stopping melodies',
    questTitle: 'Standing Ovation',
    questDescription: 'Harmonize film composers, Broadway hits, and iconic musical moments.',
  },
  {
    id: 58,
    name: 'Comic & Manga Strip',
    subtitle: 'Superheroes, graphic novels, and celebrated panels',
    questTitle: 'Origin Story Issue',
    questDescription: 'Assemble masked heroes, comic legends, and manga favorites.',
  },
  {
    id: 59,
    name: 'Streaming & Anime Lounge',
    subtitle: 'Animated masterpieces, shonen hits, and cult TV favorites',
    questTitle: 'Next Episode Queue',
    questDescription: 'Binge through acclaimed anime series, cartoon classics, and viral shows.',
  },
  {
    id: 60,
    name: 'Broadway Marquee',
    subtitle: 'West End spectacles, Tony winners, and stage legends',
    questTitle: 'Curtain Call Encore',
    questDescription: 'Step into the spotlight across dazzling musicals and theatrical icons.',
  },
  {
    id: 61,
    name: 'Cult Cinema Vault',
    subtitle: 'Midnight movies, sci-fi thrillers, and genre favorites',
    questTitle: 'Midnight Screening',
    questDescription: 'Unlock beloved cult films, plot twists, and fan-favorite franchises.',
  },
  {
    id: 62,
    name: 'Viral & Pop Icons Plaza',
    subtitle: 'Cultural phenomena, collectibles, and modern entertainment lore',
    questTitle: 'Hall of Pop Fame',
    questDescription: 'Trace the trends, toys, memes, and icons that shaped popular culture.',
  },

  // Southeast Grand Corner (sRow === 7, sCol === 7)
  {
    id: 63,
    name: 'Pop Culture Pantheon',
    subtitle: 'The ultimate corner of the 320×320 REALLY Colossal Atlas',
    questTitle: 'Crown of the 320×320',
    questDescription: 'Conquer the grand pop-culture summit of the 102,400-square atlas.',
  },
];

const RAW_POP_CULTURE_TUPLES = [
  ...POP_CULTURE_MUSIC_MOVIES,
  ...POP_CULTURE_BOOKS_TV,
  ...POP_CULTURE_GAMES_COMICS,
  ...POP_CULTURE_EXTRA_MUSIC_MOVIES,
  ...POP_CULTURE_EXTRA_BOOKS_TV_ICONS,
  ...POP_CULTURE_CHART_HITS_CLASSICS,
] as const;

export const POP_CULTURE_EXPANSION_VOCAB: VocabEntry[] = (() => {
  const seen = new Set<string>();
  const list: VocabEntry[] = [];
  for (const [rawWord, rawClue, category] of RAW_POP_CULTURE_TUPLES) {
    // Reject entries that contained digits in the raw word (so answers like CATCH22 don't turn into CATCH)
    if (/[0-9]/.test(rawWord)) continue;
    const w = rawWord.toUpperCase().replace(/[^A-Z]/g, '');
    if (w.length < 4 || w.length > 15 || seen.has(w)) continue;
    seen.add(w);
    list.push({
      word: w,
      standardClue: rawClue.trim(),
      category,
    });
  }
  return list;
})();
