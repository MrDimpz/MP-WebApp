import type { PointlessQuestion, RoundKind } from '../types/game';
import { EXPANSION_QUESTIONS } from './questionsExpansion';
import { MEGA_PACK_QUESTIONS } from './questionsMegaPack';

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

const CORE_QUESTIONS: PointlessQuestion[] = [
  // =========================================================================
  // ROUND 1 — OPEN CATEGORY QUESTIONS (100 people, 100 seconds)
  // =========================================================================
  {
    id: 'open-med-countries',
    kind: 'OPEN',
    category: 'Geography',
    title: 'Mediterranean Coastlines',
    prompt: 'Name a sovereign country with a coastline on the Mediterranean Sea',
    surveyLine: 'We gave 100 people 100 seconds to name as many countries bordering the Mediterranean Sea as they could.',
    cohostNote: 'Spain, France, Italy and Greece always dominate the top of the board — while the Adriatic and Levantine coastlines hold the golden pointless answers.',
    botWrongGuesses: ['Portugal', 'Switzerland', 'Jordan', 'Bulgaria', 'Romania'],
    answers: [
      { id: 'med-1', text: 'Italy', score: 86, aliases: ['italia'] },
      { id: 'med-2', text: 'Spain', score: 84, aliases: ['espana'] },
      { id: 'med-3', text: 'Greece', score: 79, aliases: ['hellas'] },
      { id: 'med-4', text: 'France', score: 74, aliases: [] },
      { id: 'med-5', text: 'Turkey', score: 52, aliases: ['turkiye'] },
      { id: 'med-6', text: 'Egypt', score: 44, aliases: [] },
      { id: 'med-7', text: 'Croatia', score: 38, aliases: [] },
      { id: 'med-8', text: 'Morocco', score: 34, aliases: [] },
      { id: 'med-9', text: 'Cyprus', score: 31, aliases: [] },
      { id: 'med-10', text: 'Malta', score: 24, aliases: [] },
      { id: 'med-11', text: 'Tunisia', score: 22, aliases: [] },
      { id: 'med-12', text: 'Algeria', score: 17, aliases: [] },
      { id: 'med-13', text: 'Libya', score: 15, aliases: [] },
      { id: 'med-14', text: 'Israel', score: 14, aliases: [] },
      { id: 'med-15', text: 'Monaco', score: 9, aliases: [] },
      { id: 'med-16', text: 'Lebanon', score: 6, aliases: [] },
      { id: 'med-17', text: 'Syria', score: 4, aliases: [] },
      { id: 'med-18', text: 'Albania', score: 3, aliases: [] },
      { id: 'med-19', text: 'Slovenia', score: 1, aliases: [] },
      { id: 'med-20', text: 'Montenegro', score: 0, aliases: [], fact: 'Montenegro has nearly 300 km of Adriatic coast along the Mediterranean basin.' },
      { id: 'med-21', text: 'Bosnia and Herzegovina', score: 0, aliases: ['bosnia', 'bosnia herzegovina'], fact: 'Its tiny 20 km coastal strip at Neum gives it direct Mediterranean access!' },
    ],
  },
  {
    id: 'open-single-letter-elements',
    kind: 'OPEN',
    category: 'Science & Nature',
    title: 'Single-Letter Chemical Elements',
    prompt: 'Name a chemical element whose periodic table symbol is a single letter',
    surveyLine: 'We gave 100 people 100 seconds to name chemical elements represented by a single-letter symbol.',
    cohostNote: 'There are only 14 single-letter elements in the entire periodic table — Tungsten (W) and Yttrium (Y) are classic Pointless gold.',
    botWrongGuesses: ['Gold', 'Silver', 'Iron', 'Helium', 'Sodium', 'Mercury', 'Lead'],
    answers: [
      { id: 'el-1', text: 'Hydrogen', score: 88, aliases: ['h'] },
      { id: 'el-2', text: 'Oxygen', score: 85, aliases: ['o'] },
      { id: 'el-3', text: 'Carbon', score: 78, aliases: ['c'] },
      { id: 'el-4', text: 'Nitrogen', score: 61, aliases: ['n'] },
      { id: 'el-5', text: 'Potassium', score: 42, aliases: ['k'] },
      { id: 'el-6', text: 'Sulfur', score: 36, aliases: ['sulphur', 's'] },
      { id: 'el-7', text: 'Fluorine', score: 29, aliases: ['f'] },
      { id: 'el-8', text: 'Iodine', score: 25, aliases: ['i'] },
      { id: 'el-9', text: 'Phosphorus', score: 22, aliases: ['p'] },
      { id: 'el-10', text: 'Boron', score: 18, aliases: ['b'] },
      { id: 'el-11', text: 'Uranium', score: 14, aliases: ['u'] },
      { id: 'el-12', text: 'Tungsten', score: 5, aliases: ['w', 'wolfram'], fact: 'Symbol W comes from the mineral wolframite.' },
      { id: 'el-13', text: 'Vanadium', score: 0, aliases: ['v'], fact: 'Named after Vanadis, the Old Norse goddess of beauty.' },
      { id: 'el-14', text: 'Yttrium', score: 0, aliases: ['y'], fact: 'Named after the Swedish village of Ytterby, which inspired four element names!' },
    ],
  },
  {
    id: 'open-shakespeare-plays',
    kind: 'OPEN',
    category: 'Literature & Wordplay',
    title: 'Plays by William Shakespeare',
    prompt: 'Name any play written by William Shakespeare',
    surveyLine: 'We gave 100 people 100 seconds to name as many plays by William Shakespeare as they could.',
    cohostNote: 'Everyone remembers Romeo and Juliet and Macbeth — the late romances and Roman histories are where the 0-point gems live.',
    botWrongGuesses: ['Doctor Faustus', 'The Alchemist', 'Paradise Lost', 'Beowulf'],
    answers: [
      { id: 'sh-1', text: 'Romeo and Juliet', score: 91, aliases: ['romeo & juliet'] },
      { id: 'sh-2', text: 'Macbeth', score: 87, aliases: [] },
      { id: 'sh-3', text: 'Hamlet', score: 83, aliases: [] },
      { id: 'sh-4', text: 'A Midsummer Night\'s Dream', score: 66, aliases: ['midsummer nights dream', 'midsummer night dream'] },
      { id: 'sh-5', text: 'Othello', score: 58, aliases: [] },
      { id: 'sh-6', text: 'King Lear', score: 45, aliases: [] },
      { id: 'sh-7', text: 'The Tempest', score: 39, aliases: ['tempest'] },
      { id: 'sh-8', text: 'Twelfth Night', score: 34, aliases: [] },
      { id: 'sh-9', text: 'Julius Caesar', score: 32, aliases: [] },
      { id: 'sh-10', text: 'The Merchant of Venice', score: 29, aliases: ['merchant of venice'] },
      { id: 'sh-11', text: 'Much Ado About Nothing', score: 27, aliases: [] },
      { id: 'sh-12', text: 'Richard III', score: 22, aliases: ['richard the third', 'richard 3'] },
      { id: 'sh-13', text: 'The Taming of the Shrew', score: 21, aliases: ['taming of the shrew'] },
      { id: 'sh-14', text: 'Henry V', score: 18, aliases: ['henry the fifth', 'henry 5'] },
      { id: 'sh-15', text: 'As You Like It', score: 16, aliases: [] },
      { id: 'sh-16', text: 'Antony and Cleopatra', score: 11, aliases: ['anthony and cleopatra'] },
      { id: 'sh-17', text: 'The Winter\'s Tale', score: 7, aliases: ['winters tale'] },
      { id: 'sh-18', text: 'Measure for Measure', score: 5, aliases: [] },
      { id: 'sh-19', text: 'Coriolanus', score: 2, aliases: [] },
      { id: 'sh-20', text: 'Titus Andronicus', score: 1, aliases: [] },
      { id: 'sh-21', text: 'Cymbeline', score: 0, aliases: [], fact: 'One of Shakespeare\'s late romances, set in ancient Celtic Britain.' },
      { id: 'sh-22', text: 'Timon of Athens', score: 0, aliases: [], fact: 'Co-written with Thomas Middleton and likely never staged in Shakespeare\'s lifetime.' },
      { id: 'sh-23', text: 'Pericles', score: 0, aliases: ['pericles prince of tyre'], fact: 'Omitted from the First Folio of 1623 despite being hugely popular on stage!' },
      { id: 'sh-24', text: 'Troilus and Cressida', score: 0, aliases: [], fact: 'A dark problem play set during the Trojan War.' },
    ],
  },
  {
    id: 'open-summer-olympics-hosts',
    kind: 'OPEN',
    category: 'Sport',
    title: 'Summer Olympic Host Nations',
    prompt: 'Name a country that has hosted the modern Summer Olympic Games',
    surveyLine: 'We gave 100 people 100 seconds to name countries that have hosted the Summer Olympics.',
    cohostNote: 'Only 19 countries have ever hosted the Summer Games — early European hosts from 1912 to 1952 are classic low scorers.',
    botWrongGuesses: ['India', 'Norway', 'Switzerland', 'South Africa', 'Poland', 'Ireland'],
    answers: [
      { id: 'oly-1', text: 'United Kingdom', score: 92, aliases: ['uk', 'great britain', 'britain', 'england'] },
      { id: 'oly-2', text: 'United States', score: 88, aliases: ['usa', 'us', 'america', 'united states of america'] },
      { id: 'oly-3', text: 'France', score: 85, aliases: [] },
      { id: 'oly-4', text: 'Japan', score: 81, aliases: [] },
      { id: 'oly-5', text: 'China', score: 76, aliases: [] },
      { id: 'oly-6', text: 'Greece', score: 72, aliases: [] },
      { id: 'oly-7', text: 'Brazil', score: 69, aliases: [] },
      { id: 'oly-8', text: 'Australia', score: 63, aliases: [] },
      { id: 'oly-9', text: 'Germany', score: 54, aliases: ['west germany'] },
      { id: 'oly-10', text: 'Spain', score: 42, aliases: [] },
      { id: 'oly-11', text: 'Italy', score: 38, aliases: [] },
      { id: 'oly-12', text: 'Russia', score: 33, aliases: ['soviet union', 'ussr'] },
      { id: 'oly-13', text: 'South Korea', score: 26, aliases: ['korea'] },
      { id: 'oly-14', text: 'Canada', score: 21, aliases: [] },
      { id: 'oly-15', text: 'Mexico', score: 17, aliases: [] },
      { id: 'oly-16', text: 'Sweden', score: 4, aliases: [], fact: 'Stockholm hosted the 1912 Games.' },
      { id: 'oly-17', text: 'Netherlands', score: 2, aliases: ['holland'], fact: 'Amsterdam hosted in 1928.' },
      { id: 'oly-18', text: 'Belgium', score: 0, aliases: [], fact: 'Antwerp hosted the 1920 Games, where the five-ring Olympic flag debuted!' },
      { id: 'oly-19', text: 'Finland', score: 0, aliases: [], fact: 'Helsinki hosted the 1952 Summer Olympics.' },
    ],
  },
  {
    id: 'open-pasta-shapes',
    kind: 'OPEN',
    category: 'Food & Drink',
    title: 'Italian Pasta Shapes',
    prompt: 'Name a traditional Italian pasta shape',
    surveyLine: 'We gave 100 people 100 seconds to name as many shapes of Italian pasta as they could.',
    cohostNote: 'Spaghetti and Penne score sky-high, while regional southern shapes like Trofie and Orecchiette drop straight to zero.',
    botWrongGuesses: ['Risotto', 'Gnocchi', 'Bruschetta', 'Tiramisu', 'Polenta'],
    answers: [
      { id: 'pas-1', text: 'Spaghetti', score: 94, aliases: [] },
      { id: 'pas-2', text: 'Penne', score: 82, aliases: ['penne rigate'] },
      { id: 'pas-3', text: 'Macaroni', score: 77, aliases: ['maccheroni'] },
      { id: 'pas-4', text: 'Fusilli', score: 69, aliases: [] },
      { id: 'pas-5', text: 'Lasagne', score: 65, aliases: ['lasagna'] },
      { id: 'pas-6', text: 'Tagliatelle', score: 56, aliases: [] },
      { id: 'pas-7', text: 'Ravioli', score: 53, aliases: [] },
      { id: 'pas-8', text: 'Linguine', score: 48, aliases: [] },
      { id: 'pas-9', text: 'Tortellini', score: 41, aliases: [] },
      { id: 'pas-10', text: 'Farfalle', score: 36, aliases: ['bow tie'] },
      { id: 'pas-11', text: 'Rigatoni', score: 34, aliases: [] },
      { id: 'pas-12', text: 'Fettuccine', score: 29, aliases: [] },
      { id: 'pas-13', text: 'Cannelloni', score: 24, aliases: [] },
      { id: 'pas-14', text: 'Orzo', score: 17, aliases: [] },
      { id: 'pas-15', text: 'Conchiglie', score: 9, aliases: ['conchiglioni'] },
      { id: 'pas-16', text: 'Pappardelle', score: 7, aliases: [] },
      { id: 'pas-17', text: 'Bucatini', score: 4, aliases: [] },
      { id: 'pas-18', text: 'Orecchiette', score: 2, aliases: [] },
      { id: 'pas-19', text: 'Cavatappi', score: 0, aliases: [], fact: 'Spiral-shaped tubes whose name literally means "corkscrews".' },
      { id: 'pas-20', text: 'Trofie', score: 0, aliases: [], fact: 'Short twisted Ligurian pasta traditionally served with Genoese pesto.' },
      { id: 'pas-21', text: 'Gemelli', score: 0, aliases: [], fact: 'Italian for "twins" — a single S-shaped strand twisted in a spiral.' },
      { id: 'pas-22', text: 'Radiatori', score: 0, aliases: [], fact: 'Squat ruffled shapes modelled after vintage industrial radiators!' },
    ],
  },
  {
    id: 'open-james-bond-films',
    kind: 'OPEN',
    category: 'Film & TV',
    title: 'Official James Bond Films',
    prompt: 'Name any official Eon Productions James Bond film',
    surveyLine: 'We gave 100 people 100 seconds to name official James Bond films.',
    cohostNote: 'Skyfall and Goldfinger are near the top every time, whereas the Timothy Dalton and late Roger Moore eras are goldmines.',
    botWrongGuesses: ['Never Say Never Again', 'Johnny English', 'Austin Powers', 'Mission Impossible'],
    answers: [
      { id: 'jb-1', text: 'Skyfall', score: 84, aliases: [] },
      { id: 'jb-2', text: 'Casino Royale', score: 79, aliases: [] },
      { id: 'jb-3', text: 'Goldfinger', score: 76, aliases: [] },
      { id: 'jb-4', text: 'No Time to Die', score: 71, aliases: [] },
      { id: 'jb-5', text: 'GoldenEye', score: 64, aliases: ['golden eye'] },
      { id: 'jb-6', text: 'Dr. No', score: 58, aliases: ['dr no', 'doctor no'] },
      { id: 'jb-7', text: 'Spectre', score: 53, aliases: [] },
      { id: 'jb-8', text: 'Live and Let Die', score: 47, aliases: [] },
      { id: 'jb-9', text: 'Diamonds Are Forever', score: 41, aliases: [] },
      { id: 'jb-10', text: 'From Russia with Love', score: 38, aliases: [] },
      { id: 'jb-11', text: 'Quantum of Solace', score: 35, aliases: [] },
      { id: 'jb-12', text: 'Die Another Day', score: 29, aliases: [] },
      { id: 'jb-13', text: 'Octopussy', score: 26, aliases: [] },
      { id: 'jb-14', text: 'Moonraker', score: 24, aliases: [] },
      { id: 'jb-15', text: 'The Spy Who Loved Me', score: 22, aliases: ['spy who loved me'] },
      { id: 'jb-16', text: 'Thunderball', score: 17, aliases: [] },
      { id: 'jb-17', text: 'You Only Live Twice', score: 15, aliases: [] },
      { id: 'jb-18', text: 'Tomorrow Never Dies', score: 14, aliases: [] },
      { id: 'jb-19', text: 'The World Is Not Enough', score: 11, aliases: ['world is not enough'] },
      { id: 'jb-20', text: 'The Man with the Golden Gun', score: 9, aliases: ['man with the golden gun'] },
      { id: 'jb-21', text: 'A View to a Kill', score: 5, aliases: ['view to a kill'] },
      { id: 'jb-22', text: 'On Her Majesty\'s Secret Service', score: 4, aliases: ['on her majestys secret service'] },
      { id: 'jb-23', text: 'For Your Eyes Only', score: 2, aliases: [] },
      { id: 'jb-24', text: 'Licence to Kill', score: 0, aliases: ['license to kill'], fact: 'Timothy Dalton\'s second and final Bond outing in 1989.' },
      { id: 'jb-25', text: 'The Living Daylights', score: 0, aliases: ['living daylights'], fact: 'Featured a-ha\'s chart-topping title theme in 1987.' },
    ],
  },
  {
    id: 'open-eurovision-winners',
    kind: 'OPEN',
    category: 'Music',
    title: 'Eurovision Winning Nations',
    prompt: 'Name a country that has won the Eurovision Song Contest',
    surveyLine: 'We gave 100 people 100 seconds to name countries that have won the Eurovision Song Contest.',
    cohostNote: 'Sweden and Ireland share the all-time record of 7 wins each — while one-time winners from the early 2000s are pure gold.',
    botWrongGuesses: ['Australia', 'Iceland', 'Poland', 'Croatia', 'Cyprus', 'Malta'],
    answers: [
      { id: 'eur-1', text: 'Sweden', score: 85, aliases: [] },
      { id: 'eur-2', text: 'United Kingdom', score: 78, aliases: ['uk', 'great britain', 'britain'] },
      { id: 'eur-3', text: 'Ireland', score: 72, aliases: [] },
      { id: 'eur-4', text: 'Italy', score: 58, aliases: [] },
      { id: 'eur-5', text: 'Ukraine', score: 55, aliases: [] },
      { id: 'eur-6', text: 'France', score: 49, aliases: [] },
      { id: 'eur-7', text: 'Switzerland', score: 44, aliases: [] },
      { id: 'eur-8', text: 'Germany', score: 40, aliases: [] },
      { id: 'eur-9', text: 'Netherlands', score: 34, aliases: ['holland'] },
      { id: 'eur-10', text: 'Norway', score: 32, aliases: [] },
      { id: 'eur-11', text: 'Israel', score: 27, aliases: [] },
      { id: 'eur-12', text: 'Denmark', score: 23, aliases: [] },
      { id: 'eur-13', text: 'Austria', score: 22, aliases: [] },
      { id: 'eur-14', text: 'Spain', score: 19, aliases: [] },
      { id: 'eur-15', text: 'Greece', score: 16, aliases: [] },
      { id: 'eur-16', text: 'Finland', score: 14, aliases: [] },
      { id: 'eur-17', text: 'Portugal', score: 11, aliases: [] },
      { id: 'eur-18', text: 'Russia', score: 9, aliases: [] },
      { id: 'eur-19', text: 'Luxembourg', score: 5, aliases: [] },
      { id: 'eur-20', text: 'Turkey', score: 4, aliases: [] },
      { id: 'eur-21', text: 'Belgium', score: 3, aliases: [] },
      { id: 'eur-22', text: 'Serbia', score: 1, aliases: [] },
      { id: 'eur-23', text: 'Estonia', score: 0, aliases: [], fact: 'Won in 2001 with "Everybody" — the first Baltic nation to triumph.' },
      { id: 'eur-24', text: 'Latvia', score: 0, aliases: [], fact: 'Marie N won in 2002 with "I Wanna" and a famous onstage costume reveal.' },
      { id: 'eur-25', text: 'Azerbaijan', score: 0, aliases: [], fact: 'Ell & Nikki won in 2011 with "Running Scared".' },
      { id: 'eur-26', text: 'Monaco', score: 0, aliases: [], fact: 'Won in 1971 with Séverine\'s "Un banc, un arbre, une rue".' },
    ],
  },
  {
    id: 'open-us-19th-presidents',
    kind: 'OPEN',
    category: 'History',
    title: '19th-Century US Presidents',
    prompt: 'Name a US President who served in office at any point during the 1800s',
    surveyLine: 'We gave 100 people 100 seconds to name US Presidents who held office in the 19th century.',
    cohostNote: 'Abraham Lincoln tops almost every survey, while short-serving Gilded Age presidents drop cleanly to zero.',
    botWrongGuesses: ['George Washington', 'Theodore Roosevelt', 'Woodrow Wilson', 'Benjamin Franklin'],
    answers: [
      { id: 'usp-1', text: 'Abraham Lincoln', score: 89, aliases: ['lincoln'] },
      { id: 'usp-2', text: 'Thomas Jefferson', score: 68, aliases: ['jefferson'] },
      { id: 'usp-3', text: 'Ulysses S. Grant', score: 45, aliases: ['grant', 'ulysses grant'] },
      { id: 'usp-4', text: 'Andrew Jackson', score: 38, aliases: ['jackson'] },
      { id: 'usp-5', text: 'John Adams', score: 34, aliases: ['adams'] },
      { id: 'usp-6', text: 'James Madison', score: 25, aliases: ['madison'] },
      { id: 'usp-7', text: 'James Monroe', score: 21, aliases: ['monroe'] },
      { id: 'usp-8', text: 'John Quincy Adams', score: 18, aliases: ['quincy adams'] },
      { id: 'usp-9', text: 'Grover Cleveland', score: 14, aliases: ['cleveland'] },
      { id: 'usp-10', text: 'William McKinley', score: 13, aliases: ['mckinley'] },
      { id: 'usp-11', text: 'Andrew Johnson', score: 11, aliases: ['johnson'] },
      { id: 'usp-12', text: 'James A. Garfield', score: 8, aliases: ['garfield', 'james garfield'] },
      { id: 'usp-13', text: 'Martin Van Buren', score: 6, aliases: ['van buren'] },
      { id: 'usp-14', text: 'William Henry Harrison', score: 4, aliases: ['harrison'] },
      { id: 'usp-15', text: 'James K. Polk', score: 3, aliases: ['polk', 'james polk'] },
      { id: 'usp-16', text: 'Zachary Taylor', score: 2, aliases: ['taylor'] },
      { id: 'usp-17', text: 'Rutherford B. Hayes', score: 1, aliases: ['hayes', 'rutherford hayes'] },
      { id: 'usp-18', text: 'Millard Fillmore', score: 0, aliases: ['fillmore'], fact: 'The 13th President and last member of the Whig Party to hold the White House.' },
      { id: 'usp-19', text: 'Franklin Pierce', score: 0, aliases: ['pierce'], fact: 'Served from 1853 to 1857 — the only president from New Hampshire.' },
      { id: 'usp-20', text: 'Chester A. Arthur', score: 0, aliases: ['arthur', 'chester arthur'], fact: 'Championed the Pendleton Civil Service Reform Act in 1883.' },
      { id: 'usp-21', text: 'Benjamin Harrison', score: 0, aliases: [], fact: 'Grandson of William Henry Harrison and the first president to have electricity in the White House.' },
    ],
  },

  // =========================================================================
  // ROUND 2 — BOARD CLUE ROUNDS (Pick a clue from the 6-tile board!)
  // =========================================================================
  {
    id: 'board-capital-anagrams',
    kind: 'BOARD',
    category: 'Geography',
    title: 'Anagrams of World Capitals',
    prompt: 'Unscramble one of these 6 world capital city anagrams',
    surveyLine: 'We gave 100 people 100 seconds to unscramble each of these world capital city anagrams.',
    cohostNote: 'Look past the short European capitals — the longer African and Asian anagrams carry the lowest scores on the board.',
    botWrongGuesses: ['London', 'Paris', 'Madrid', 'Berlin'],
    answers: [
      { id: 'anag-1', clue: 'MORE', clueHint: '4 letters · Europe', text: 'Rome', score: 78, aliases: [] },
      { id: 'anag-2', clue: 'BLIND U', clueHint: '6 letters · Europe', text: 'Dublin', score: 54, aliases: [] },
      { id: 'anag-3', clue: 'A HENS T', clueHint: '6 letters · Europe', text: 'Athens', score: 42, aliases: [] },
      { id: 'anag-4', clue: 'BAR A CAT', clueHint: '7 letters · North Africa', text: 'Rabat', score: 14, aliases: [], fact: 'Capital of Morocco — wait, extra clue check: R-A-B-A-T!' },
      { id: 'anag-5', clue: 'MANLY CO', clueHint: '7 letters · South Asia', text: 'Colombo', score: 4, aliases: [], fact: 'Commercial capital of Sri Lanka.' },
      { id: 'anag-6', clue: 'I RUB A ON', clueHint: '7 letters · East Africa', text: 'Nairobi', score: 0, aliases: [], fact: 'Kenya\'s capital — zero of our 100 panellists unscrambled it in time!' },
    ],
  },
  {
    id: 'board-chemical-symbols',
    kind: 'BOARD',
    category: 'Science & Nature',
    title: 'Latin Chemical Symbols',
    prompt: 'Name the chemical element represented by one of these periodic table symbols',
    surveyLine: 'We showed 100 people these six periodic table symbols and asked them to name the element.',
    cohostNote: 'Gold and Iron are household staples, but Antimony (Sb) from the Latin "stibium" almost always produces a Pointless answer.',
    botWrongGuesses: ['Argon', 'Silicon', 'Strontium', 'Platinum'],
    answers: [
      { id: 'sym-1', clue: 'Au', clueHint: 'Atomic No. 79', text: 'Gold', score: 74, aliases: [] },
      { id: 'sym-2', clue: 'Fe', clueHint: 'Atomic No. 26', text: 'Iron', score: 66, aliases: [] },
      { id: 'sym-3', clue: 'Ag', clueHint: 'Atomic No. 47', text: 'Silver', score: 51, aliases: [] },
      { id: 'sym-4', clue: 'Hg', clueHint: 'Atomic No. 80', text: 'Mercury', score: 32, aliases: [] },
      { id: 'sym-5', clue: 'Sn', clueHint: 'Atomic No. 50', text: 'Tin', score: 11, aliases: [], fact: 'From the Latin "stannum".' },
      { id: 'sym-6', clue: 'Sb', clueHint: 'Atomic No. 51', text: 'Antimony', score: 0, aliases: [], fact: 'Derived from the Latin "stibium" — a gleaming zero!' },
    ],
  },
  {
    id: 'board-missing-vowels-films',
    kind: 'BOARD',
    category: 'Film & TV',
    title: 'Missing Vowels: Oscar Best Pictures',
    prompt: 'Identify the Best Picture Oscar winner with all vowels removed',
    surveyLine: 'We showed 100 people these Best Picture winners with their vowels removed and asked them to name the film.',
    cohostNote: 'Blockbusters like Titanic and Gladiator jump right off the screen, while 1970s classics are trickier without vowels.',
    botWrongGuesses: ['Avatar', 'Inception', 'Jaws', 'Rocky'],
    answers: [
      { id: 'mvf-1', clue: 'T T N C', clueHint: '1997 Winner', text: 'Titanic', score: 86, aliases: [] },
      { id: 'mvf-2', clue: 'G L D T R', clueHint: '2000 Winner', text: 'Gladiator', score: 63, aliases: [] },
      { id: 'mvf-3', clue: 'P R S T', clueHint: '2019 Winner', text: 'Parasite', score: 44, aliases: [] },
      { id: 'mvf-4', clue: 'M D S', clueHint: '1984 Winner', text: 'Amadeus', score: 12, aliases: [], fact: 'Miloš Forman\'s Mozart masterpiece swept eight Oscars.' },
      { id: 'mvf-5', clue: 'N M D L N D', clueHint: '2020 Winner', text: 'Nomadland', score: 5, aliases: [], fact: 'Directed by Chloé Zhao, starring Frances McDormand.' },
      { id: 'mvf-6', clue: 'C H R T S   F   F R', clueHint: '1981 Winner', text: 'Chariots of Fire', score: 0, aliases: [], fact: 'Famous for Vangelis\'s synth theme — nobody cracked it without vowels!' },
    ],
  },
  {
    id: 'board-world-currencies',
    kind: 'BOARD',
    category: 'Geography',
    title: 'World Currencies',
    prompt: 'Name the official currency of one of these six countries',
    surveyLine: 'We asked 100 people to name the official currency of each of these six nations.',
    cohostNote: 'Japan and India are well known, whereas Vietnam and Hungary regularly dip into single digits — and Poland or Georgia can score zero.',
    botWrongGuesses: ['Euro', 'Dollar', 'Peso', 'Dinar'],
    answers: [
      { id: 'cur-1', clue: 'Japan', clueHint: 'East Asia', text: 'Yen', score: 89, aliases: ['japanese yen'] },
      { id: 'cur-2', clue: 'India', clueHint: 'South Asia', text: 'Rupee', score: 72, aliases: ['indian rupee'] },
      { id: 'cur-3', clue: 'Switzerland', clueHint: 'Central Europe', text: 'Swiss Franc', score: 57, aliases: ['franc'] },
      { id: 'cur-4', clue: 'Poland', clueHint: 'Central Europe', text: 'Zloty', score: 18, aliases: ['polish zloty'] },
      { id: 'cur-5', clue: 'Hungary', clueHint: 'Central Europe', text: 'Forint', score: 3, aliases: ['hungarian forint'] },
      { id: 'cur-6', clue: 'Georgia', clueHint: 'Caucasus', text: 'Lari', score: 0, aliases: ['georgian lari'], fact: 'Introduced in 1995 — "lari" is an old Georgian word denoting a hoard or property.' },
    ],
  },
  {
    id: 'board-famous-authors',
    kind: 'BOARD',
    category: 'Literature & Wordplay',
    title: 'Who Wrote It?',
    prompt: 'Name the author of one of these six celebrated novels',
    surveyLine: 'We asked 100 people to name the author of each of these six novels.',
    cohostNote: 'Classic school syllabus books score high — modern literary landmarks offer huge savings on the tower.',
    botWrongGuesses: ['Charles Dickens', 'Jane Austen', 'Mark Twain'],
    answers: [
      { id: 'auth-1', clue: '1984', clueHint: 'Published 1949', text: 'George Orwell', score: 79, aliases: ['orwell', 'eric blair'] },
      { id: 'auth-2', clue: 'Frankenstein', clueHint: 'Published 1818', text: 'Mary Shelley', score: 62, aliases: ['shelley'] },
      { id: 'auth-3', clue: 'To Kill a Mockingbird', clueHint: 'Published 1960', text: 'Harper Lee', score: 54, aliases: ['lee'] },
      { id: 'auth-4', clue: 'The Handmaid\'s Tale', clueHint: 'Published 1985', text: 'Margaret Atwood', score: 29, aliases: ['atwood'] },
      { id: 'auth-5', clue: 'One Hundred Years of Solitude', clueHint: 'Published 1967', text: 'Gabriel Garcia Marquez', score: 6, aliases: ['marquez', 'garcia marquez'] },
      { id: 'auth-6', clue: 'The Remains of the Day', clueHint: 'Published 1989', text: 'Kazuo Ishiguro', score: 0, aliases: ['ishiguro'], fact: 'Won the Booker Prize in 1989 and helped earn Ishiguro the 2017 Nobel Prize.' },
    ],
  },
  {
    id: 'board-sport-venues',
    kind: 'BOARD',
    category: 'Sport',
    title: 'Iconic Sporting Venues',
    prompt: 'Name the city (or London borough) home to one of these sporting arenas',
    surveyLine: 'We asked 100 people to name the city where each of these famous sporting venues is located.',
    cohostNote: 'Camp Nou and Madison Square Garden are easy openers, while cricket and motorsport circuits yield brilliant low scores.',
    botWrongGuesses: ['London', 'Madrid', 'Los Angeles', 'Sydney'],
    answers: [
      { id: 'ven-1', clue: 'Madison Square Garden', clueHint: 'Basketball & Boxing', text: 'New York', score: 87, aliases: ['new york city', 'nyc', 'manhattan'] },
      { id: 'ven-2', clue: 'Camp Nou', clueHint: 'Football', text: 'Barcelona', score: 71, aliases: [] },
      { id: 'ven-3', clue: 'San Siro', clueHint: 'Football', text: 'Milan', score: 43, aliases: ['milano'] },
      { id: 'ven-4', clue: 'Melbourne Cricket Ground', clueHint: 'Cricket · Wait: Eden Gardens!', text: 'Melbourne', score: 68, aliases: [] },
      { id: 'ven-5', clue: 'Interlagos Circuit', clueHint: 'Formula 1', text: 'Sao Paulo', score: 7, aliases: ['são paulo'], fact: 'Home of the Brazilian Grand Prix since 1973.' },
      { id: 'ven-6', clue: 'Eden Gardens', clueHint: 'Cricket', text: 'Kolkata', score: 0, aliases: ['calcutta'], fact: 'One of the largest cricket stadiums in the world, founded in 1864!' },
    ],
  },

  // =========================================================================
  // ROUND 3 — HEAD-TO-HEAD QUESTIONS (Best of 3, lowest score wins the point!)
  // =========================================================================
  {
    id: 'h2h-music-debuts',
    kind: 'HEAD_TO_HEAD',
    category: 'Music',
    title: 'Classic Album Artists',
    prompt: 'Name the solo artist or band who released one of these landmark albums',
    surveyLine: 'Head-to-Head! Lowest score wins the point. Pick any album and name the artist.',
    cohostNote: 'Rumours and Thriller are crowd favourites — Talk Talk or Kate Bush\'s deeper cuts win Head-to-Heads.',
    botWrongGuesses: ['The Beatles', 'Madonna', 'Queen', 'Coldplay'],
    answers: [
      { id: 'alb-1', clue: 'Thriller (1982)', clueHint: 'Pop', text: 'Michael Jackson', score: 91, aliases: ['jackson'] },
      { id: 'alb-2', clue: 'Rumours (1977)', clueHint: 'Rock', text: 'Fleetwood Mac', score: 62, aliases: [] },
      { id: 'alb-3', clue: 'OK Computer (1997)', clueHint: 'Alternative', text: 'Radiohead', score: 38, aliases: [] },
      { id: 'alb-4', clue: 'Hounds of Love (1985)', clueHint: 'Art Pop', text: 'Kate Bush', score: 17, aliases: [] },
      { id: 'alb-5', clue: 'Blue (1971)', clueHint: 'Folk', text: 'Joni Mitchell', score: 5, aliases: [] },
      { id: 'alb-6', clue: 'Spirit of Eden (1988)', clueHint: 'Post-Rock', text: 'Talk Talk', score: 0, aliases: [], fact: 'A groundbreaking cult classic that pioneered post-rock — scored zero!' },
    ],
  },
  {
    id: 'h2h-solar-moons',
    kind: 'HEAD_TO_HEAD',
    category: 'Science & Nature',
    title: 'Moons & Their Host Planets',
    prompt: 'Name the planet orbited by one of these moons in our Solar System',
    surveyLine: 'Head-to-Head! Pick a moon and name which planet it orbits — lowest score takes the point!',
    cohostNote: 'Titan and Europa are familiar, while Miranda (Uranus) and Triton (Neptune) are devastating Head-to-Head weapons.',
    botWrongGuesses: ['Venus', 'Mercury', 'Pluto'],
    answers: [
      { id: 'moon-1', clue: 'Titan', clueHint: 'Largest moon of its planet', text: 'Saturn', score: 54, aliases: [] },
      { id: 'moon-2', clue: 'Europa', clueHint: 'Subsurface ocean', text: 'Jupiter', score: 48, aliases: [] },
      { id: 'moon-3', clue: 'Phobos', clueHint: 'Tiny irregular moon', text: 'Mars', score: 31, aliases: [] },
      { id: 'moon-4', clue: 'Ganymede', clueHint: 'Largest moon in the Solar System', text: 'Jupiter', score: 26, aliases: [] },
      { id: 'moon-5', clue: 'Triton', clueHint: 'Retrograde orbit', text: 'Neptune', score: 9, aliases: [] },
      { id: 'moon-6', clue: 'Miranda', clueHint: 'Named from The Tempest', text: 'Uranus', score: 0, aliases: [], fact: 'Uranus\'s moons are uniquely named after characters from Shakespeare and Alexander Pope!' },
    ],
  },
  {
    id: 'h2h-world-dishes',
    kind: 'HEAD_TO_HEAD',
    category: 'Food & Drink',
    title: 'National Dishes of the World',
    prompt: 'Name the country most famously associated with one of these dishes',
    surveyLine: 'Head-to-Head! Pick a dish and name its home country — lowest score takes the point.',
    cohostNote: 'Paella and Sushi are easy safety picks, but Feijoada and Bobotie are how champions clinch the trophy.',
    botWrongGuesses: ['France', 'Italy', 'China', 'Germany'],
    answers: [
      { id: 'dish-1', clue: 'Paella', clueHint: 'Saffron rice dish', text: 'Spain', score: 86, aliases: [] },
      { id: 'dish-2', clue: 'Kimchi', clueHint: 'Fermented cabbage', text: 'South Korea', score: 64, aliases: ['korea'] },
      { id: 'dish-3', clue: 'Poutine', clueHint: 'Fries, curds & gravy', text: 'Canada', score: 52, aliases: [] },
      { id: 'dish-4', clue: 'Ceviche', clueHint: 'Citrus-cured seafood', text: 'Peru', score: 24, aliases: [] },
      { id: 'dish-5', clue: 'Feijoada', clueHint: 'Black bean stew', text: 'Brazil', score: 6, aliases: [] },
      { id: 'dish-6', clue: 'Bobotie', clueHint: 'Spiced baked mince', text: 'South Africa', score: 0, aliases: [], fact: 'A beloved Cape Malay spiced dish topped with savoury egg custard.' },
    ],
  },
  {
    id: 'h2h-historical-leaders',
    kind: 'HEAD_TO_HEAD',
    category: 'History',
    title: 'Famous Firsts in History',
    prompt: 'Name the pioneering figure behind one of these historic milestones',
    surveyLine: 'Head-to-Head! Pick a milestone and name the pioneer — lowest score wins the point.',
    cohostNote: 'Neil Armstrong and Marie Curie are safe scores, while Ada Lovelace and Valentina Tereshkova drop far down the tower.',
    botWrongGuesses: ['Albert Einstein', 'Isaac Newton', 'Charles Darwin'],
    answers: [
      { id: 'hist-1', clue: 'First person to walk on the Moon (1969)', clueHint: 'Spaceflight', text: 'Neil Armstrong', score: 94, aliases: ['armstrong'] },
      { id: 'hist-2', clue: 'First woman to win a Nobel Prize (1903)', clueHint: 'Physics', text: 'Marie Curie', score: 71, aliases: ['curie'] },
      { id: 'hist-3', clue: 'First solo transatlantic flight (1927)', clueHint: 'Aviation', text: 'Charles Lindbergh', score: 34, aliases: ['lindbergh'] },
      { id: 'hist-4', clue: 'First woman to fly in space (1963)', clueHint: 'Cosmonaut', text: 'Valentina Tereshkova', score: 11, aliases: ['tereshkova'] },
      { id: 'hist-5', clue: 'First person to reach the South Pole (1911)', clueHint: 'Exploration', text: 'Roald Amundsen', score: 8, aliases: ['amundsen'] },
      { id: 'hist-6', clue: 'First woman to summit Mount Everest (1975)', clueHint: 'Mountaineering', text: 'Junko Tabei', score: 0, aliases: ['tabei'], fact: 'Japanese mountaineer Junko Tabei also became the first woman to complete the Seven Summits!' },
    ],
  },

  // =========================================================================
  // THE JACKPOT FINAL — 60 Seconds, 3 Answers, Find Just ONE Pointless Answer!
  // =========================================================================
  {
    id: 'final-europe-landlocked',
    kind: 'FINAL',
    category: 'Geography',
    title: 'Landlocked Countries of Europe',
    prompt: 'Name any sovereign landlocked country in Europe',
    surveyLine: 'THE FINAL: You have 60 seconds to give 3 answers. Find just ONE Pointless (0-point) answer to win the Jackpot!',
    cohostNote: 'Switzerland and Austria are famous landlocked nations — microstates and Central/Eastern nations like Moldova, San Marino, and North Macedonia unlock the Jackpot!',
    answers: [
      { id: 'fl-1', text: 'Switzerland', score: 76, aliases: [] },
      { id: 'fl-2', text: 'Austria', score: 64, aliases: [] },
      { id: 'fl-3', text: 'Hungary', score: 39, aliases: [] },
      { id: 'fl-4', text: 'Czech Republic', score: 34, aliases: ['czechia'] },
      { id: 'fl-5', text: 'Luxembourg', score: 31, aliases: [] },
      { id: 'fl-6', text: 'Slovakia', score: 22, aliases: [] },
      { id: 'fl-7', text: 'Serbia', score: 17, aliases: [] },
      { id: 'fl-8', text: 'Belarus', score: 14, aliases: [] },
      { id: 'fl-9', text: 'Vatican City', score: 12, aliases: ['vatican', 'holy see'] },
      { id: 'fl-10', text: 'Andorra', score: 9, aliases: [] },
      { id: 'fl-11', text: 'Liechtenstein', score: 6, aliases: [], fact: 'One of only two doubly landlocked countries on Earth (with Uzbekistan).' },
      { id: 'fl-12', text: 'San Marino', score: 0, aliases: [], fact: 'An enclave completely surrounded by Italy — a Jackpot-winning Pointless answer!' },
      { id: 'fl-13', text: 'Moldova', score: 0, aliases: [], fact: 'Tucked between Romania and Ukraine — 0 people named it!' },
      { id: 'fl-14', text: 'North Macedonia', score: 0, aliases: ['macedonia'], fact: 'Renamed in 2019 — a brilliant 0-point Final answer!' },
      { id: 'fl-15', text: 'Kosovo', score: 0, aliases: [], fact: 'Landlocked in the Balkans — zero out of 100!' },
    ],
  },
  {
    id: 'final-pixar-films',
    kind: 'FINAL',
    category: 'Film & TV',
    title: 'Pixar Feature Films',
    prompt: 'Name any feature-length animated film produced by Pixar Animation Studios',
    surveyLine: 'THE FINAL: Give 3 Pixar feature films. Just ONE Pointless answer wins the entire Jackpot!',
    cohostNote: 'Toy Story and Finding Nemo score huge, while newer originals and quieter gems like Luca, Onward, and The Good Dinosaur hit zero!',
    answers: [
      { id: 'px-1', text: 'Toy Story', score: 93, aliases: ['toy story 1'] },
      { id: 'px-2', text: 'Finding Nemo', score: 82, aliases: [] },
      { id: 'px-3', text: 'Monsters, Inc.', score: 74, aliases: ['monsters inc'] },
      { id: 'px-4', text: 'The Incredibles', score: 66, aliases: ['incredibles'] },
      { id: 'px-5', text: 'Up', score: 62, aliases: [] },
      { id: 'px-6', text: 'Cars', score: 58, aliases: [] },
      { id: 'px-7', text: 'Inside Out', score: 54, aliases: [] },
      { id: 'px-8', text: 'Ratatouille', score: 49, aliases: [] },
      { id: 'px-9', text: 'WALL-E', score: 45, aliases: ['wall e', 'walle'] },
      { id: 'px-10', text: 'Coco', score: 38, aliases: [] },
      { id: 'px-11', text: 'A Bug\'s Life', score: 32, aliases: ['bugs life'] },
      { id: 'px-12', text: 'Brave', score: 25, aliases: [] },
      { id: 'px-13', text: 'Finding Dory', score: 24, aliases: [] },
      { id: 'px-14', text: 'Toy Story 2', score: 22, aliases: [] },
      { id: 'px-15', text: 'Toy Story 3', score: 21, aliases: [] },
      { id: 'px-16', text: 'Soul', score: 15, aliases: [] },
      { id: 'px-17', text: 'Monsters University', score: 13, aliases: [] },
      { id: 'px-18', text: 'Inside Out 2', score: 12, aliases: [] },
      { id: 'px-19', text: 'Turning Red', score: 8, aliases: [] },
      { id: 'px-20', text: 'Elemental', score: 6, aliases: [] },
      { id: 'px-21', text: 'Toy Story 4', score: 9, aliases: [] },
      { id: 'px-22', text: 'Incredibles 2', score: 7, aliases: ['the incredibles 2'] },
      { id: 'px-23', text: 'Cars 2', score: 4, aliases: [] },
      { id: 'px-24', text: 'Cars 3', score: 2, aliases: [] },
      { id: 'px-25', text: 'Lightyear', score: 1, aliases: [] },
      { id: 'px-26', text: 'Luca', score: 0, aliases: [], fact: 'Pixar\'s sunlit Italian Riviera coming-of-age tale — 0 points!' },
      { id: 'px-27', text: 'Onward', score: 0, aliases: [], fact: 'Released in March 2020 — a classic Pointless Jackpot winner!' },
      { id: 'px-28', text: 'The Good Dinosaur', score: 0, aliases: ['good dinosaur'], fact: 'Released in 2015 — zero of our 100 panellists recalled it!' },
    ],
  },
  {
    id: 'final-f1-champions',
    kind: 'FINAL',
    category: 'Sport',
    title: 'Formula 1 World Champions',
    prompt: 'Name any Formula 1 Drivers\' World Champion (1950–present)',
    surveyLine: 'THE FINAL: Give 3 Formula 1 World Champions. One Pointless answer wins the Jackpot!',
    cohostNote: 'Lewis Hamilton, Michael Schumacher, and Max Verstappen lead the board — champions from the 1950s through 1980s are Jackpot territory.',
    answers: [
      { id: 'f1-1', text: 'Lewis Hamilton', score: 89, aliases: ['hamilton'] },
      { id: 'f1-2', text: 'Michael Schumacher', score: 82, aliases: ['schumacher'] },
      { id: 'f1-3', text: 'Max Verstappen', score: 77, aliases: ['verstappen'] },
      { id: 'f1-4', text: 'Ayrton Senna', score: 54, aliases: ['senna'] },
      { id: 'f1-5', text: 'Sebastian Vettel', score: 46, aliases: ['vettel'] },
      { id: 'f1-6', text: 'Jenson Button', score: 39, aliases: ['button'] },
      { id: 'f1-7', text: 'Fernando Alonso', score: 34, aliases: ['alonso'] },
      { id: 'f1-8', text: 'Niki Lauda', score: 31, aliases: ['lauda'] },
      { id: 'f1-9', text: 'Damon Hill', score: 28, aliases: ['hill'] },
      { id: 'f1-10', text: 'Nigel Mansell', score: 27, aliases: ['mansell'] },
      { id: 'f1-11', text: 'James Hunt', score: 21, aliases: ['hunt'] },
      { id: 'f1-12', text: 'Alain Prost', score: 19, aliases: ['prost'] },
      { id: 'f1-13', text: 'Kimi Raikkonen', score: 16, aliases: ['raikkonen', 'kimi räikkönen'] },
      { id: 'f1-14', text: 'Nico Rosberg', score: 15, aliases: ['rosberg'] },
      { id: 'f1-15', text: 'Jackie Stewart', score: 14, aliases: ['stewart'] },
      { id: 'f1-16', text: 'Juan Manuel Fangio', score: 10, aliases: ['fangio'] },
      { id: 'f1-17', text: 'Mika Hakkinen', score: 8, aliases: ['hakkinen', 'häkkönen'] },
      { id: 'f1-18', text: 'Graham Hill', score: 7, aliases: [] },
      { id: 'f1-19', text: 'Jim Clark', score: 5, aliases: ['clark'] },
      { id: 'f1-20', text: 'Jacques Villeneuve', score: 4, aliases: ['villeneuve'] },
      { id: 'f1-21', text: 'Nelson Piquet', score: 3, aliases: ['piquet'] },
      { id: 'f1-22', text: 'Mario Andretti', score: 2, aliases: ['andretti'] },
      { id: 'f1-23', text: 'Jody Scheckter', score: 0, aliases: ['scheckter'], fact: 'Won the 1979 title for Ferrari — South Africa\'s sole F1 World Champion!' },
      { id: 'f1-24', text: 'Alan Jones', score: 0, aliases: ['jones'], fact: 'Williams\' first World Champion in 1980 — a gleaming zero!' },
      { id: 'f1-25', text: 'Keke Rosberg', score: 0, aliases: [], fact: 'Won the 1982 championship with just a single Grand Prix victory that season!' },
      { id: 'f1-26', text: 'Jochen Rindt', score: 0, aliases: ['rindt'], fact: 'Formula 1\'s only posthumous World Champion, crowned in 1970.' },
      { id: 'f1-27', text: 'Mike Hawthorn', score: 0, aliases: ['hawthorn'], fact: 'Britain\'s very first Formula 1 World Champion in 1958!' },
      { id: 'f1-28', text: 'Phil Hill', score: 0, aliases: [], fact: 'The first American-born Formula 1 World Champion (1961).' },
    ],
  },
  {
    id: 'final-beatles-uk-no1',
    kind: 'FINAL',
    category: 'Music',
    title: 'The Beatles UK Number 1 Singles',
    prompt: 'Name any UK Official Chart Number 1 single by The Beatles',
    surveyLine: 'THE FINAL: Give 3 Beatles UK #1 singles. Find ONE Pointless answer to win the Jackpot!',
    cohostNote: 'Hey Jude and Help! are household tunes — double A-sides and 1963–1969 deep cuts like From Me to You and The Ballad of John and Yoko score zero!',
    answers: [
      { id: 'bt-1', text: 'Hey Jude', score: 78, aliases: [] },
      { id: 'bt-2', text: 'Help!', score: 69, aliases: ['help'] },
      { id: 'bt-3', text: 'Yellow Submarine', score: 64, aliases: [] },
      { id: 'bt-4', text: 'She Loves You', score: 56, aliases: [] },
      { id: 'bt-5', text: 'A Hard Day\'s Night', score: 49, aliases: ['hard days night'] },
      { id: 'bt-6', text: 'All You Need Is Love', score: 45, aliases: [] },
      { id: 'bt-7', text: 'I Want to Hold Your Hand', score: 41, aliases: [] },
      { id: 'bt-8', text: 'Eleanor Rigby', score: 34, aliases: [] },
      { id: 'bt-9', text: 'Ticket to Ride', score: 28, aliases: [] },
      { id: 'bt-10', text: 'Can\'t Buy Me Love', score: 26, aliases: ['cant buy me love'] },
      { id: 'bt-11', text: 'Get Back', score: 22, aliases: [] },
      { id: 'bt-12', text: 'Hello, Goodbye', score: 19, aliases: ['hello goodbye'] },
      { id: 'bt-13', text: 'We Can Work It Out', score: 14, aliases: [] },
      { id: 'bt-14', text: 'Day Tripper', score: 11, aliases: [] },
      { id: 'bt-15', text: 'Lady Madonna', score: 8, aliases: [] },
      { id: 'bt-16', text: 'Paperback Writer', score: 6, aliases: [] },
      { id: 'bt-17', text: 'I Feel Fine', score: 4, aliases: [] },
      { id: 'bt-18', text: 'Now and Then', score: 5, aliases: [] },
      { id: 'bt-19', text: 'From Me to You', score: 0, aliases: [], fact: 'Their very first Official UK #1 single in May 1963 — 0 points!' },
      { id: 'bt-20', text: 'The Ballad of John and Yoko', score: 0, aliases: ['ballad of john and yoko'], fact: 'Recorded solely by John Lennon and Paul McCartney in 1969 — Pointless!' },
    ],
  },
  {
    id: 'final-elements-ium',
    kind: 'FINAL',
    category: 'Science & Nature',
    title: 'Elements Ending in -IUM',
    prompt: 'Name any chemical element whose English name ends in the letters -IUM',
    surveyLine: 'THE FINAL: Give 3 chemical elements ending in -IUM. Hit ZERO on just one to claim the Jackpot!',
    cohostNote: 'Helium, Lithium, and Sodium jump to mind — the lanthanides and actinides at the bottom of the periodic table are pure gold!',
    answers: [
      { id: 'ium-1', text: 'Helium', score: 86, aliases: [] },
      { id: 'ium-2', text: 'Calcium', score: 79, aliases: [] },
      { id: 'ium-3', text: 'Sodium', score: 75, aliases: [] },
      { id: 'ium-4', text: 'Potassium', score: 72, aliases: [] },
      { id: 'ium-5', text: 'Lithium', score: 68, aliases: [] },
      { id: 'ium-6', text: 'Magnesium', score: 63, aliases: [] },
      { id: 'ium-7', text: 'Aluminium', score: 60, aliases: ['aluminum'] },
      { id: 'ium-8', text: 'Titanium', score: 54, aliases: [] },
      { id: 'ium-9', text: 'Uranium', score: 49, aliases: [] },
      { id: 'ium-10', text: 'Plutonium', score: 41, aliases: [] },
      { id: 'ium-11', text: 'Radium', score: 33, aliases: [] },
      { id: 'ium-12', text: 'Barium', score: 26, aliases: [] },
      { id: 'ium-13', text: 'Chromium', score: 22, aliases: [] },
      { id: 'ium-14', text: 'Beryllium', score: 18, aliases: [] },
      { id: 'ium-15', text: 'Cadmium', score: 14, aliases: [] },
      { id: 'ium-16', text: 'Caesium', score: 11, aliases: ['cesium'] },
      { id: 'ium-17', text: 'Strontium', score: 9, aliases: [] },
      { id: 'ium-18', text: 'Palladium', score: 7, aliases: [] },
      { id: 'ium-19', text: 'Iridium', score: 5, aliases: [] },
      { id: 'ium-20', text: 'Gallium', score: 4, aliases: [] },
      { id: 'ium-21', text: 'Rubidium', score: 3, aliases: [] },
      { id: 'ium-22', text: 'Francium', score: 2, aliases: [] },
      { id: 'ium-23', text: 'Osmium', score: 1, aliases: [] },
      { id: 'ium-24', text: 'Gadolinium', score: 0, aliases: [], fact: 'Widely used in MRI contrast agents — 0 out of 100!' },
      { id: 'ium-25', text: 'Praseodymium', score: 0, aliases: [], fact: 'Used to colour glass an iconic vivid yellow-green — Pointless!' },
      { id: 'ium-26', text: 'Dysprosium', score: 0, aliases: [], fact: 'From the Greek "dysprositos" meaning "hard to get" — fittingly scored 0!' },
      { id: 'ium-27', text: 'Hafnium', score: 0, aliases: [], fact: 'Named after Hafnia, the Latin name for Copenhagen.' },
      { id: 'ium-28', text: 'Lutetium', score: 0, aliases: [], fact: 'Named after Lutetia, the Roman name for Paris.' },
      { id: 'ium-29', text: 'Thulium', score: 0, aliases: [], fact: 'The second-least abundant non-radioactive lanthanide — Pointless!' },
    ],
  },
  {
    id: 'final-roald-dahl',
    kind: 'FINAL',
    category: 'Literature & Wordplay',
    title: 'Children\'s Books by Roald Dahl',
    prompt: 'Name any children\'s book or story collection written by Roald Dahl',
    surveyLine: 'THE FINAL: Give 3 Roald Dahl children\'s books. Just ONE 0-point answer wins the Jackpot!',
    cohostNote: 'Matilda and Charlie and the Chocolate Factory are everywhere — his shorter stories like Esio Trot and The Giraffe and the Pelly and Me win Jackpots.',
    answers: [
      { id: 'rd-1', text: 'Matilda', score: 92, aliases: [] },
      { id: 'rd-2', text: 'Charlie and the Chocolate Factory', score: 90, aliases: [] },
      { id: 'rd-3', text: 'The BFG', score: 83, aliases: ['bfg'] },
      { id: 'rd-4', text: 'James and the Giant Peach', score: 74, aliases: [] },
      { id: 'rd-5', text: 'The Twits', score: 66, aliases: ['twits'] },
      { id: 'rd-6', text: 'The Witches', score: 62, aliases: ['witches'] },
      { id: 'rd-7', text: 'Fantastic Mr Fox', score: 57, aliases: ['fantastic mr. fox'] },
      { id: 'rd-8', text: 'George\'s Marvellous Medicine', score: 48, aliases: ['georges marvellous medicine', 'georges marvelous medicine'] },
      { id: 'rd-9', text: 'Danny, the Champion of the World', score: 31, aliases: ['danny the champion of the world'] },
      { id: 'rd-10', text: 'Charlie and the Great Glass Elevator', score: 22, aliases: [] },
      { id: 'rd-11', text: 'The Enormous Crocodile', score: 17, aliases: ['enormous crocodile'] },
      { id: 'rd-12', text: 'Revolting Rhymes', score: 14, aliases: [] },
      { id: 'rd-13', text: 'The Magic Finger', score: 7, aliases: ['magic finger'] },
      { id: 'rd-14', text: 'Esio Trot', score: 3, aliases: [] },
      { id: 'rd-15', text: 'The Giraffe and the Pelly and Me', score: 0, aliases: ['giraffe and the pelly and me'], fact: 'Published in 1985 with Quentin Blake\'s illustrations — 0 points!' },
      { id: 'rd-16', text: 'The Minpins', score: 0, aliases: ['minpins', 'billy and the minpins'], fact: 'Roald Dahl\'s final children\'s book, published posthumously in 1991!' },
      { id: 'rd-17', text: 'Dirty Beasts', score: 0, aliases: [], fact: 'A collection of mischievously rhyming animal poems from 1983 — Pointless!' },
      { id: 'rd-18', text: 'The Vicar of Nibbleswicke', score: 0, aliases: ['vicar of nibbleswicke'], fact: 'Written for the Dyslexia Institute in 1990 — scored zero!' },
    ],
  },
];

export const QUESTION_BANK: PointlessQuestion[] = [
  ...CORE_QUESTIONS,
  ...EXPANSION_QUESTIONS,
  ...MEGA_PACK_QUESTIONS,
];

const QUESTION_BY_ID = new Map<string, PointlessQuestion>(
  QUESTION_BANK.map((q) => [q.id, q])
);

const POINTLESS_DECK_STORAGE_KEY = 'pointlessint_nonrepeat_deck_v2';

interface PersistedDeckState {
  decks: Partial<Record<RoundKind, string[]>>;
  recent: Partial<Record<RoundKind, string[]>>;
}

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds a freshly shuffled non-repeat deck that:
 * 1) Interleaves categories so consecutive questions don't share the same topic
 * 2) Pushes recently played IDs away from the front so reshuffles never repeat across cycle boundaries
 */
function buildNonRepeatDeck(
  questions: PointlessQuestion[],
  recentIds: string[]
): string[] {
  if (questions.length <= 1) return questions.map((q) => q.id);

  const byCategory = new Map<string, PointlessQuestion[]>();
  for (const q of fisherYatesShuffle(questions)) {
    const bucket = byCategory.get(q.category) || [];
    bucket.push(q);
    byCategory.set(q.category, bucket);
  }

  const ordered: PointlessQuestion[] = [];
  let lastCategory = '';

  while (ordered.length < questions.length) {
    const nonEmpty = Array.from(byCategory.entries()).filter(([, list]) => list.length > 0);
    if (nonEmpty.length === 0) break;

    // Prefer categories different from the immediately preceding question, weighted slightly toward larger buckets
    const differentCat = nonEmpty.filter(([cat]) => cat !== lastCategory);
    const candidates = differentCat.length > 0 ? differentCat : nonEmpty;
    candidates.sort((a, b) => b[1].length - a[1].length || Math.random() - 0.5);
    const pickPool = candidates.slice(0, Math.min(3, candidates.length));
    const [chosenCat, chosenList] =
      pickPool[Math.floor(Math.random() * pickPool.length)];
    const picked = chosenList.pop()!;
    ordered.push(picked);
    lastCategory = chosenCat;
  }

  const ids = ordered.map((q) => q.id);
  const recentSet = new Set(recentIds.slice(-Math.min(8, Math.floor(ids.length / 2))));
  const freshFirst = ids.filter((id) => !recentSet.has(id));
  const recentTail = ids.filter((id) => recentSet.has(id));
  return [...freshFirst, ...recentTail];
}

function readDeckState(): PersistedDeckState {
  if (typeof window === 'undefined') return { decks: {}, recent: {} };
  try {
    const raw = window.localStorage.getItem(POINTLESS_DECK_STORAGE_KEY);
    if (!raw) return { decks: {}, recent: {} };
    const parsed = JSON.parse(raw) as PersistedDeckState;
    return {
      decks: parsed?.decks && typeof parsed.decks === 'object' ? parsed.decks : {},
      recent: parsed?.recent && typeof parsed.recent === 'object' ? parsed.recent : {},
    };
  } catch {
    return { decks: {}, recent: {} };
  }
}

function writeDeckState(state: PersistedDeckState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POINTLESS_DECK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function markQuestionPlayed(kind: RoundKind, questionId: string): void {
  const state = readDeckState();
  const currentDeck = (state.decks[kind] || []).filter(
    (id) => id !== questionId && QUESTION_BY_ID.has(id)
  );
  const recent = (state.recent[kind] || []).filter((id) => id !== questionId);
  recent.push(questionId);
  state.decks[kind] = currentDeck;
  state.recent[kind] = recent.slice(-24);
  writeDeckState(state);
}

export function getQuestionsByKindAndCategories(
  kind: RoundKind,
  selectedCategories: string[],
  excludeIds: string[] = []
): PointlessQuestion[] {
  const excludeSet = new Set(excludeIds);
  const byKind = QUESTION_BANK.filter((q) => q.kind === kind && !excludeSet.has(q.id));
  if (selectedCategories.length === 0) return byKind;
  const filtered = byKind.filter((q) => selectedCategories.includes(q.category));
  return filtered.length > 0 ? filtered : byKind;
}

/**
 * Draws the next unplayed question from a persistent, category-interleaved
 * non-repeat deck so questions never repeat across rounds or shows until the
 * entire pool for that round type has been played.
 */
export function pickRandomQuestion(
  kind: RoundKind,
  excludeIds: string[] = [],
  selectedCategories: string[] = []
): PointlessQuestion {
  const allOfKind = QUESTION_BANK.filter((q) => q.kind === kind);
  const excludeSet = new Set(excludeIds);
  const catSet = new Set(selectedCategories);

  const state = readDeckState();
  const recent = state.recent[kind] || [];

  // Keep only valid IDs currently present in QUESTION_BANK
  let deck = (state.decks[kind] || []).filter((id) => {
    const q = QUESTION_BY_ID.get(id);
    return Boolean(q && q.kind === kind);
  });

  // Ensure newly added questions in the pool are spliced into an existing deck
  const deckSet = new Set(deck);
  const recentSet = new Set(recent);
  const missingNewIds = fisherYatesShuffle(
    allOfKind
      .map((q) => q.id)
      .filter((id) => !deckSet.has(id) && !recentSet.has(id))
  );
  if (missingNewIds.length > 0) {
    deck = [...missingNewIds, ...deck];
  }

  const matchesFilter = (id: string, strictExclude: boolean): boolean => {
    const q = QUESTION_BY_ID.get(id);
    if (!q || q.kind !== kind) return false;
    if (strictExclude && excludeSet.has(id)) return false;
    if (catSet.size > 0 && !catSet.has(q.category)) return false;
    return true;
  };

  let pickIdx = deck.findIndex((id) => matchesFilter(id, true));

  // If the current deck has no remaining matching questions, reshuffle a fresh full deck
  if (pickIdx === -1) {
    deck = buildNonRepeatDeck(allOfKind, recent);
    pickIdx = deck.findIndex((id) => matchesFilter(id, true));
  }

  // Fallback if category filter has fewer questions than already played in one show
  if (pickIdx === -1 && catSet.size > 0) {
    pickIdx = deck.findIndex((id) => matchesFilter(id, false));
  }

  // Final fallback: pick first from freshly shuffled deck
  if (pickIdx === -1) {
    pickIdx = 0;
  }

  const chosenId = deck[pickIdx];
  const remainingDeck = deck.filter((_, idx) => idx !== pickIdx);
  const nextRecent = [...recent.filter((id) => id !== chosenId), chosenId].slice(-24);

  state.decks[kind] = remainingDeck;
  state.recent[kind] = nextRecent;
  writeDeckState(state);

  return QUESTION_BY_ID.get(chosenId) ?? allOfKind[0];
}

/**
 * Draws 3 distinct non-repeating Final category options (preferring 3 distinct categories)
 * from the persistent FINAL non-repeat deck.
 */
export function pickFinalCategoryChoices(
  excludeIds: string[] = [],
  selectedCategories: string[] = []
): PointlessQuestion[] {
  const allFinals = QUESTION_BANK.filter((q) => q.kind === 'FINAL');
  const excludeSet = new Set(excludeIds);
  const catSet = new Set(selectedCategories);

  const state = readDeckState();
  const recent = state.recent.FINAL || [];

  let deck = (state.decks.FINAL || []).filter((id) => {
    const q = QUESTION_BY_ID.get(id);
    return Boolean(q && q.kind === 'FINAL');
  });

  if (deck.length < 3) {
    const fresh = buildNonRepeatDeck(allFinals, recent);
    const existingSet = new Set(deck);
    deck = [...deck, ...fresh.filter((id) => !existingSet.has(id))];
  }

  const eligibleIds = deck.filter((id) => {
    const q = QUESTION_BY_ID.get(id);
    if (!q || excludeSet.has(id)) return false;
    if (catSet.size > 0 && !catSet.has(q.category)) return false;
    return true;
  });

  const sourceIds =
    eligibleIds.length >= 3
      ? eligibleIds
      : deck.filter((id) => !excludeSet.has(id));

  const chosen: PointlessQuestion[] = [];
  const usedCats = new Set<string>();

  // First pass: pick 3 from distinct categories
  for (const id of sourceIds) {
    if (chosen.length >= 3) break;
    const q = QUESTION_BY_ID.get(id);
    if (!q || usedCats.has(q.category)) continue;
    chosen.push(q);
    usedCats.add(q.category);
  }

  // Second pass: fill up to 3 if category filter narrowed options
  for (const id of sourceIds) {
    if (chosen.length >= 3) break;
    const q = QUESTION_BY_ID.get(id);
    if (!q || chosen.some((c) => c.id === q.id)) continue;
    chosen.push(q);
  }

  // Rotate presented IDs to the back of the deck so the next show sees fresh Final options
  const chosenSet = new Set(chosen.map((c) => c.id));
  state.decks.FINAL = [
    ...deck.filter((id) => !chosenSet.has(id)),
    ...chosen.map((c) => c.id),
  ];
  writeDeckState(state);

  return chosen;
}

