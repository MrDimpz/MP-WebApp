export const SITE_ORIGIN = "https://missingpiecepuzzles.fun";
export const SITE_NAME = "The Missing Piece";
export const TIKTOK_OFFICIAL_URL = "https://www.tiktok.com/@luverlycuppatea";
export const DEFAULT_OG_IMAGE_PATH = "/hero-image.png";
export const ORGANIZATION_EMAIL = "admin@missingpiecepuzzles.fun";
export const ORGANIZATION_TELEPHONE = "+44079441234567";
export const ORGANIZATION_LOCATION_LABEL = "London, United Kingdom";
export const ORGANIZATION_ADDRESS = {
  "@type": "PostalAddress",
  streetAddress: "Online Studio, Wimbledon",
  addressLocality: "London",
  addressRegion: "Greater London",
  postalCode: "SW19 1TJ",
  addressCountry: "GB",
} as const;

export interface RouteSeoMeta {
  canonicalPath: string;
  title: string; // Optimal 30-60 chars
  description: string; // Optimal 120-160 chars
  keywords: string;
  ogImagePath: string;
  ogImageAlt: string;
  robots: string;
  heading: string;
  summary: string;
  gameGenre?: string;
  isInteractive?: boolean;
  isSolo?: boolean;
  inLanguages?: string[];
  breadcrumbs: Array<{ name: string; path: string }>;
  faqs?: Array<{ question: string; answer: string }>;
}

const ALL_7_LANGUAGES = ["en", "es", "fr", "de", "it", "pt", "tl"];

export const HOME_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "How do TikTok LIVE interactive word games work?",
    answer:
      "Connect your TikTok LIVE stream via TikTok LIVE, TikFinity, BetterTok webhooks, or the built-in test simulator. Viewers type word guesses directly in TikTok chat and see their names, avatars, and scores update live on your stream overlay.",
  },
  {
    question: "What overlays work with TikTok LIVE Studio and OBS Studio?",
    answer:
      "Every interactive game includes a dedicated transparent /overlay URL built as a browser source for TikTok LIVE Studio and OBS Studio, supporting portrait 9:16 mobile streams and custom canvas layouts.",
  },
  {
    question: "Are the solo word games free to play in a browser?",
    answer:
      "Yes. All 12 solo word, crossword, rebus, and visual puzzles are 100% free to play directly in desktop or mobile browsers with no downloads required, and players can sign in with Google or Email to sync progress and streaks across sessions.",
  },
  {
    question: "Which languages are supported in The Missing Piece word games?",
    answer:
      "Word games including Crowdle, Word Hunt Extreme, Squared, DeStack, MP Search, Lexi Tiles, and InkStream support 7 dictionary languages: English, Spanish, French, German, Italian, Portuguese, and Filipino / Tagalog.",
  },
];

export const INTERACTIVE_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "Which TikTok interactive games can I play with my stream viewers?",
    answer:
      "Streamers can host 9 live viewer-driven games: Word Hunt Extreme, Crowdle (crowd Wordle), InkStream (draw & guess), Squared Interactive, Lexi Tiles, DeStack Interactive, MP Search Interactive, WiKirecTangled, and WikiContexto.",
  },
  {
    question: "Can viewers earn points across TikTok LIVE games?",
    answer:
      "Yes. Players can link their TikTok @username to their free Missing Piece account so scores earned during TikTok LIVE interactive streams are credited automatically to their profile.",
  },
  {
    question: "How does the 4-second TikTok LIVE stream-lag buffer work in Word Hunt Extreme?",
    answer:
      "When a viewer solves the secret word in Word Hunt Extreme, a 4-second stream-lag winner window allows simultaneous chat guesses sent during stream delay to be credited fairly.",
  },
];

export const SOLO_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "What daily word games are included in the Solo Games hub?",
    answer:
      "The Solo Games hub features 12 free browser puzzles: MP Colossal (200x200 crossword atlas), Cruciverbalist Daily Crossword, Missing Rebus (733+ puzzles), Squared, Thematix, DeStack, Unolingo, WiKirecTangled, WikiContexto, MP Search, MP Difference, and TEKSCOdle.",
  },
  {
    question: "Is my word game progress saved across sessions and devices?",
    answer:
      "Yes. Signing in with Google or Email & Password activates Firebase multi-session cloud sync so your active boards, daily streaks, preferred dictionary language, and leaderboard scores follow you across sessions.",
  },
];

const DEFAULT_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

export const SEO_ROUTES: Record<string, RouteSeoMeta> = {
  "/": {
    canonicalPath: "/",
    title: "The Missing Piece — TikTok Interactive & Word Games",
    description:
      "Play free TikTok LIVE interactive chat games and 12 daily browser word, crossword, rebus, and puzzle games—with live stream overlays and cloud leaderboards.",
    keywords:
      "tiktok games, tiktok interactive games, tiktok live word games, word games, free online word games, daily crossword, crowd wordle, word hunt extreme, browser puzzle games",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece gold controller and puzzle pieces for TikTok LIVE and word games",
    robots: DEFAULT_ROBOTS,
    heading: "TikTok Interactive Games & Free Daily Word Games",
    summary:
      "Discover 9 real-time TikTok LIVE interactive games for livestream creators and 12 free solo word, crossword, and puzzle games playable right in your browser.",
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [{ name: "Home", path: "/" }],
    faqs: HOME_FAQS,
  },
  "/interactive-games": {
    canonicalPath: "/interactive-games",
    title: "TikTok LIVE Interactive Word Games | The Missing Piece",
    description:
      "Launch 9 free TikTok LIVE interactive word and drawing games with transparent OBS & LIVE Studio overlays, TikFinity webhooks, and viewer scoreboards.",
    keywords:
      "tiktok interactive games, tiktok live games, games to play on tiktok live, tiktok chat word games, tiktok live studio overlays, tikfinity word games, crowdle, word hunt extreme, inkstream",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece TikTok LIVE interactive word games and transparent stream overlays",
    robots: DEFAULT_ROBOTS,
    heading: "TikTok LIVE Interactive Games for Streamers & Chat",
    summary:
      "Host real-time TikTok LIVE word games, crowd Wordle battles, drawing rounds, and 3D letter-grid hunts directly with your chat audience.",
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
    ],
    faqs: INTERACTIVE_FAQS,
  },
  "/interactive-games/overlays": {
    canonicalPath: "/interactive-games/overlays",
    title: "TikTok LIVE Studio Game Overlays | The Missing Piece",
    description:
      "Configure transparent browser-source overlays for TikTok LIVE Studio and OBS across all 9 interactive word, drawing, and chat guessing games.",
    keywords:
      "tiktok live studio overlay, obs browser source word games, transparent tiktok game overlay, interactive stream overlay",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "All interactive TikTok LIVE Studio and OBS overlays from The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "All TikTok Interactive LIVE Overlays",
    summary:
      "Copy transparent browser-source overlay URLs for TikTok LIVE Studio and OBS Studio for every interactive word and chat game.",
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "All Interactive Overlays", path: "/interactive-games/overlays" },
    ],
  },
  "/solo-games": {
    canonicalPath: "/solo-games",
    title: "Free Daily Word & Crossword Games | The Missing Piece",
    description:
      "Play 13 free daily word games, crosswords, alphabetical word hunts, visual rebuses, word searches, and price puzzles in your browser with daily streaks and cloud leaderboards.",
    keywords:
      "free word games, daily word games, online crossword puzzles, browser word games, word hunt, squared word grid, thematix, destack, unolingo, rebus puzzles, mp colossal",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "13 free solo word, crossword, and visual puzzle games on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "Free Daily Solo Word, Crossword & Puzzle Games",
    summary:
      "Play 13 daily and endless browser word games including Word Hunt, 200x200 MP Colossal crossword, Squared word grids, Unolingo, Thematix, DeStack, and Missing Rebus.",
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
    ],
    faqs: SOLO_FAQS,
  },
  "/interactive-games/wikirec": {
    canonicalPath: "/interactive-games/wikirec",
    title: "WiKirecTangled — TikTok LIVE Wikipedia Word Game",
    description:
      "Trace 8-connected paths across a 3D keycap board with your TikTok LIVE chat to uncover hidden Wikipedia article titles in real time.",
    keywords:
      "wikirectangled, tiktok live wikipedia game, tiktok interactive word grid, chat word search game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WiKirecTangled TikTok LIVE interactive Wikipedia word grid game",
    robots: DEFAULT_ROBOTS,
    heading: "WiKirecTangled — TikTok LIVE Interactive Word Grid",
    summary:
      "Trace 8-connected word paths on a 3D keycap grid with your TikTok chat to unlock Common, Rare, and Ultra tiers and solve the hidden Wikipedia title.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "WiKirecTangled", path: "/interactive-games/wikirec" },
    ],
  },
  "/interactive-games/wikicon": {
    canonicalPath: "/interactive-games/wikicon",
    title: "WikiContexto — TikTok LIVE Chat Word Game",
    description:
      "Play WikiContexto live on TikTok! Viewers guess semantically close words in chat to unredact a hidden Wikipedia article word by word.",
    keywords:
      "wikicontexto, contexto tiktok live game, wikipedia redactle live, tiktok chat guessing game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WikiContexto TikTok LIVE semantic word guessing game",
    robots: DEFAULT_ROBOTS,
    heading: "WikiContexto — TikTok LIVE Article Word Discovery",
    summary:
      "Uncover a redacted Wikipedia article live with your TikTok chat audience using semantic similarity rankings and keycap word discovery.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "WikiContexto", path: "/interactive-games/wikicon" },
    ],
  },
  "/interactive-games/squared": {
    canonicalPath: "/interactive-games/squared",
    title: "Squared Live — TikTok LIVE 4×4 Word Grid Game",
    description:
      "Host a live 4x4 word hunt on TikTok LIVE! Viewers race in chat to spot 4+ letter words, trigger !rotate and !hint, and top the stream leaderboard.",
    keywords:
      "squared interactive, tiktok live word grid, squared tiktok game, boggle tiktok live, 4x4 word hunt chat game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Squared Interactive TikTok LIVE 4x4 letter grid word game",
    robots: DEFAULT_ROBOTS,
    heading: "Squared Interactive — TikTok LIVE 4×4 Word Grid",
    summary:
      "Host a fast-paced 4x4 letter grid on TikTok LIVE where chat players claim words, rotate the board with !rotate, and climb the live leaderboard.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Squared Interactive", path: "/interactive-games/squared" },
    ],
  },
  "/interactive-games/lexi": {
    canonicalPath: "/interactive-games/lexi",
    title: "Lexi Tiles — TikTok LIVE Anagram Word Game",
    description:
      "Play Lexi Tiles live with TikTok chat! Assemble anagram words from dynamic letter racks, stack combo multipliers, and discover rare words in real time.",
    keywords:
      "lexi tiles, tiktok anagram game, tiktok live word tiles, live chat anagram game, scrabble style tiktok game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Lexi Tiles TikTok LIVE interactive anagram word game",
    robots: DEFAULT_ROBOTS,
    heading: "Lexi Tiles — TikTok LIVE Anagram Word Arena",
    summary:
      "Challenge your TikTok LIVE chat to build high-scoring anagram words from dynamic letter tiles across 7 language dictionaries.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Lexi Tiles", path: "/interactive-games/lexi" },
    ],
  },
  "/interactive-games/destack": {
    canonicalPath: "/interactive-games/destack",
    title: "DeStack Live — TikTok Chat Word Pyramid Game",
    description:
      "Unstack the 4-layer 3D word pyramid live on TikTok! Chat viewers race to find valid 5-letter words from exposed top tiles before the timer reveals.",
    keywords:
      "destack interactive, tiktok word pyramid game, 3d word stack tiktok live, 5 letter word game chat",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "DeStack Interactive 4-layer 3D word pyramid game for TikTok LIVE",
    robots: DEFAULT_ROBOTS,
    heading: "DeStack Interactive — TikTok LIVE 3D Word Pyramid",
    summary:
      "Viewers race in TikTok chat to unstack hidden 5-letter words from a layered 3D letter tower before each tile auto-reveals.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "DeStack Interactive", path: "/interactive-games/destack" },
    ],
  },
  "/interactive-games/crowdle": {
    canonicalPath: "/interactive-games/crowdle",
    title: "Crowdle — TikTok LIVE Crowd Wordle Game",
    description:
      "Host crowd-voted Wordle on TikTok LIVE! Viewers vote in chat during Decision Sync to lock guesses across 5- to 8-letter words in 7 languages.",
    keywords:
      "crowdle, crowd wordle tiktok live, wordle on tiktok live, multiplayer chat wordle, tiktok interactive wordle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Crowdle multiplayer TikTok LIVE crowd-voted Wordle game",
    robots: DEFAULT_ROBOTS,
    heading: "Crowdle — TikTok LIVE Crowd-Voted Wordle",
    summary:
      "Bring crowd-voted 5-to-8 letter Wordle battles to TikTok LIVE with Decision Sync chat voting, Endless Chain streaks, and First-to-Find bonuses.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Crowdle", path: "/interactive-games/crowdle" },
    ],
  },
  "/interactive-games/mpsearch": {
    canonicalPath: "/interactive-games/mpsearch",
    title: "MP Search Live — TikTok LIVE Word Search Game",
    description:
      "Host a blind 10x10 word search on TikTok LIVE! Chat viewers scan the board without a word bank to spot hidden words and reach the Places 1-5 podium.",
    keywords:
      "mp search interactive, tiktok live word search, live chat word search, 10x10 word search tiktok",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Search Interactive 10x10 TikTok LIVE word search game",
    robots: DEFAULT_ROBOTS,
    heading: "MP Search Interactive — TikTok LIVE 10×10 Word Search",
    summary:
      "No word bank given: TikTok viewers scan the 10x10 letter grid together to find 8 to 12 hidden words and claim podium points.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "MP Search Interactive", path: "/interactive-games/mpsearch" },
    ],
  },
  "/interactive-games/inkstream": {
    canonicalPath: "/interactive-games/inkstream",
    title: "InkStream — TikTok LIVE Draw & Word Guess Game",
    description:
      "Draw live while TikTok chat races to guess the word! Features private streamer word picker, 20-player rooms, and TikFinity/BetterTok webhooks.",
    keywords:
      "inkstream, draw and guess tiktok live, pictionary tiktok live, tiktok chat drawing game, guess the drawing tiktok",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "InkStream live drawing and TikTok LIVE chat word guessing game",
    robots: DEFAULT_ROBOTS,
    heading: "InkStream — TikTok LIVE Drawing & Word Guessing Game",
    summary:
      "Draw live on screen while TikTok chat races to guess the secret word, complete with private streamer word selection and transparent LIVE overlays.",
    gameGenre: "Word & Drawing Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "InkStream", path: "/interactive-games/inkstream" },
    ],
  },
  "/interactive-games/mpwh": {
    canonicalPath: "/interactive-games/mpwh",
    title: "Word Hunt Extreme — TikTok LIVE Word Ladder Game",
    description:
      "Play Word Hunt Extreme live on TikTok! Pinch secret 4-8 letter words alphabetically from A to Z in Classic, Dual, or Quad modes with 4s stream-lag protection.",
    keywords:
      "word hunt extreme, tiktok word ladder game, alphabetical word guess game, tiktok live word hunt, dual ladder quad hunt",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Word Hunt Extreme alphabetical A-Z word ladder game for TikTok LIVE",
    robots: DEFAULT_ROBOTS,
    heading: "Word Hunt Extreme — TikTok LIVE Alphabetical Word Ladder",
    summary:
      "Pinch secret words alphabetically between A and Z in Classic, Dual Ladder, and Quad Hunt modes with TikTok LIVE chat, hints, and 7 language dictionaries.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Word Hunt Extreme", path: "/interactive-games/mpwh" },
    ],
  },
  "/interactive-games/short-fuse": {
    canonicalPath: "/interactive-games/short-fuse",
    title: "Short Fuse — TikTok LIVE Physics Word Elimination Game",
    description:
      "Host Short Fuse live on TikTok! Viewers drop physics avatars into the arena and race to type unique words matching escalating wave rules before the fuse detonates.",
    keywords:
      "short fuse, tiktok live word game, interactive word elimination, tiktok chat game, physics avatar word battle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Short Fuse 9:16 TikTok LIVE physics word elimination game show",
    robots: DEFAULT_ROBOTS,
    heading: "Short Fuse — TikTok LIVE Word Elimination Arena",
    summary:
      "9:16 vertical interactive TikTok LIVE word elimination game show with real-time 2D physics avatars, escalating wave rules, cosmetics, bot simulator, and live chat bridge.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Short Fuse", path: "/interactive-games/short-fuse" },
    ],
  },
  "/interactive-games/tow": {
    canonicalPath: "/interactive-games/tow",
    title: "Tug of Words — TikTok LIVE Red vs Blue Territory Word War",
    description:
      "Host Tug of Words live on TikTok! Viewers auto-balance into Team Red vs Team Blue and fire validated words to push the laser horizon border, claim power-up orbs, activate shields, and win 60-second territory wars.",
    keywords:
      "tug of words, tiktok live word game, red vs blue chat game, territory word war, tiktok interactive stream game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Tug of Words 9:16 TikTok LIVE Team Red vs Team Blue territory word battle",
    robots: DEFAULT_ROBOTS,
    heading: "Tug of Words — TikTok LIVE Territory Word War",
    summary:
      "9:16 vertical TikTok LIVE team tug-of-war word battle with 10,000+ validated words, 60-second 3-phase Overdrive matches, shields, Golden Bounties, battlefield power-up orbs, and Top 3 MVPs.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Tug of Words", path: "/interactive-games/tow" },
    ],
  },
  "/interactive-games/grandwheel": {
    canonicalPath: "/interactive-games/grandwheel",
    title: "Grand Wheel Live — TikTok LIVE Spinning Prize Wheel Word Game",
    description:
      "Host Grand Wheel Live on TikTok! Spin a 24-wedge studio prize wheel across 560 puzzles in 8 categories while chat viewers call letters, trigger !spin, unlock free letters via likes & gifts, and race to solve the 4x14 flipping board.",
    keywords:
      "grand wheel live, wheel of fortune tiktok live, tiktok live word wheel game, interactive prize wheel stream game, live chat phrase puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Grand Wheel Live TikTok interactive 24-wedge prize wheel and 4x14 flipping puzzle board",
    robots: DEFAULT_ROBOTS,
    heading: "Grand Wheel Live — TikTok LIVE Prize Wheel Word Show",
    summary:
      "Interactive TikTok LIVE spinning prize wheel game show with 560 puzzles across 8 categories, 3D flipping tiles, Host Custom Puzzles, Hall of Fame, and synced 9:16 transparent LIVE Studio overlay.",
    gameGenre: "Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Grand Wheel Live", path: "/interactive-games/grandwheel" },
    ],
  },
  "/interactive-games/feud": {
    canonicalPath: "/interactive-games/feud",
    title: "Feud Live — TikTok LIVE Interactive Survey Game Show",
    description:
      "Host Feud Live on TikTok! Battle across 20 classic TV survey boards and custom questions with 3 timed tries, Red X strikes, 85% fuzzy matching, Top 10 Finalists vs. The Chat showdowns, and a synced 9:16 LIVE Studio overlay.",
    keywords:
      "feud live, family feud tiktok live, tiktok live survey game show, interactive chat feud game, top 10 survey finale stream game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Feud Live TikTok interactive 2-column gold-bezel survey board and Red X strike show",
    robots: DEFAULT_ROBOTS,
    heading: "Feud Live — TikTok LIVE Interactive Survey Show",
    summary:
      "Interactive TikTok LIVE survey game show with 20 classic surveys, custom host surveys, 85% fuzzy & synonym matching, Top 10 Finalists vs. The Chat showdowns, Hall of Fame pop-ups, and a synced 9:16 transparent overlay.",
    gameGenre: "Trivia & Word Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "TikTok Interactive Games", path: "/interactive-games" },
      { name: "Feud Live", path: "/interactive-games/feud" },
    ],
  },
  "/solo-games/mpcolossal": {
    canonicalPath: "/solo-games/mpcolossal",
    title: "MP Colossal — 200×200 Giant Crossword Word Game",
    description:
      "Explore a free 40,000-square 200x200 giant crossword atlas across 25 themed sectors with Expedition Quests, Radar minimap, 3-tier hints, and Stream Layout.",
    keywords:
      "mp colossal, 200x200 giant crossword, massive online crossword, free browser crossword game, cryptic crossword atlas",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Colossal 200x200 giant crossword atlas game",
    robots: DEFAULT_ROBOTS,
    heading: "MP Colossal — 200×200 Giant Crossword Atlas",
    summary:
      "Solve over 4,100 clues across a 200x200 pan-and-zoom crossword world featuring 25 themed sectors, Expedition Quests, and cloud progress saving.",
    gameGenre: "Crossword & Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "MP Colossal", path: "/solo-games/mpcolossal" },
    ],
  },
  "/solo-games/colossal-coop": {
    canonicalPath: "/solo-games/colossal-coop",
    title: "Colossal Co-Op — 4,500-Clue Live Collaborative Crossword",
    description:
      "Solve a giant 4,535-clue collaborative crossword packed with Pop Culture and Cryptic clues alongside up to 30 signed-in players, each with an exclusive ink color and persistent live chat.",
    keywords:
      "colossal co-op, collaborative crossword, multiplayer crossword online, pop culture cryptic crossword, 4500 clue crossword",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Colossal Co-Op 4,500-clue live collaborative crossword with 30 exclusive ink colors",
    robots: DEFAULT_ROBOTS,
    heading: "Colossal Co-Op — Live 30-Player Collaborative Crossword",
    summary:
      "Team up with up to 30 signed-in players on a shared 210x210 Pop Culture and Cryptic crossword atlas with exclusive player ink colors, Full Atlas and 12x12 Stream Mode, and persistent live team chat.",
    gameGenre: "Collaborative Crossword Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Colossal Co-Op", path: "/solo-games/colossal-coop" },
    ],
  },
  "/solo-games/short-fuse": {
    canonicalPath: "/solo-games/short-fuse",
    title: "Short Fuse Solo — Word Elimination Arena vs Bots",
    description:
      "Play Short Fuse solo against customizable AI bots! Pick up to 49 bots, choose Easy to Expert difficulty, switch between Fight Arena and Climb Race, and beat the ticking fuse.",
    keywords:
      "short fuse solo, word elimination game vs bots, word bomb browser game, solo word arena, climb race word game, free browser word game",
    ogImagePath: "/shortfuse-website-thumbnail.svg",
    ogImageAlt: "Short Fuse Solo physics word elimination arena against AI bots",
    robots: DEFAULT_ROBOTS,
    heading: "Short Fuse Solo — Physics Word Elimination vs Bots",
    summary:
      "Outlast up to 49 customizable AI bots across escalating word-rule waves in Fight Arena or Climb Race mode with selectable difficulty, fuse speed, and 15 word categories.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Short Fuse Solo", path: "/solo-games/short-fuse" },
    ],
  },
  "/solo-games/rebus": {
    canonicalPath: "/solo-games/rebus",
    title: "Missing Rebus — 733+ Visual Wordplay Puzzles",
    description:
      "Decode 733+ free visual rebus wordplay puzzles, word picture riddles, printable grid worksheets, and timed 5-round sprint mode right in your browser.",
    keywords:
      "rebus puzzles online, visual word puzzles, picture word riddles, free rebus game, dingbat puzzles",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Missing Rebus visual wordplay puzzle archive",
    robots: DEFAULT_ROBOTS,
    heading: "Missing Rebus — 733+ Visual Wordplay Challenges",
    summary:
      "Crack over 733 typographic and visual rebus puzzles, compete in 5-round timed sprints, and save solved progress across sessions.",
    gameGenre: "Wordplay & Rebus Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Missing Rebus", path: "/solo-games/rebus" },
    ],
  },
  "/solo-games/squared": {
    canonicalPath: "/solo-games/squared",
    title: "Squared — Free Daily 3×3 to 5×5 Word Grid Game",
    description:
      "Swipe or type words across daily 3x3, 4x4, and 5x5 letter grids in 7 languages! Rotate the board, discover bonus words, and keep your daily streak alive.",
    keywords:
      "squared word game, daily word grid game, free boggle style word game, 4x4 word puzzle, multilingual word grid",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Squared daily 3x3, 4x4, and 5x5 letter grid word game",
    robots: DEFAULT_ROBOTS,
    heading: "Squared — Daily 3×3, 4×4 & 5×5 Word Grid Game",
    summary:
      "Play daily 3x3, 4x4, and 5x5 word grid puzzles in 7 languages with smooth 90-degree board rotation, bonus words, and cloud leaderboards.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Squared", path: "/solo-games/squared" },
    ],
  },
  "/solo-games/thematix": {
    canonicalPath: "/solo-games/thematix",
    title: "Thematix — Daily Theme Word Association Game",
    description:
      "Solve 6 alphabetically ordered words tied to one secret theme in Thematix! Play today's puzzle, explore the daily archive, or build custom word themes.",
    keywords:
      "thematix, word association game online, daily theme word puzzle, alphabetical word clue game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Thematix daily alphabetical word association puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "Thematix — Daily Word Association Game",
    summary:
      "Deduce the hidden category and six alphabetically sorted words using letter guesses, keyboard solves, and custom puzzle challenges.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Thematix", path: "/solo-games/thematix" },
    ],
  },
  "/solo-games/destack": {
    canonicalPath: "/solo-games/destack",
    title: "DeStack — Free 3D Word Unstacking Puzzle Game",
    description:
      "Unstack 3D 4-layer and 6-layer letter towers by spotting 5-letter words from exposed top tiles in DeStack. Supports Standard, Hard, and 7 languages.",
    keywords:
      "destack word game, 3d word unstacking game, 5 letter word tower puzzle, daily word stack game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "DeStack 3D layered word unstacking puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "DeStack — 3D Layered Word Unstacking Game",
    summary:
      "Peel away layered 5-letter words layer by layer across daily Standard and 6-layer Hard towers in 7 dictionary languages.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "DeStack", path: "/solo-games/destack" },
    ],
  },
  "/solo-games/unolingo": {
    canonicalPath: "/solo-games/unolingo",
    title: "Unolingo — Free 26-Letter Zero-Clue Crossword",
    description:
      "Solve a 10x10 zero-clue crossword using all 26 letters A-Z exactly once! Play today's London daily puzzle or browse the 183-day archive for free.",
    keywords:
      "unolingo, zero clue crossword, 26 letter crossword puzzle, daily logic word game, free online unolingo",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Unolingo 10x10 26-letter zero-clue crossword puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "Unolingo — 26-Letter Zero-Clue Crossword",
    summary:
      "Place each letter A–Z exactly once into a 10x10 interlocking word grid without traditional clues across a 183-day daily puzzle archive.",
    gameGenre: "Crossword & Word Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Unolingo", path: "/solo-games/unolingo" },
    ],
  },
  "/solo-games/wikirec": {
    canonicalPath: "/solo-games/wikirec",
    title: "WiKirecTangled — Free Wikipedia Word Grid Game",
    description:
      "Trace connected paths across a 3D keycap board in WiKirecTangled Solo to find Common, Rare, and Ultra words and reveal the mystery Wikipedia article.",
    keywords:
      "wikirectangled solo, wikipedia word grid game, 3d keycap word game, daily trivia word puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WiKirecTangled solo Wikipedia word grid puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "WiKirecTangled — Solo Wikipedia Word Grid",
    summary:
      "Play daily, endless practice, or 4x4 Blitz Wikipedia word-grid challenges in your browser with synced solo leaderboards.",
    gameGenre: "Word & Trivia Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "WiKirecTangled", path: "/solo-games/wikirec" },
    ],
  },
  "/solo-games/wikicon": {
    canonicalPath: "/solo-games/wikicon",
    title: "WikiContexto — Daily Semantic Word Puzzle Game",
    description:
      "Reveal a redacted Wikipedia article using semantic closeness rankings and word-grid discovery in WikiContexto Solo. Free daily and endless browser modes.",
    keywords:
      "wikicontexto solo, redactle style game, semantic word guessing game, daily wikipedia puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WikiContexto solo semantic Wikipedia article word puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "WikiContexto — Solo Semantic Article Discovery",
    summary:
      "Guess words by semantic similarity to unredact mystery Wikipedia articles in Daily and Endless solo browser modes.",
    gameGenre: "Word & Trivia Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "WikiContexto", path: "/solo-games/wikicon" },
    ],
  },
  "/solo-games/mpsearch": {
    canonicalPath: "/solo-games/mpsearch",
    title: "MP Search — Free Daily 10×10 Word Search Game",
    description:
      "Play tactile 10x10 letterpress word searches across a 368-day daily archive in 7 languages! Spot hidden theme words and track streaks with cloud saves.",
    keywords:
      "mp search, free daily word search, online 10x10 word search, 368 day word search archive, multilingual word search",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Search daily 10x10 letterpress word search puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "MP Search — Daily 10×10 Word Search Game",
    summary:
      "Find hidden theme words in a tactile 10x10 letterpress grid across 368 daily puzzles and 7 selectable language dictionaries.",
    gameGenre: "Word Search Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "MP Search", path: "/solo-games/mpsearch" },
    ],
  },
  "/solo-games/mpdifference": {
    canonicalPath: "/solo-games/mpdifference",
    title: "MP Difference — Free Daily Spot the Difference",
    description:
      "Compare paired illustrated plates under a 2.2x optical loupe in MP Difference. Explore 8 themed worlds and a 6-month daily archive with cloud leaderboards.",
    keywords:
      "mp difference, spot the difference online free, daily visual puzzle game, optical loupe spot the difference",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "MP Difference twin-plate spot the difference visual puzzle game",
    robots: DEFAULT_ROBOTS,
    heading: "MP Difference — Daily Spot the Difference",
    summary:
      "Inspect crisp illustrated twin plates with a 2.2x optical loupe across 8 worlds and a 6-month daily puzzle archive.",
    gameGenre: "Visual Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "MP Difference", path: "/solo-games/mpdifference" },
    ],
  },
  "/solo-games/tekscodle": {
    canonicalPath: "/solo-games/tekscodle",
    title: "TEKSCOdle — Free UK Supermarket Price Guessing Game",
    description:
      "Guess real UK supermarket prices across 1-item, 3-item, and 5-item baskets in TEKSCOdle—featuring Daily Basket, Endless Practice, and Quick Play modes.",
    keywords:
      "tekscodle, uk supermarket price guesser, grocery price guessing game, daily basket game, pricele uk",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "TEKSCOdle UK supermarket basket price guessing game",
    robots: DEFAULT_ROBOTS,
    heading: "TEKSCOdle — UK Supermarket Price Guesser",
    summary:
      "Test your UK grocery pricing instincts across 3-round Daily Basket, Endless Practice, and Quick Play supermarket checkout modes.",
    gameGenre: "Trivia & Price Guessing Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "TEKSCOdle", path: "/solo-games/tekscodle" },
    ],
  },
  "/solo-games/wordhunt": {
    canonicalPath: "/solo-games/wordhunt",
    title: "Word Hunt — Free Solo Alphabetical Word Ladder Game",
    description:
      "Play solo Word Hunt in Classic (1 word), Dual (2 words), and Quad (4 boards) modes. Narrow the A–Z alphabetical ladder using any dictionary word across 7 languages.",
    keywords:
      "word hunt solo, alphabetical word ladder game, binary search word game, daily word hunt, quad word hunt, free browser word puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Word Hunt solo alphabetical word ladder puzzle game",
    robots: DEFAULT_ROBOTS,
    heading: "Word Hunt — Solo Alphabetical Word Ladder",
    summary:
      "Crack hidden 4–8 letter words by narrowing the alphabetical bracket above and below across Classic, Dual, and Quad solo modes in 7 languages.",
    gameGenre: "Word Game",
    isSolo: true,
    inLanguages: ALL_7_LANGUAGES,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Word Hunt", path: "/solo-games/wordhunt" },
    ],
  },
  "/solo-games/goingdeep": {
    canonicalPath: "/solo-games/goingdeep",
    title: "Going Deep — Free 4-in-1 Layered Daily Word Puzzle",
    description:
      "Unlock hidden board words via LetterLock, Anagram, Mini Crossword, and Word Search mini-games to solve four thematic layers in Going Deep across Standard, Hard, and Expert modes.",
    keywords:
      "going deep puzzle, layered connections game, 4-in-1 daily word game, letterlock anagram crossword wordsearch, free browser word puzzle",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Going Deep 4-in-1 layered daily word puzzle game",
    robots: DEFAULT_ROBOTS,
    heading: "Going Deep — 4-in-1 Layered Word Puzzle",
    summary:
      "Solve LetterLock, Anagram, Mini Crossword, and Word Search key puzzles to uncover hidden tiles and sort a 16-word board into four thematic layers.",
    gameGenre: "Word & Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Going Deep", path: "/solo-games/goingdeep" },
    ],
  },
  "/solo-games/wordlock": {
    canonicalPath: "/solo-games/wordlock",
    title: "WORDLOCK — Free 3D Mechanical Conveyor Vault Word Puzzle",
    description:
      "Rotate four interconnected 3D mechanical conveyor tracks until every horizontal row forms a valid 4-letter English word and the center Master Key locks in. Play Easy, Standard, Hard & Master modes with a 6-month daily archive.",
    keywords:
      "wordlock, 3d word puzzle, mechanical vault word game, daily 4-letter word puzzle, master key deduction game, free browser word game",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "WORDLOCK 3D mechanical conveyor vault daily word puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "WORDLOCK — 3D Mechanical Vault Word Puzzle",
    summary:
      "Spin four vertical 3D conveyor tracks to align 5 or 7 valid 4-letter English words while cracking the hidden center Master Key within your click budget.",
    gameGenre: "Word & Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "WORDLOCK", path: "/solo-games/wordlock" },
    ],
  },
  "/solo-games/crossjig": {
    canonicalPath: "/solo-games/crossjig",
    title: "CrossJig — Free Tactile 3×3 Crossword Jigsaw Puzzle",
    description:
      "Swap 3×3 crossword fragments to reconstruct a seamless grid where every horizontal and vertical word is valid. Play Daily, Mini (3×3), Classic (3×4), and Master (3×5) jigsaw crosswords.",
    keywords:
      "crossjig, crossword jigsaw, 3x3 crossword tile puzzle, daily crossword jigsaw, word jigsaw game, free browser crossword game",
    ogImagePath: "/crossjig-website-thumbnail.svg",
    ogImageAlt: "CrossJig tactile 3×3 crossword jigsaw puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "CrossJig — Tactile 3×3 Crossword Jigsaw",
    summary:
      "Drag or tap to swap 3×3 crossword tiles until every word spanning across fragment seams forms a valid dictionary entry.",
    gameGenre: "Word & Crossword Jigsaw Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "CrossJig", path: "/solo-games/crossjig" },
    ],
  },
  "/solo-games/grandwheel": {
    canonicalPath: "/solo-games/grandwheel",
    title: "Grand Wheel — Free Studio Prize Wheel Word Game",
    description:
      "Spin the interactive 24-wedge studio wheel up to £2,500, reveal letters on the 3D flipping puzzle board, buy vowels, and solve phrases in Solo, 2–3 Player Pass & Play, or Custom Host Mode.",
    keywords:
      "grand wheel, wheel of fortune style word game, spinning wheel phrase puzzle, free browser word wheel game, pass and play phrase game, custom host word game",
    ogImagePath: "/grandwheel-website-thumbnail.svg",
    ogImageAlt: "Grand Wheel studio prize wheel word game",
    robots: DEFAULT_ROBOTS,
    heading: "Grand Wheel — Studio Prize Wheel",
    summary:
      "Spin or flick the 24-wedge prize wheel, flip 3D letters on the studio board, collect Free Spins, and solve phrases across 5 categories or host custom puzzles.",
    gameGenre: "Word & Game Show Puzzle",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Grand Wheel", path: "/solo-games/grandwheel" },
    ],
  },
  "/solo-games/lexicube": {
    canonicalPath: "/solo-games/lexicube",
    title: "LexiCube — Free Interactive 3D Word Cube Puzzle",
    description:
      "Twist and solve a 3D Rubik's-style word cube across 3×3, 4×4, and 5×5 sizes in LexiCube. Align all 6 color-coded faces upright with drag-to-turn slices, 3D arrow hints, undo/redo, and curated word sets.",
    keywords:
      "lexicube, 3d word cube, rubiks word puzzle, 3d rubiks cube word game, 3x3 4x4 5x5 word cube, free browser 3d word game",
    ogImagePath: "/lexicube-website-thumbnail.svg",
    ogImageAlt: "LexiCube interactive 3D Rubik's-style word cube puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "LexiCube — Interactive 3D Word Cube",
    summary:
      "Drag slices directly on a tactile 3D word cube across 3×3, 4×4, and 5×5 modes to align all 6 color-coded faces upright with smart 3D arrow hints and cloud leaderboards.",
    gameGenre: "3D Word & Spatial Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "LexiCube", path: "/solo-games/lexicube" },
    ],
  },
  "/solo-games/grandtier": {
    canonicalPath: "/solo-games/grandtier",
    title: "Grand Tier — Free XXL Radial Word Cake Puzzle",
    description:
      "Solve word clues to seal radial cake segments across 5 expanding concentric tiers from 4 to 64 segments in Grand Tier. Choose Easy (16), Medium (32), or Hard (64) with Loupe Zoom, progressive hints, and live leaderboards.",
    keywords:
      "grand tier, radial word puzzle, concentric word cake game, 64 segment word puzzle, progressive clue puzzle, free browser word game",
    ogImagePath: "/grandtier-website-thumbnail.svg",
    ogImageAlt: "Grand Tier 5-tier concentric radial word cake puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "Grand Tier — XXL Radial Word Cake",
    summary:
      "Unlock and seal concentric radial cake tiers from 4 up to 64 word segments across Easy, Medium, and Hard modes with Loupe Zoom, sector navigation, progressive hints, and cloud progress.",
    gameGenre: "Radial Word & Clue Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Grand Tier", path: "/solo-games/grandtier" },
    ],
  },
  "/solo-games/strata": {
    canonicalPath: "/solo-games/strata",
    title: "Strata — Free 3D Layered Physics Anagram Puzzle",
    description:
      "Pull ceramic letter tiles from cascading 3D architectural stacks, dodge rotating turntables and sweeper arms, and snap anagrams into the magnetic word tray across 9 physics-driven strata in 3 difficulty tiers.",
    keywords:
      "strata, 3d physics anagram game, 3d word puzzle, stacked letter tiles, physics word game, free browser anagram puzzle",
    ogImagePath: "/strata-website-thumbnail.svg",
    ogImageAlt: "Strata 3D layered physics anagram puzzle on royal purple and gold plinth",
    robots: DEFAULT_ROBOTS,
    heading: "Strata — 3D Layered Physics Anagrams",
    summary:
      "Build anagrams from multi-layered 3D ceramic stacks powered by real rigid-body physics across 9 stages and 3 difficulty tiers with rotating turntables, sliding barriers, sweeper arms, and cloud leaderboards.",
    gameGenre: "3D Physics Anagram & Word Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Strata", path: "/solo-games/strata" },
    ],
  },
  "/solo-games/feud": {
    canonicalPath: "/solo-games/feud",
    title: "Feud Solo — Single-Player 100-Person Survey Game | The Missing Piece",
    description:
      "Play Feud Solo free in your browser across 181 classic 100-person surveys! Flip gold tiles with fuzzy matching, dodge 3 Red X strikes, sweep boards, and beat the Top-10 Lightning Final.",
    keywords: "feud solo, family feud solo, survey game online, single player trivia, the missing piece",
    ogImagePath: "/feudint-website-thumbnail.svg",
    ogImageAlt: "Feud Solo single-player 100-person survey game show on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "Feud Solo — 100-Person Survey Challenge",
    summary:
      "Single-player 100-person survey game show with 181 non-repeating surveys, 3-strike boards, Clean Sweep bonuses, Top-10 Lightning Finals, and cloud leaderboards.",
    gameGenre: "Single-Player Survey Quiz Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Feud Solo", path: "/solo-games/feud" },
    ],
  },
  "/solo-games/pointless": {
    canonicalPath: "/solo-games/pointless",
    title: "Pointless Solo — Single-Player 100-Person Obscure Trivia | The Missing Piece",
    description:
      "Play Pointless Solo free in your browser across 84 curated 100-person trivia boards! Drop the full-screen 100-to-0 column, score 0-point Pointless answers, and win the Grand Final Jackpot.",
    keywords: "pointless solo, pointless quiz online, obscure trivia game, 100 people surveyed, the missing piece",
    ogImagePath: "/pointlessint-website-thumbnail.svg",
    ogImageAlt: "Pointless Solo single-player obscure trivia column game on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "Pointless Solo — Aim for Zero",
    summary:
      "Single-player 100-person obscure trivia game show across 84 non-repeating boards featuring Open, Clue Board, Head-to-Head, Grand Final Jackpot, and Endless modes.",
    gameGenre: "Single-Player Trivia Quiz Show",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "Pointless Solo", path: "/solo-games/pointless" },
    ],
  },
  "/solo-games/flipgrid": {
    canonicalPath: "/solo-games/flipgrid",
    title: "FlipGrid Solo — Coordinate Memory Match Puzzle | The Missing Piece",
    description:
      "Play FlipGrid Solo free in your browser across 4×4 and 6×6 coordinate grids! Master Classic, Daily Challenge, and Blitz modes with Symbols or Numbers, streak combos, and global leaderboards.",
    keywords:
      "flipgrid solo, memory match game, coordinate memory puzzle, daily memory game, 4x4 6x6 matching game, the missing piece",
    ogImagePath: "/flipgrid-website-thumbnail.svg",
    ogImageAlt: "FlipGrid Solo single-player coordinate memory match game on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "FlipGrid Solo — Memory Match",
    summary:
      "Single-player 4×4 and 6×6 coordinate memory matching game with Classic, Daily Challenge, and timed Blitz modes, Symbols & Numbers tiles, 2-second Peek power-up, and streak scoring.",
    gameGenre: "Single-Player Memory Match Puzzle",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "FlipGrid Solo", path: "/solo-games/flipgrid" },
    ],
  },
  "/solo-games/introdrop": {
    canonicalPath: "/solo-games/introdrop",
    title: "IntroDrop Solo — Music Intro Guessing Game | The Missing Piece",
    description:
      "Play IntroDrop Solo free in your browser! Name the song from 1s to 30s opening clips in 4-Choice or fuzzy Type-to-Guess mode with Heardle Progressive clips and solo leaderboards.",
    keywords:
      "introdrop solo, guess the song game, music intro quiz, heardle game, single player music trivia, name that tune browser game, the missing piece",
    ogImagePath: "/introdrop-website-thumbnail.svg",
    ogImageAlt: "IntroDrop Solo single-player music intro quiz on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "IntroDrop Solo — Music Intro Quiz",
    summary:
      "Single-player music intro quiz featuring 1s to 30s song clip drops, 4-Choice and Type-to-Guess modes, Heardle Progressive mode, curated site packs, and global solo leaderboards.",
    gameGenre: "Single-Player Music Quiz",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "IntroDrop Solo", path: "/solo-games/introdrop" },
    ],
  },
  "/solo-games/crossjig/daymo": {
    canonicalPath: "/solo-games/crossjig/daymo",
    title: "CrossJig Daymo — Special Edition Crossword Jigsaw",
    description:
      "Play the CrossJig Daymo special edition interlocking crossword jigsaw puzzle directly in your browser on The Missing Piece.",
    keywords: "crossjig daymo, crossword jigsaw, free browser puzzle, word game",
    ogImagePath: "/crossjig-website-thumbnail.svg",
    ogImageAlt: "CrossJig Daymo special edition crossword jigsaw puzzle",
    robots: DEFAULT_ROBOTS,
    heading: "CrossJig Daymo — Crossword Jigsaw",
    summary:
      "Special edition CrossJig interlocking crossword jigsaw puzzle playable free in your browser.",
    gameGenre: "Crossword Jigsaw Puzzle Game",
    isSolo: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Solo Word Games", path: "/solo-games" },
      { name: "CrossJig", path: "/solo-games/crossjig" },
      { name: "Daymo", path: "/solo-games/crossjig/daymo" },
    ],
  },
  "/interactive-games/pointless": {
    canonicalPath: "/interactive-games/pointless",
    title: "Pointless Live — Interactive TikTok LIVE Low-Score Trivia | The Missing Piece",
    description:
      "Host Pointless Live on TikTok LIVE, with friends in live multiplayer rooms, or solo against bots! Find the lowest-scoring 100-person survey answers and chase a 0-point Pointless Jackpot.",
    keywords:
      "pointless live, tiktok live trivia game, pointless quiz online, interactive stream game, 100 people survey quiz, the missing piece",
    ogImagePath: "/pointlessint-website-thumbnail.svg",
    ogImageAlt: "Pointless Live interactive broadcast trivia game on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "Pointless Live — Aim for Zero",
    summary:
      "Find the most obscure correct answers from 100-person surveys across Open, Board, Head-to-Head, and Jackpot Final rounds with TikTok LIVE chat, multiplayer rooms, and a 715 × 760 broadcast overlay.",
    gameGenre: "Interactive Live Quiz Show",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Interactive Games", path: "/interactive-games" },
      { name: "Pointless Live", path: "/interactive-games/pointless" },
    ],
  },
  "/interactive-games/flipgrid": {
    canonicalPath: "/interactive-games/flipgrid",
    title: "FlipGrid Live — Interactive TikTok LIVE Coordinate Memory Match | The Missing Piece",
    description:
      "Host FlipGrid Live on TikTok LIVE! Viewers type coordinates like A1 B3 across 4×4 or 6×6 boards to match Symbols or Numbers, climb live streak leaderboards, and play on a synced 715 × 760 LIVE Studio Overlay.",
    keywords:
      "flipgrid live, tiktok live memory game, interactive chat memory match, tiktok live studio overlay game, coordinate memory game, the missing piece",
    ogImagePath: "/flipgrid-website-thumbnail.svg",
    ogImageAlt: "FlipGrid Live interactive TikTok LIVE coordinate memory game on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "FlipGrid Live — Chat-Driven Memory Match",
    summary:
      "Real-time TikTok LIVE interactive memory match where chat types tile coordinates like A1 B3 on 4×4 or 6×6 grids with Symbols or Numbers, chat commands (!score, !top, !board), Bot Simulator, and a synced 715 × 760 LIVE Studio Overlay.",
    gameGenre: "Interactive Live Memory Game",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Interactive Games", path: "/interactive-games" },
      { name: "FlipGrid Live", path: "/interactive-games/flipgrid" },
    ],
  },
  "/interactive-games/introdrop": {
    canonicalPath: "/interactive-games/introdrop",
    title: "IntroDrop Live — Interactive TikTok LIVE Music Intro Quiz | The Missing Piece",
    description:
      "Host IntroDrop Live on TikTok LIVE! Drop 1s to 30s music intros, import Spotify/CSV tracklists, score live chat guesses with speed & podium bonuses, and broadcast on a synced 715 × 760 LIVE Studio Overlay.",
    keywords:
      "introdrop live, tiktok live music quiz, guess the song live game, heardle tiktok live, spotify csv music quiz, tiktok live studio overlay, the missing piece",
    ogImagePath: "/introdrop-website-thumbnail.svg",
    ogImageAlt: "IntroDrop Live interactive TikTok LIVE music intro quiz on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "IntroDrop Live — Music Intro Quiz",
    summary:
      "Real-time TikTok LIVE music intro quiz with 1s–30s clip drops, Heardle progressive mode, Spotify/CSV bulk tracklist importer, fuzzy chat matching with speed/podium/streak scoring, and a synced 715 × 760 LIVE Studio Overlay.",
    gameGenre: "Interactive Live Music Quiz",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Interactive Games", path: "/interactive-games" },
      { name: "IntroDrop Live", path: "/interactive-games/introdrop" },
    ],
  },
  "/interactive-games/multiworm": {
    canonicalPath: "/interactive-games/multiworm",
    title: "MultiWorm Live — Interactive TikTok LIVE Artillery Battle Royale | The Missing Piece",
    description:
      "Host MultiWorm Live on TikTok LIVE! Up to 60 chat viewers deploy worms on destructible terrain with !join, aim bazookas with angle and power commands, battle wind & craters, and broadcast on a synced 715 × 760 LIVE Studio Overlay.",
    keywords:
      "multiworm live, worms tiktok live game, tiktok live artillery battle royale, interactive chat game, destructible terrain stream game, tiktok live studio overlay, the missing piece",
    ogImagePath: "/multiworm-website-thumbnail.svg",
    ogImageAlt: "MultiWorm Live interactive TikTok LIVE destructible terrain artillery battle royale on The Missing Piece",
    robots: DEFAULT_ROBOTS,
    heading: "MultiWorm Live — Artillery Battle Royale",
    summary:
      "Real-time 60-player TikTok LIVE destructible-terrain artillery battle royale where chat types !join, left/right, and angle + power commands to blast rivals into the ocean on a synced 715 × 760 LIVE Studio Overlay.",
    gameGenre: "Interactive Live Artillery Battle Royale",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Interactive Games", path: "/interactive-games" },
      { name: "MultiWorm Live", path: "/interactive-games/multiworm" },
    ],
  },
  "/interactive-games/quizcity": {
    canonicalPath: "/interactive-games/quizcity",
    title: "Quiz City — 3D TikTok LIVE Trivia City-Builder | The Missing Piece",
    description:
      "Build a living 3D puzzle-piece city live in TikTok chat! Viewers answer 520+ trivia questions with A–D or text to snap interlocking 3D towers from cottages to golden megatall spires across 4 themes and synced LIVE Studio Overlays.",
    keywords:
      "quiz city, missing piece quiz city, 3d tiktok live trivia game, interactive city builder stream game, tiktok live quiz overlay, 3d puzzle skyline, the missing piece",
    ogImagePath: "/quizcity-website-thumbnail.svg",
    ogImageAlt: "Missing Piece: Quiz City 3D floating island skyline with colourful interlocking puzzle-piece skyscrapers, golden crown bonuses, and live trivia HUD",
    robots: DEFAULT_ROBOTS,
    heading: "Missing Piece: Quiz City — 3D Trivia City-Builder",
    summary:
      "Interactive 3D Three.js TikTok LIVE trivia city-builder where viewers answer A–D or text questions to claim plots and drop colourful interlocking puzzle-piece towers across 4 themes (Blueprint, Cyberpunk, Medieval, Space Colony) with 16:9, 9:16, and transparent chroma overlays.",
    gameGenre: "Interactive Live 3D Trivia City-Builder",
    isInteractive: true,
    inLanguages: ["en"],
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Interactive Games", path: "/interactive-games" },
      { name: "Quiz City", path: "/interactive-games/quizcity" },
    ],
  },
  "/about": {
    canonicalPath: "/about",
    title: "About The Missing Piece — Independent Puzzle Studio",
    description:
      "Learn about The Missing Piece (missingpiecepuzzles.fun), our UK-based puzzle studio building free daily word games, giant crosswords, and TikTok LIVE interactive games.",
    keywords:
      "about the missing piece, missingpiecepuzzles, indie word game studio, tiktok live games creator, daily crossword studio",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece independent word and livestream puzzle studio",
    robots: DEFAULT_ROBOTS,
    heading: "About The Missing Piece",
    summary:
      "The Missing Piece is an independent UK puzzle studio creating free browser word, crossword, and physics puzzles alongside real-time TikTok LIVE interactive games in 7 languages.",
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "About", path: "/about" },
    ],
  },
  "/contact": {
    canonicalPath: "/contact",
    title: "Contact Us | The Missing Piece",
    description:
      "Contact The Missing Piece team at admin@missingpiecepuzzles.fun for creator Stream Keys, TikTok LIVE overlay support, puzzle suggestions, or business enquiries.",
    keywords:
      "contact the missing piece, missingpiecepuzzles support, tiktok live stream key, puzzle game support email",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "Contact The Missing Piece support team",
    robots: DEFAULT_ROBOTS,
    heading: "Contact The Missing Piece",
    summary:
      "Reach The Missing Piece team by email at admin@missingpiecepuzzles.fun or telephone at +44-20-7946-0958 for Stream Keys, technical support, and business enquiries.",
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Contact", path: "/contact" },
    ],
  },
  "/terms": {
    canonicalPath: "/terms",
    title: "Terms of Service & Privacy Notice | The Missing Piece",
    description:
      "Read the Terms of Service, acceptable use guidelines, cloud-sync privacy notice, and intellectual property policy for The Missing Piece (missingpiecepuzzles.fun).",
    keywords:
      "the missing piece terms of service, privacy notice, missingpiecepuzzles legal, cookie policy",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece Terms of Service and Privacy Notice",
    robots: DEFAULT_ROBOTS,
    heading: "Terms of Service & Privacy Notice",
    summary:
      "Terms of Service, acceptable use rules, account privacy details, and legal contact information for The Missing Piece.",
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Terms & Privacy", path: "/terms" },
    ],
  },
};

const ALIAS_TO_CANONICAL: Record<string, string> = {
  "/interactive-games/squaredint": "/interactive-games/squared",
  "/interactive-games/destackint": "/interactive-games/destack",
  "/interactive-games/mpsearchint": "/interactive-games/mpsearch",
  "/interactive-games/wbr": "/interactive-games/short-fuse",
  "/interactive-games/grandwheelint": "/interactive-games/grandwheel",
  "/interactive-games/feudint": "/interactive-games/feud",
  "/interactive-games/pointlessint": "/interactive-games/pointless",
  "/interactive-games/flipgridint": "/interactive-games/flipgrid",
  "/crossjig/daymo": "/solo-games/crossjig/daymo",
};

export function normalizePathname(rawPath: string): string {
  const clean = (rawPath || "/").split("?")[0].split("#")[0].replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

export function isKnownSiteRoute(rawPath: string): boolean {
  const normalized = normalizePathname(rawPath);
  if (normalized === "/popup" || normalized === "/popup/overlay") {
    return true;
  }
  if (
    normalized === "/cakeping" ||
    /^\/cakeping\/submit\/[A-Za-z0-9_-]{8,64}$/.test(normalized)
  ) {
    return true;
  }
  if (normalized === "/ttlu" || normalized === "/chat") {
    return true;
  }
  if (normalized.endsWith("/overlay")) {
    const basePath = normalized.slice(0, -"/overlay".length);
    const canonicalBase = ALIAS_TO_CANONICAL[basePath] || basePath;
    const parentMeta = SEO_ROUTES[canonicalBase];
    return Boolean(parentMeta && parentMeta.isInteractive);
  }
  const mappedPath = ALIAS_TO_CANONICAL[normalized] || normalized;
  return Boolean(SEO_ROUTES[mappedPath]);
}

export function resolveSeoForPath(rawPath: string, origin = SITE_ORIGIN): RouteSeoMeta {
  const normalized = normalizePathname(rawPath);
  void origin;

  // Unlisted CakePing Discord birthday bot & admin console route (noindex, no site links)
  if (
    normalized === "/cakeping" ||
    /^\/cakeping\/submit\/[A-Za-z0-9_-]{8,64}$/.test(normalized)
  ) {
    return {
      canonicalPath: normalized,
      title: "CakePing — Discord Birthday Bot & Admin Console",
      description:
        "Discord birthday bot and admin console with timezone-aware notifications, bulk member date collation, slash command management, and member intake forms.",
      keywords: "cakeping, discord birthday bot, birthday scheduler, admin console",
      ogImagePath: DEFAULT_OG_IMAGE_PATH,
      ogImageAlt: "CakePing Discord Birthday Bot & Admin Console",
      robots: "noindex, nofollow",
      heading: "CakePing — Discord Birthday Bot & Admin Console",
      summary:
        "Timezone-aware Discord birthday scheduler, bulk date collation, and member intake console.",
      breadcrumbs: [],
    };
  }

  // Unlisted TikTok Team Level-Up Discord Bot Studio route (noindex, no site links)
  if (normalized === "/ttlu") {
    return {
      canonicalPath: normalized,
      title: "TikTok Team Level-Up Discord Bot Studio",
      description:
        "Real-time TikTok Live Team Membership Level-Up detector and customizable Discord Bot alert studio.",
      keywords: "tiktok team level up, discord bot studio, tiktok live alerts",
      ogImagePath: DEFAULT_OG_IMAGE_PATH,
      ogImageAlt: "TikTok Team Level-Up Discord Bot Studio",
      robots: "noindex, nofollow",
      heading: "TikTok Team Level-Up Discord Bot Studio",
      summary:
        "Real-time TikTok Live Team Membership Level-Up detector and customizable Discord Bot alert studio.",
      breadcrumbs: [],
    };
  }

  // Unlisted TikTok LIVE Chat Viewer route (noindex, no site links)
  if (normalized === "/chat") {
    return {
      canonicalPath: normalized,
      title: "TikTok Live Chat Viewer",
      description:
        "Connect to and view a TikTok LIVE chat stream in real time with filtering, search, and message pinning.",
      keywords: "tiktok live chat viewer, live chat monitor",
      ogImagePath: DEFAULT_OG_IMAGE_PATH,
      ogImageAlt: "TikTok Live Chat Viewer",
      robots: "noindex, nofollow",
      heading: "TikTok Live Chat Viewer",
      summary:
        "Real-time TikTok LIVE chat, gifts, and likes viewer with search, filtering, and message pinning.",
      breadcrumbs: [],
    };
  }

  // Unlisted Keypop live-stream chat keyword overlay route (noindex, no site links)
  if (normalized === "/popup" || normalized === "/popup/overlay") {
    return {
      canonicalPath: normalized,
      title: "Keypop — Live Stream Chat Keyword Overlay",
      description:
        "Transparent live-streaming overlay that connects directly to chat, detects keywords and combinations, and renders animated kinetic pop-ups.",
      keywords: "keypop, live stream keyword overlay, transparent browser source",
      ogImagePath: DEFAULT_OG_IMAGE_PATH,
      ogImageAlt: "Keypop Live Stream Chat Keyword Overlay",
      robots: "noindex, nofollow",
      heading: "Keypop — Live Stream Chat Keyword Overlay",
      summary:
        "Transparent live-streaming keyword overlay with customizable kinetic typography styles.",
      breadcrumbs: [],
    };
  }

  // Handle transparent /overlay browser-source URLs (must be noindex)
  if (normalized.endsWith("/overlay")) {
    const basePath = normalized.slice(0, -"/overlay".length) || "/interactive-games";
    const canonicalBase = ALIAS_TO_CANONICAL[basePath] || basePath;
    const parentMeta = SEO_ROUTES[canonicalBase];
    if (parentMeta && parentMeta.isInteractive) {
      return {
        ...parentMeta,
        canonicalPath: `${canonicalBase}/overlay`,
        title: `${parentMeta.heading.split("—")[0].trim()} Overlay | The Missing Piece`,
        description: `Transparent TikTok LIVE Studio and OBS browser-source overlay for ${parentMeta.heading}.`,
        robots: "noindex, nofollow",
        breadcrumbs: [
          ...parentMeta.breadcrumbs,
          { name: "LIVE Overlay", path: `${canonicalBase}/overlay` },
        ],
      };
    }
  }

  const mappedPath = ALIAS_TO_CANONICAL[normalized] || normalized;
  if (SEO_ROUTES[mappedPath]) {
    return SEO_ROUTES[mappedPath];
  }

  return {
    canonicalPath: "/404",
    title: "404 — Page Not Found | The Missing Piece",
    description:
      "The requested page could not be found on The Missing Piece. Explore our free solo word puzzles and TikTok LIVE interactive games.",
    keywords: "404, page not found, the missing piece",
    ogImagePath: DEFAULT_OG_IMAGE_PATH,
    ogImageAlt: "The Missing Piece — Page Not Found",
    robots: "noindex, nofollow",
    heading: "404 — Missing Piece Not Found",
    summary:
      "The requested page does not exist on missingpiecepuzzles.fun. Use the navigation links below to return to our games.",
    breadcrumbs: [{ name: "Home", path: "/" }],
  };
}

export function buildStructuredData(meta: RouteSeoMeta, origin = SITE_ORIGIN): Record<string, unknown> {
  const canonicalUrl = `${origin}${meta.canonicalPath}`;
  const imageUrl = `${origin}${meta.ogImagePath}`;

  const graph: Array<Record<string, unknown>> = [
    {
      "@type": "Organization",
      "@id": `${origin}/#organization`,
      name: SITE_NAME,
      url: origin,
      email: ORGANIZATION_EMAIL,
      telephone: ORGANIZATION_TELEPHONE,
      address: ORGANIZATION_ADDRESS,
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: ORGANIZATION_EMAIL,
        telephone: ORGANIZATION_TELEPHONE,
        url: `${origin}/contact`,
        availableLanguage: ["English"],
      },
      logo: {
        "@type": "ImageObject",
        url: `${origin}/brand-logo.png`,
      },
      sameAs: [TIKTOK_OFFICIAL_URL, "https://thegorillashack.co.uk/"],
    },
    {
      "@type": "WebSite",
      "@id": `${origin}/#website`,
      name: SITE_NAME,
      url: origin,
      publisher: { "@id": `${origin}/#organization` },
      description:
        "Free TikTok LIVE interactive word and drawing games plus 20+ free daily solo word, crossword, physics, and puzzle games.",
      inLanguage: ALL_7_LANGUAGES,
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: meta.breadcrumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${origin}${crumb.path}`,
      })),
    },
  ];

  if (meta.canonicalPath === "/") {
    graph.push({
      "@type": "WebApplication",
      name: "The Missing Piece — TikTok Interactive & Word Games",
      url: origin,
      applicationCategory: "GameApplication",
      operatingSystem: "All",
      browserRequirements: "Requires JavaScript",
      description: meta.description,
      image: imageUrl,
      inLanguage: ALL_7_LANGUAGES,
      publisher: { "@id": `${origin}/#organization` },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    });
    graph.push({
      "@type": "ItemList",
      name: "TikTok Interactive Games & Daily Word Games",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Word Hunt Extreme (TikTok LIVE)", url: `${origin}/interactive-games/mpwh` },
        { "@type": "ListItem", position: 2, name: "Crowdle — Crowd Wordle (TikTok LIVE)", url: `${origin}/interactive-games/crowdle` },
        { "@type": "ListItem", position: 3, name: "InkStream — Draw & Guess (TikTok LIVE)", url: `${origin}/interactive-games/inkstream` },
        { "@type": "ListItem", position: 4, name: "Squared Interactive (TikTok LIVE)", url: `${origin}/interactive-games/squared` },
        { "@type": "ListItem", position: 5, name: "Lexi Tiles (TikTok LIVE)", url: `${origin}/interactive-games/lexi` },
        { "@type": "ListItem", position: 6, name: "Colossal Co-Op Multiplayer Crossword", url: `${origin}/solo-games/colossal-coop` },
        { "@type": "ListItem", position: 7, name: "MP Colossal 200x200 Crossword", url: `${origin}/solo-games/mpcolossal` },
        { "@type": "ListItem", position: 8, name: "Strata 3D Physics Anagrams", url: `${origin}/solo-games/strata` },
        { "@type": "ListItem", position: 9, name: "Squared Daily Word Grid", url: `${origin}/solo-games/squared` },
        { "@type": "ListItem", position: 10, name: "Unolingo 26-Letter Crossword", url: `${origin}/solo-games/unolingo` },
      ],
    });
  } else if (meta.canonicalPath === "/about") {
    graph.push({
      "@type": "AboutPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      about: { "@id": `${origin}/#organization` },
    });
  } else if (meta.canonicalPath === "/contact") {
    graph.push({
      "@type": "ContactPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      mainEntity: { "@id": `${origin}/#organization` },
    });
  } else if (meta.canonicalPath === "/terms") {
    graph.push({
      "@type": "WebPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      publisher: { "@id": `${origin}/#organization` },
    });
  } else if (meta.canonicalPath === "/interactive-games") {
    graph.push({
      "@type": "CollectionPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      mainEntity: {
        "@type": "ItemList",
        name: "TikTok LIVE Interactive Word & Chat Games",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "WiKirecTangled Live", url: `${origin}/interactive-games/wikirec` },
          { "@type": "ListItem", position: 2, name: "WikiContexto Live", url: `${origin}/interactive-games/wikicon` },
          { "@type": "ListItem", position: 3, name: "Squared Interactive", url: `${origin}/interactive-games/squared` },
          { "@type": "ListItem", position: 4, name: "Lexi Tiles", url: `${origin}/interactive-games/lexi` },
          { "@type": "ListItem", position: 5, name: "DeStack Interactive", url: `${origin}/interactive-games/destack` },
          { "@type": "ListItem", position: 6, name: "Crowdle", url: `${origin}/interactive-games/crowdle` },
          { "@type": "ListItem", position: 7, name: "MP Search Interactive", url: `${origin}/interactive-games/mpsearch` },
          { "@type": "ListItem", position: 8, name: "InkStream", url: `${origin}/interactive-games/inkstream` },
          { "@type": "ListItem", position: 9, name: "Word Hunt Extreme", url: `${origin}/interactive-games/mpwh` },
          { "@type": "ListItem", position: 10, name: "Short Fuse", url: `${origin}/interactive-games/short-fuse` },
          { "@type": "ListItem", position: 11, name: "Tug of Words", url: `${origin}/interactive-games/tow` },
          { "@type": "ListItem", position: 12, name: "Grand Wheel Live", url: `${origin}/interactive-games/grandwheel` },
          { "@type": "ListItem", position: 13, name: "Feud Live", url: `${origin}/interactive-games/feud` },
          { "@type": "ListItem", position: 14, name: "Pointless Live", url: `${origin}/interactive-games/pointless` },
          { "@type": "ListItem", position: 15, name: "FlipGrid Live", url: `${origin}/interactive-games/flipgrid` },
          { "@type": "ListItem", position: 16, name: "IntroDrop Live", url: `${origin}/interactive-games/introdrop` },
          { "@type": "ListItem", position: 17, name: "MultiWorm Live", url: `${origin}/interactive-games/multiworm` },
          { "@type": "ListItem", position: 18, name: "Quiz City", url: `${origin}/interactive-games/quizcity` },
        ],
      },
    });
  } else if (meta.canonicalPath === "/solo-games") {
    graph.push({
      "@type": "CollectionPage",
      name: meta.title,
      url: canonicalUrl,
      description: meta.description,
      mainEntity: {
        "@type": "ItemList",
        name: "Free Solo Word & Crossword Browser Games",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Colossal Co-Op Multiplayer Crossword", url: `${origin}/solo-games/colossal-coop` },
          { "@type": "ListItem", position: 2, name: "MP Colossal 200x200 Crossword", url: `${origin}/solo-games/mpcolossal` },
          { "@type": "ListItem", position: 3, name: "Missing Rebus", url: `${origin}/solo-games/rebus` },
          { "@type": "ListItem", position: 4, name: "Squared Word Grid", url: `${origin}/solo-games/squared` },
          { "@type": "ListItem", position: 5, name: "Thematix Word Association", url: `${origin}/solo-games/thematix` },
          { "@type": "ListItem", position: 6, name: "DeStack 3D Word Tower", url: `${origin}/solo-games/destack` },
          { "@type": "ListItem", position: 7, name: "Unolingo 26-Letter Crossword", url: `${origin}/solo-games/unolingo` },
          { "@type": "ListItem", position: 8, name: "WiKirecTangled Solo", url: `${origin}/solo-games/wikirec` },
          { "@type": "ListItem", position: 9, name: "WikiContexto Solo", url: `${origin}/solo-games/wikicon` },
          { "@type": "ListItem", position: 10, name: "MP Search Word Search", url: `${origin}/solo-games/mpsearch` },
          { "@type": "ListItem", position: 11, name: "MP Difference", url: `${origin}/solo-games/mpdifference` },
          { "@type": "ListItem", position: 12, name: "TEKSCOdle", url: `${origin}/solo-games/tekscodle` },
          { "@type": "ListItem", position: 13, name: "Word Hunt", url: `${origin}/solo-games/wordhunt` },
          { "@type": "ListItem", position: 14, name: "Going Deep", url: `${origin}/solo-games/goingdeep` },
          { "@type": "ListItem", position: 15, name: "WORDLOCK", url: `${origin}/solo-games/wordlock` },
          { "@type": "ListItem", position: 16, name: "CrossJig", url: `${origin}/solo-games/crossjig` },
          { "@type": "ListItem", position: 17, name: "Grand Wheel", url: `${origin}/solo-games/grandwheel` },
          { "@type": "ListItem", position: 18, name: "LexiCube", url: `${origin}/solo-games/lexicube` },
          { "@type": "ListItem", position: 19, name: "Grand Tier", url: `${origin}/solo-games/grandtier` },
          { "@type": "ListItem", position: 20, name: "Strata 3D Physics Anagrams", url: `${origin}/solo-games/strata` },
          { "@type": "ListItem", position: 21, name: "Feud Solo", url: `${origin}/solo-games/feud` },
          { "@type": "ListItem", position: 22, name: "Pointless Solo", url: `${origin}/solo-games/pointless` },
          { "@type": "ListItem", position: 23, name: "FlipGrid Solo", url: `${origin}/solo-games/flipgrid` },
          { "@type": "ListItem", position: 24, name: "IntroDrop Solo", url: `${origin}/solo-games/introdrop` },
        ],
      },
    });
  } else if (meta.gameGenre) {
    graph.push({
      "@type": "VideoGame",
      name: meta.heading,
      url: canonicalUrl,
      description: meta.description,
      genre: meta.gameGenre,
      gamePlatform: ["Web Browser", "Desktop", "Mobile Web", ...(meta.isInteractive ? ["TikTok LIVE Studio", "OBS Studio"] : [])],
      applicationCategory: "Game",
      operatingSystem: "Any",
      playMode: meta.isInteractive ? ["MultiPlayer", "CoOp", "SinglePlayer"] : "SinglePlayer",
      inLanguage: meta.inLanguages || ["en"],
      image: imageUrl,
      publisher: { "@id": `${origin}/#organization` },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
    });
  }

  if (meta.faqs && meta.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: meta.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function renderSeoHeadHtml(rawPath: string, origin = SITE_ORIGIN): string {
  const meta = resolveSeoForPath(rawPath, origin);
  const canonicalUrl = `${origin}${meta.canonicalPath}`;
  const ogImageUrl = `${origin}${meta.ogImagePath}`;
  const jsonLdStr = JSON.stringify(buildStructuredData(meta, origin)).replace(/</g, "\\u003c");

  return [
    `<meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`,
    `<title>${escapeHtmlText(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />`,
    `<meta name="theme-color" content="#160524" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="sitemap" type="application/xml" title="Sitemap" href="${origin}/sitemap.xml" />`,
    `<link rel="alternate" type="text/plain" title="LLM Discovery Guide" href="${origin}/llms.txt" />`,
    `<link rel="alternate" type="text/markdown" title="Markdown Alternate" href="${origin}/index.md" />`,
    `<link rel="describedby" type="application/json" title="MCP Server Card" href="${origin}/.well-known/mcp/server-card.json" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<meta property="og:image:width" content="1472" />`,
    `<meta property="og:image:height" content="640" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(meta.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<script id="mp-route-jsonld" type="application/ld+json">${jsonLdStr}</script>`,
  ].join("\n    ");
}

export function renderSeoNoscriptHtml(rawPath: string, origin = SITE_ORIGIN): string {
  const meta = resolveSeoForPath(rawPath, origin);
  return `<main class="min-h-screen bg-[#160524] text-[#F5F3F7] p-8 font-sans">
          <h1>${escapeHtmlText(meta.heading)}</h1>
          <p>${escapeHtmlText(meta.summary)}</p>
          <nav aria-label="Primary site navigation">
            <ul>
              <li><a href="${origin}/interactive-games">TikTok LIVE Interactive Games</a></li>
              <li><a href="${origin}/interactive-games/mpwh">Word Hunt Extreme — TikTok LIVE Word Ladder</a></li>
              <li><a href="${origin}/interactive-games/crowdle">Crowdle — TikTok LIVE Crowd Wordle</a></li>
              <li><a href="${origin}/interactive-games/inkstream">InkStream — TikTok LIVE Draw &amp; Guess</a></li>
              <li><a href="${origin}/solo-games">Solo Word &amp; Crossword Games Hub</a></li>
              <li><a href="${origin}/solo-games/colossal-coop">Colossal Co-Op — 30-Player Giant Crossword</a></li>
              <li><a href="${origin}/solo-games/mpcolossal">MP Colossal — 200x200 Giant Crossword Atlas</a></li>
              <li><a href="${origin}/solo-games/strata">Strata — 3D Layered Physics Anagrams</a></li>
              <li><a href="${origin}/solo-games/squared">Squared — Daily Word Grid</a></li>
              <li><a href="${origin}/solo-games/unolingo">Unolingo — 26-Letter Crossword</a></li>
            </ul>
          </nav>
          <footer>
            <nav aria-label="Company and legal">
              <a href="${origin}/about">About The Missing Piece</a> |
              <a href="${origin}/contact">Contact Us</a> |
              <a href="${origin}/terms">Terms of Service &amp; Privacy</a>
            </nav>
            <address>
              <a href="mailto:${ORGANIZATION_EMAIL}">${ORGANIZATION_EMAIL}</a> |
              <a href="tel:${ORGANIZATION_TELEPHONE.replace(/[^+\d]/g, "")}">${ORGANIZATION_TELEPHONE}</a> |
              ${ORGANIZATION_LOCATION_LABEL}
            </address>
          </footer>
        </main>`;
}

export interface CatalogGameSummary {
  path: string;
  url: string;
  name: string;
  description: string;
  category: "interactive" | "solo";
  genre: string;
  languages: string[];
}

export function getCatalogGames(
  category: "all" | "interactive" | "solo" = "all",
  origin = SITE_ORIGIN,
): CatalogGameSummary[] {
  const results: CatalogGameSummary[] = [];
  for (const [routePath, meta] of Object.entries(SEO_ROUTES)) {
    if (!meta.gameGenre) continue;
    const itemCategory: "interactive" | "solo" | null = meta.isInteractive
      ? "interactive"
      : meta.isSolo
        ? "solo"
        : null;
    if (!itemCategory) continue;
    if (category !== "all" && itemCategory !== category) continue;
    results.push({
      path: routePath,
      url: `${origin}${routePath}`,
      name: meta.heading,
      description: meta.summary,
      category: itemCategory,
      genre: meta.gameGenre,
      languages: meta.inLanguages || ["en"],
    });
  }
  return results;
}

export function renderMarkdownForPath(
  rawPath: string,
  origin = SITE_ORIGIN,
): { status: number; markdown: string } {
  const normalized = normalizePathname(rawPath);
  const effectivePath =
    normalized === "/index.md"
      ? "/"
      : normalized.endsWith(".md")
        ? normalized.slice(0, -3) || "/"
        : normalized;

  if (!isKnownSiteRoute(effectivePath)) {
    const safeDisplayPath = normalized.replace(/[`\r\n]/g, "").slice(0, 120);
    return {
      status: 404,
      markdown: [
        `# 404 — Page Not Found`,
        ``,
        `The requested resource \`${safeDisplayPath}\` was not found on ${SITE_NAME}.`,
        ``,
        `## Available Resources`,
        `- [Home](${origin}/)`,
        `- [TikTok Interactive Games](${origin}/interactive-games)`,
        `- [Solo Word & Puzzle Games](${origin}/solo-games)`,
        `- [About](${origin}/about)`,
        `- [Contact](${origin}/contact)`,
        `- [Terms & Privacy](${origin}/terms)`,
        `- [LLM Discovery Guide](${origin}/llms.txt)`,
        ``,
      ].join("\n"),
    };
  }

  const meta = resolveSeoForPath(effectivePath, origin);
  const canonicalUrl = `${origin}${meta.canonicalPath}`;

  if (effectivePath === "/") {
    const interactiveGames = getCatalogGames("interactive", origin);
    const soloGames = getCatalogGames("solo", origin);
    return {
      status: 200,
      markdown: [
        `# ${SITE_NAME}`,
        ``,
        `> ${meta.description}`,
        ``,
        `- **Canonical URL**: ${origin}/`,
        `- **Publisher**: ${SITE_NAME} (${ORGANIZATION_LOCATION_LABEL})`,
        `- **Email**: [${ORGANIZATION_EMAIL}](mailto:${ORGANIZATION_EMAIL})`,
        `- **Telephone**: [${ORGANIZATION_TELEPHONE}](tel:${ORGANIZATION_TELEPHONE.replace(/[^+\d]/g, "")})`,
        `- **LLM Guide**: ${origin}/llms.txt`,
        `- **MCP Server Card**: ${origin}/.well-known/mcp/server-card.json`,
        ``,
        `## Core Pages`,
        `- [TikTok Interactive Games](${origin}/interactive-games) — ${interactiveGames.length} real-time livestream chat games`,
        `- [Solo & Co-Op Puzzle Games](${origin}/solo-games) — ${soloGames.length} free browser word, crossword & physics puzzles`,
        `- [All Interactive Overlays](${origin}/interactive-games/overlays) — Transparent TikTok LIVE Studio & OBS sources`,
        `- [About The Missing Piece](${origin}/about)`,
        `- [Contact Us](${origin}/contact)`,
        `- [Terms of Service & Privacy](${origin}/terms)`,
        ``,
        `## TikTok LIVE Interactive Games (${interactiveGames.length})`,
        ...interactiveGames.map((g) => `- [${g.name}](${g.url}): ${g.description}`),
        ``,
        `## Solo & Co-Op Word Games (${soloGames.length})`,
        ...soloGames.map((g) => `- [${g.name}](${g.url}): ${g.description}`),
        ``,
        `## Supported Word Game Languages`,
        `English (\`en\`), Spanish (\`es\`), French (\`fr\`), German (\`de\`), Italian (\`it\`), Portuguese (\`pt\`), and Filipino / Tagalog (\`tl\`).`,
        ``,
      ].join("\n"),
    };
  }

  const lines: string[] = [
    `# ${meta.heading}`,
    ``,
    `> ${meta.description}`,
    ``,
    `- **URL**: ${canonicalUrl}`,
    `- **Site**: ${SITE_NAME} (${origin}/)`,
    `- **Contact**: [${ORGANIZATION_EMAIL}](mailto:${ORGANIZATION_EMAIL}) | ${ORGANIZATION_TELEPHONE} | ${ORGANIZATION_LOCATION_LABEL}`,
    ``,
    meta.summary,
    ``,
  ];

  if (effectivePath === "/interactive-games") {
    const games = getCatalogGames("interactive", origin);
    lines.push(`## Interactive Games (${games.length})`, "");
    for (const g of games) {
      lines.push(`- [${g.name}](${g.url}): ${g.description}`);
    }
    lines.push("");
  } else if (effectivePath === "/solo-games") {
    const games = getCatalogGames("solo", origin);
    lines.push(`## Solo & Co-Op Games (${games.length})`, "");
    for (const g of games) {
      lines.push(`- [${g.name}](${g.url}): ${g.description}`);
    }
    lines.push("");
  } else if (effectivePath === "/about") {
    lines.push(
      `## Studio Overview`,
      `The Missing Piece is an independent UK puzzle studio creating free browser word games, giant crosswords, and real-time TikTok LIVE interactive games. Independent of TikTok.`,
      ``,
      `## Key Links`,
      `- [TikTok Interactive Games](${origin}/interactive-games)`,
      `- [Solo Games Hub](${origin}/solo-games)`,
      `- [Contact Us](${origin}/contact)`,
      `- [Terms of Service & Privacy](${origin}/terms)`,
      ``,
    );
  } else if (effectivePath === "/contact") {
    lines.push(
      `## Direct Contact`,
      `- **Email**: [${ORGANIZATION_EMAIL}](mailto:${ORGANIZATION_EMAIL})`,
      `- **Telephone**: [${ORGANIZATION_TELEPHONE}](tel:${ORGANIZATION_TELEPHONE.replace(/[^+\d]/g, "")})`,
      `- **Location**: ${ORGANIZATION_LOCATION_LABEL}`,
      `- **TikTok**: ${TIKTOK_OFFICIAL_URL}`,
      ``,
    );
  } else if (effectivePath === "/terms") {
    lines.push(
      `## Summary of Terms & Privacy`,
      `1. **Independent Platform**: The Missing Piece is independent of TikTok, ByteDance, and OBS Project.`,
      `2. **Acceptable Use**: Players and streamers must use co-op chats, overlays, and leaderboards respectfully.`,
      `3. **Accounts & Privacy**: Optional sign-in stores only profile, optional linked TikTok handle, cosmetics, and puzzle progress for cloud sync. Email ${ORGANIZATION_EMAIL} for data deletion requests.`,
      `4. **Content Signals**: Automated agents must respect the \`Content-Signal\` directives in \`${origin}/robots.txt\`.`,
      ``,
    );
  } else if (meta.gameGenre) {
    lines.push(
      `## Game Details`,
      `- **Genre**: ${meta.gameGenre}`,
      `- **Languages**: ${(meta.inLanguages || ["en"]).join(", ")}`,
      `- **Category**: ${meta.isInteractive ? "TikTok LIVE Interactive" : "Solo / Co-Op Browser Game"}`,
      ``,
    );
  }

  return { status: 200, markdown: lines.join("\n") };
}
