export type PuzzleCategory =
  | 'Phrases'
  | 'Movies & TV'
  | 'Food & Drink'
  | 'Places'
  | 'Things'
  | 'Music & Songs'
  | 'Fun & Games'
  | 'People & Icons';

export const PUZZLE_CATEGORIES: PuzzleCategory[] = [
  'Phrases',
  'Movies & TV',
  'Food & Drink',
  'Places',
  'Things',
  'Music & Songs',
  'Fun & Games',
  'People & Icons',
];

export interface PuzzleItem {
  id: string;
  category: string;
  phrase: string;
}

const RAW_PUZZLES: Record<PuzzleCategory, readonly string[]> = {
  Phrases: [
    'A PENNY FOR YOUR THOUGHTS',
    'ONCE IN A BLUE MOON',
    'BREAK A LEG TONIGHT',
    'BETTER LATE THAN NEVER',
    'THE BEST OF BOTH WORLDS',
    'ACTIONS SPEAK LOUDER THAN WORDS',
    'EVERY CLOUD HAS A SILVER LINING',
    'PIECE OF CAKE',
    'KEEP YOUR CHIN UP',
    'STRIKE WHILE THE IRON IS HOT',
    'BITE OFF MORE THAN YOU CAN CHEW',
    'BURN THE MIDNIGHT OIL',
    'CAUGHT RED HANDED',
    'COST AN ARM AND A LEG',
    'CRY OVER SPILT MILK',
    'CURIOSITY KILLED THE CAT',
    'CUT TO THE CHASE',
    'DONT COUNT YOUR CHICKENS',
    'EASY COME EASY GO',
    'ELEPHANT IN THE ROOM',
    'FEELING UNDER THE WEATHER',
    'FIT AS A FIDDLE',
    'GET OUT OF HAND',
    'GIVE THE BENEFIT OF THE DOUBT',
    'GO THE EXTRA MILE',
    'HANG IN THERE',
    'HIT THE NAIL ON THE HEAD',
    'HIT THE SACK EARLY',
    'IN THE HEAT OF THE MOMENT',
    'IN THE NICK OF TIME',
    'IT TAKES TWO TO TANGO',
    'JUMP ON THE BANDWAGON',
    'KEEP AN EYE ON THE BALL',
    'KILL TWO BIRDS WITH ONE STONE',
    'LEAVE NO STONE UNTURNED',
    'LET THE CAT OUT OF THE BAG',
    'MAKE A LONG STORY SHORT',
    'MISS THE BOAT',
    'NO PAIN NO GAIN',
    'NOT MY CUP OF TEA',
    'OFF THE TOP OF MY HEAD',
    'ON CLOUD NINE',
    'ON THE SAME PAGE',
    'OUT OF THE BLUE',
    'OVER THE MOON',
    'PULL YOURSELF TOGETHER',
    'PUT ALL YOUR EGGS IN ONE BASKET',
    'RAINING CATS AND DOGS',
    'READ BETWEEN THE LINES',
    'RING A BELL',
    'ROME WAS NOT BUILT IN A DAY',
    'RULE OF THUMB',
    'SAVED BY THE BELL',
    'SEE EYE TO EYE',
    'SIT ON THE FENCE',
    'SPEAK OF THE DEVIL',
    'SPILL THE BEANS',
    'STEAL SOMEONES THUNDER',
    'TAKE IT WITH A PINCH OF SALT',
    'THE BALL IS IN YOUR COURT',
    'THE EARLY BIRD CATCHES THE WORM',
    'THE LAST STRAW',
    'THE WHOLE NINE YARDS',
    'THROUGH THICK AND THIN',
    'TIME FLIES WHEN HAVING FUN',
    'TIP OF THE ICEBERG',
    'TURN OVER A NEW LEAF',
    'UP IN THE AIR',
    'WEAR YOUR HEART ON YOUR SLEEVE',
    'WHEN PIGS FLY',
    'WILD GOOSE CHASE',
    'WRAP YOUR HEAD AROUND IT',
    'YOU CANNOT JUDGE A BOOK BY ITS COVER',
    'BOB IS YOUR UNCLE',
    'KEEP CALM AND CARRY ON',
  ],

  'Movies & TV': [
    'BACK TO THE FUTURE',
    'THE GREAT BRITISH BAKE OFF',
    'JURASSIC PARK',
    'STRANGER THINGS',
    'THE WIZARD OF OZ',
    'DOCTOR WHO',
    'SPIRITED AWAY',
    'THE LORD OF THE RINGS',
    'GAME OF THRONES',
    'THE SHAWSHANK REDEMPTION',
    'RAIDERS OF THE LOST ARK',
    'THE EMPIRE STRIKES BACK',
    'THE PRINCESS BRIDE',
    'GROUNDHOG DAY',
    'THE TRUMAN SHOW',
    'TOY STORY',
    'FINDING NEMO',
    'THE LION KING',
    'BEAUTY AND THE BEAST',
    'MARY POPPINS',
    'PADDINGTON IN PERU',
    'WALLACE AND GROMIT',
    'SHAUN OF THE DEAD',
    'HOT FUZZ',
    'LOVE ACTUALLY',
    'NOTTING HILL',
    'FOUR WEDDINGS AND A FUNERAL',
    'BRIDGET JONES DIARY',
    'DOWNTON ABBEY',
    'PEAKY BLINDERS',
    'SHERLOCK HOLMES',
    'ONLY FOOLS AND HORSES',
    'FAWLTY TOWERS',
    'BLACKADDER GOES FORTH',
    'TASKMASTER',
    'STRICTLY COME DANCING',
    'THE TRAITORS',
    'LINE OF DUTY',
    'CORONATION STREET',
    'THE CROWN',
    'TED LASSO',
    'BREAKING BAD',
    'THE OFFICE',
    'PARKS AND RECREATION',
    'BROOKLYN NINE NINE',
    'THE SIMPSONS',
    'FRIENDS',
    'SEINFELD',
    'THE MANDALORIAN',
    'STAR TREK THE NEXT GENERATION',
    'THE MATRIX',
    'INCEPTION',
    'INTERSTELLAR',
    'THE DARK KNIGHT',
    'SPIDER MAN INTO THE SPIDER VERSE',
    'GUARDIANS OF THE GALAXY',
    'PIRATES OF THE CARIBBEAN',
    'GHOSTBUSTERS',
    'HOME ALONE',
    'FERRIS BUELLERS DAY OFF',
    'THE BREAKFAST CLUB',
    'ETERNAL SUNSHINE OF THE SPOTLESS MIND',
    'THE GRAND BUDAPEST HOTEL',
    'KNIVES OUT',
    'PARASITE',
    'EVERYTHING EVERYWHERE ALL AT ONCE',
    'CASABLANCA',
    'SINGIN IN THE RAIN',
    'JAWS',
    'TITANIC',
  ],

  'Food & Drink': [
    'FISH AND CHIPS WITH MUSHY PEAS',
    'STRAWBERRIES AND FRESH CREAM',
    'CARAMEL MACCHIATO',
    'SOURDOUGH AVOCADO TOAST',
    'STICKY TOFFEE PUDDING',
    'WOOD FIRED MARGHERITA PIZZA',
    'CINNAMON SWIRL PANCAKES',
    'EARL GREY AFTERNOON TEA',
    'SPICY MANGO CHUTNEY',
    'FULL ENGLISH BREAKFAST',
    'BANGERS AND MASH WITH GRAVY',
    'SHEPHERDS PIE',
    'COTTAGE PIE',
    'SUNDAY ROAST WITH YORKSHIRE PUDDING',
    'CORNISH PASTY',
    'SCOTCH EGG',
    'SAUSAGE ROLL',
    'BEANS ON BUTTERED TOAST',
    'CRUMPETS WITH MELTED BUTTER',
    'VICTORIA SPONGE CAKE',
    'LEMON DRIZZLE LOAF',
    'ETON MESS',
    'BANOFFEE PIE',
    'APPLE CRUMBLE AND CUSTARD',
    'CHOCOLATE FUDGE BROWNIE',
    'SALTED CARAMEL CHEESECAKE',
    'TIRAMISU',
    'BELGIAN WAFFLES WITH MAPLE SYRUP',
    'BLUEBERRY MUFFIN',
    'ALMOND CROISSANT',
    'PAIN AU CHOCOLAT',
    'CREME BRULEE',
    'CHICKEN TIKKA MASALA',
    'GARLIC NAAN BREAD',
    'VEGETABLE SAMOSAS',
    'PAD THAI NOODLES',
    'TONKOTSU RAMEN BOWL',
    'SALMON AVOCADO SUSHI ROLL',
    'CRISPY PEKING DUCK PANCAKES',
    'DIM SUM DUMPLINGS',
    'SPAGHETTI CARBONARA',
    'BEEF LASAGNE',
    'WILD MUSHROOM RISOTTO',
    'CAPRESE SALAD WITH BASIL',
    'GARLIC BUTTER PRAWNS',
    'CHICKEN CAESAR SALAD',
    'FRENCH ONION SOUP',
    'TOMATO AND BASIL SOUP',
    'CHEESE AND ONION TOASTIE',
    'PULLED PORK BRIOCHE BURGER',
    'LOADED NACHOS WITH GUACAMOLE',
    'BEEF TACOS WITH LIME SALSA',
    'FALAFEL WRAP WITH HUMMUS',
    'HALLOUMI FRIES',
    'SWEET POTATO WEDGES',
    'TRUFFLE PARMESAN FRIES',
    'ICED MATCHA LATTE',
    'FLAT WHITE ESPRESSO',
    'HOT CHOCOLATE WITH MARSHMALLOWS',
    'PUMPKIN SPICE LATTE',
    'FRESHLY SQUEEZED ORANGE JUICE',
    'ELDERFLOWER PRESSE',
    'GINGER BEER WITH FRESH LIME',
    'MANGO PASSIONFRUIT SMOOTHIE',
    'STRAWBERRY MILKSHAKE',
    'PEPPERMINT HERBAL TEA',
    'MINT CHOC CHIP ICE CREAM',
    'PISTACHIO GELATO',
    'WARM SCONES WITH CLOTTED CREAM',
    'JAFFA CAKES AND A CUPPA',
  ],

  Places: [
    'TOWER BRIDGE IN LONDON',
    'THE SCOTTISH HIGHLANDS',
    'GRAND CANYON NATIONAL PARK',
    'THE AMALFI COAST',
    'SYDNEY OPERA HOUSE',
    'NORTHERN LIGHTS IN ICELAND',
    'GOLDEN GATE BRIDGE',
    'EDINBURGH ROYAL MILE',
    'MOUNT FUJI IN JAPAN',
    'BUCKINGHAM PALACE',
    'STONEHENGE IN WILTSHIRE',
    'THE WHITE CLIFFS OF DOVER',
    'LAKE DISTRICT NATIONAL PARK',
    'THE PEAK DISTRICT',
    'SNOWDONIA IN WALES',
    'GIANTS CAUSEWAY',
    'LOCH NESS IN SCOTLAND',
    'ROMAN BATHS IN BATH',
    'YORK MINSTER',
    'CORNWALL COASTAL PATH',
    'BRIGHTON PALACE PIER',
    'OXFORD UNIVERSITY',
    'CAMBRIDGE RIVER CAM',
    'STRATFORD UPON AVON',
    'THE COTSWOLDS',
    'EIFFEL TOWER IN PARIS',
    'THE LOUVRE MUSEUM',
    'COLOSSEUM IN ROME',
    'VENICE GRAND CANAL',
    'LEANING TOWER OF PISA',
    'SAGRADA FAMILIA IN BARCELONA',
    'ACROPOLIS OF ATHENS',
    'SANTORINI ISLAND',
    'SWISS ALPS',
    'BLACK FOREST IN GERMANY',
    'AMSTERDAM CANALS',
    'DUBLIN TEMPLE BAR',
    'PRAGUE OLD TOWN SQUARE',
    'NORWEGIAN FJORDS',
    'STATUE OF LIBERTY',
    'CENTRAL PARK NEW YORK',
    'TIMES SQUARE MANHATTAN',
    'HOLLYWOOD SIGN',
    'YELLOWSTONE NATIONAL PARK',
    'NIAGARA FALLS',
    'BANFF NATIONAL PARK',
    'MACHU PICCHU IN PERU',
    'AMAZON RAINFOREST',
    'CHRIST THE REDEEMER IN RIO',
    'PATAGONIA IN ARGENTINA',
    'CHICHEN ITZA IN MEXICO',
    'GREAT PYRAMIDS OF GIZA',
    'SAHARA DESERT',
    'SERENGETI NATIONAL PARK',
    'VICTORIA FALLS',
    'TABLE MOUNTAIN CAPE TOWN',
    'PETRA IN JORDAN',
    'TAJ MAHAL IN INDIA',
    'GREAT WALL OF CHINA',
    'ANGKOR WAT IN CAMBODIA',
    'SHIBUYA CROSSING TOKYO',
    'KYOTO BAMBOO FOREST',
    'MARINA BAY SANDS SINGAPORE',
    'BALI RICE TERRACES',
    'GREAT BARRIER REEF',
    'ULURU IN AUSTRALIA',
    'MILFORD SOUND NEW ZEALAND',
    'MOUNT EVEREST BASE CAMP',
    'ANTARCTIC ICE SHELF',
    'GALAPAGOS ISLANDS',
  ],

  Things: [
    'VINTAGE VINYL RECORD PLAYER',
    'HOT AIR BALLOON',
    'GRAND CONCERT PIANO',
    'BRASS POCKET COMPASS',
    'DOUBLE DECKER LONDON BUS',
    'POLAROID INSTANT CAMERA',
    'STAINED GLASS WINDOW',
    'HANDCRAFTED CHESS BOARD',
    'SOLAR POWERED LIGHTHOUSE',
    'RED TELEPHONE BOX',
    'BLACK LONDON TAXI CAB',
    'STEAM LOCOMOTIVE ENGINE',
    'WOODEN SAILING SHIP',
    'GOLD POCKET WATCH',
    'ANTIQUE GRANDFATHER CLOCK',
    'CRYSTAL CHANDELIER',
    'VELVET ARMCHAIR',
    'LEATHER BOUND NOTEBOOK',
    'FOUNTAIN PEN AND INKWELL',
    'TYPEWRITER WITH RIBBON',
    'COPPER WHISTLING KETTLE',
    'CAST IRON SKILLET',
    'PORCELAIN TEAPOT',
    'FRENCH PRESS COFFEE MAKER',
    'SNOW GLOBE SOUVENIR',
    'MAGIC EIGHT BALL',
    'RUBIKS CUBE PUZZLE',
    'JIGSAW PUZZLE BOX',
    'TELESCOPE ON A TRIPOD',
    'BRASS MICROSCOPE',
    'WORLD GLOBE ON A STAND',
    'TREASURE MAP IN A BOTTLE',
    'SHIP IN A GLASS BOTTLE',
    'KALEIDOSCOPE TUBE',
    'MUSIC BOX BALLERINA',
    'ACOUSTIC SIX STRING GUITAR',
    'ELECTRIC BASS GUITAR',
    'BRASS SAXOPHONE',
    'VIOLIN AND HORSEHAIR BOW',
    'SILVER FLUTE',
    'WOODEN DRUM KIT',
    'PORTABLE CASSETTE PLAYER',
    'RETRO ARCADE CABINET',
    'NOISE CANCELLING HEADPHONES',
    'MECHANICAL KEYBOARD',
    'WIRELESS GAME CONTROLLER',
    'DRONE WITH HD CAMERA',
    'ELECTRIC MOUNTAIN BIKE',
    'VINTAGE VESPA SCOOTER',
    'NARROWBOAT ON A CANAL',
    'CANVAS CAMPING TENT',
    'SLEEPING BAG AND LANTERN',
    'THERMOS VACUUM FLASK',
    'WICKER PICNIC BASKET',
    'FOLDING DECK CHAIR',
    'STRIPED BEACH UMBRELLA',
    'WOODEN SURFBOARD',
    'SCUBA DIVING MASK',
    'WOOL TARTAN SCARF',
    'WATERPROOF WELLINGTON BOOTS',
    'UMBRELLA WITH WOODEN HANDLE',
    'BACKPACK FOR HIKING',
    'SUITCASE WITH TRAVEL STICKERS',
    'PASSPORT AND BOARDING PASS',
    'HARDCOVER ENCYCLOPEDIA',
    'GLASS HOURGLASS TIMER',
    'SCENTED BEESWAX CANDLE',
    'TERRACOTTA FLOWER POT',
    'GARDEN WATERING CAN',
    'WOODEN BIRDHOUSE',
  ],

  'Music & Songs': [
    'BOHEMIAN RHAPSODY',
    'STAIRWAY TO HEAVEN',
    'HOTEL CALIFORNIA',
    'IMAGINE BY JOHN LENNON',
    'HEY JUDE',
    'HERE COMES THE SUN',
    'YELLOW SUBMARINE',
    'ABBEY ROAD',
    'WONDERWALL BY OASIS',
    'DONT LOOK BACK IN ANGER',
    'MR BRIGHTSIDE',
    'SWEET CAROLINE',
    'DANCING QUEEN BY ABBA',
    'MAMMA MIA',
    'WATERLOO',
    'TAKE ON ME',
    'AFRICA BY TOTO',
    'DONT STOP BELIEVIN',
    'LIVIN ON A PRAYER',
    'SWEET CHILD O MINE',
    'SMELLS LIKE TEEN SPIRIT',
    'PURPLE RAIN BY PRINCE',
    'BILLIE JEAN',
    'THRILLER BY MICHAEL JACKSON',
    'SPACE ODDITY',
    'HEROES BY DAVID BOWIE',
    'ROCKET MAN BY ELTON JOHN',
    'TINY DANCER',
    'GOODBYE YELLOW BRICK ROAD',
    'ROLLING IN THE DEEP',
    'SOMEONE LIKE YOU',
    'SHAPE OF YOU',
    'THINKING OUT LOUD',
    'BLINDING LIGHTS',
    'UPTOWN FUNK',
    'HAPPY BY PHARRELL WILLIAMS',
    'SHAKE IT OFF',
    'CRUEL SUMMER',
    'ANTI HERO',
    'BAD GUY',
    'FLOWERS BY MILEY CYRUS',
    'AS IT WAS',
    'WATERMELON SUGAR',
    'LEVITATING BY DUA LIPA',
    'VIVA LA VIDA',
    'FIX YOU BY COLDPLAY',
    'YELLOW BY COLDPLAY',
    'CHASING CARS',
    'VALERIE BY AMY WINEHOUSE',
    'BACK TO BLACK',
    'BITTER SWEET SYMPHONY',
    'COMMON PEOPLE',
    'PARK LIFE BY BLUR',
    'SUPERSTITION BY STEVIE WONDER',
    'ISNT SHE LOVELY',
    'RESPECT BY ARETHA FRANKLIN',
    'WHAT A WONDERFUL WORLD',
    'FLY ME TO THE MOON',
    'MY WAY BY FRANK SINATRA',
    'STAND BY ME',
    'THREE LITTLE BIRDS',
    'NO WOMAN NO CRY',
    'FLEETWOOD MAC RUMOURS',
    'GO YOUR OWN WAY',
    'DREAMS BY FLEETWOOD MAC',
  ],

  'Fun & Games': [
    'SUNDAY MORNING CROSSWORD',
    'SATURDAY NIGHT PUB QUIZ',
    'GAME OF DARTS AT THE PUB',
    'TABLE TENNIS TOURNAMENT',
    'SNOOKER MAXIMUM BREAK',
    'WIMBLEDON TENNIS FINALS',
    'PREMIER LEAGUE FOOTBALL',
    'CRICKET TEST MATCH',
    'SIX NATIONS RUGBY',
    'FORMULA ONE GRAND PRIX',
    'OLYMPIC GOLD MEDAL',
    'MARATHON FINISH LINE',
    'EIGHTEEN HOLES OF GOLF',
    'CRAZY MINI GOLF COURSE',
    'TEN PIN BOWLING STRIKE',
    'ICE SKATING RINK',
    'ALPINE SKIING SLOPE',
    'SNOWBOARDING HALFPIPE',
    'SURFING OCEAN WAVES',
    'KAYAKING DOWN A RIVER',
    'SCUBA DIVING A CORAL REEF',
    'INDOOR ROCK CLIMBING WALL',
    'ARCHERY BULLSEYE SHOT',
    'HORSEBACK RIDING TRAIL',
    'MOUNTAIN BIKING ADVENTURE',
    'STARGAZING AT MIDNIGHT',
    'BIRDWATCHING IN THE WOODS',
    'METAL DETECTING ON THE BEACH',
    'BAKING SOURDOUGH BREAD',
    'WATERCOLOUR LANDSCAPE PAINTING',
    'POTTERY THROWING WHEEL',
    'KNITTING A COSY JUMPER',
    'ORIGAMI PAPER CRANE',
    'GARDENING ON A SUNNY DAY',
    'BUILDING A SANDCASTLE',
    'FLYING A KITE IN THE PARK',
    'TREASURE SCAVENGER HUNT',
    'ESCAPE ROOM CHALLENGE',
    'BOARD GAME NIGHT WITH FRIENDS',
    'TRIVIA PURSUIT PIE PIECE',
    'SCRABBLE TRIPLE WORD SCORE',
    'MONOPOLY PASS GO',
    'CLUEDO IN THE LIBRARY',
    'BATTLESHIP YOU SUNK MY SHIP',
    'CONNECT FOUR IN A ROW',
    'JENGA WOODEN BLOCK TOWER',
    'CHARADES ACTING IT OUT',
    'PICTIONARY QUICK SKETCH',
    'CARD GAME OF SNAP',
    'ROYAL FLUSH IN POKER',
    'SOLITAIRE CARD CASCADE',
    'DOMINO CHAIN REACTION',
    'SUDOKU NUMBER GRID',
    'WORD SEARCH CHALLENGE',
    'CRYPTIC CROSSWORD CLUE',
    'JIGSAW PUZZLE CORNER PIECE',
    'ANAGRAM LETTER SHUFFLE',
    'SPEEDRUN VIDEO GAME',
    'RETRO PIXEL PLATFORMER',
    'COUCH CO OP MULTIPLAYER',
    'DUNGEONS AND DRAGONS CAMPAIGN',
    'ROLLING A NATURAL TWENTY',
    'KARAOKE DUET ON STAGE',
    'MAGIC CARD TRICK',
    'JUGGLING THREE BALLS',
    'BALLROOM TANGO DANCE',
    'SILENT DISCO HEADPHONES',
    'FAIRGROUND FERRIS WHEEL',
    'ROLLER COASTER LOOP',
    'BONFIRE NIGHT FIREWORKS',
  ],

  'People & Icons': [
    'WILLIAM SHAKESPEARE',
    'CHARLES DARWIN',
    'ISAAC NEWTON',
    'ALBERT EINSTEIN',
    'MARIE CURIE',
    'ADA LOVELACE',
    'ALAN TURING',
    'STEPHEN HAWKING',
    'ROSALIND FRANKLIN',
    'NIKOLA TESLA',
    'LEONARDO DA VINCI',
    'VINCENT VAN GOGH',
    'CLAUDE MONET',
    'PABLO PICASSO',
    'FRIDA KAHLO',
    'BANKSY STREET ARTIST',
    'JANE AUSTEN',
    'CHARLES DICKENS',
    'AGATHA CHRISTIE',
    'MARY SHELLEY',
    'ROALD DAHL',
    'BEATRIX POTTER',
    'ARTHUR CONAN DOYLE',
    'WILLIAM WORDSWORTH',
    'OSCAR WILDE',
    'FLORENCE NIGHTINGALE',
    'AMELIA EARHART',
    'NEIL ARMSTRONG',
    'TIM PEAKE ASTRONAUT',
    'DAVID ATTENBOROUGH',
    'ERNEST SHACKLETON',
    'CAPTAIN JAMES COOK',
    'CLEOPATRA OF EGYPT',
    'JULIUS CAESAR',
    'QUEEN ELIZABETH THE FIRST',
    'KING ARTHUR AND MERLIN',
    'ROBIN HOOD OF SHERWOOD',
    'WILLIAM WALLACE',
    'FREDDIE MERCURY',
    'PAUL MCCARTNEY',
    'JOHN LENNON',
    'DAVID BOWIE',
    'ELTON JOHN',
    'ADELE ADKINS',
    'ED SHEERAN',
    'TAYLOR SWIFT',
    'WOLFGANG AMADEUS MOZART',
    'LUDWIG VAN BEETHOVEN',
    'CHARLIE CHAPLIN',
    'AUDREY HEPBURN',
    'ALFRED HITCHCOCK',
    'STEVEN SPIELBERG',
    'DAME JUDI DENCH',
    'SIR IAN MCKELLEN',
    'ROWAN ATKINSON',
    'STEPHEN FRY',
    'JULIE ANDREWS',
    'MICHAEL CAINE',
    'USAIN BOLT',
    'SERENA WILLIAMS',
    'ROGER FEDERER',
    'LEWIS HAMILTON',
    'ANDY MURRAY',
    'DAVID BECKHAM',
    'MUHAMMAD ALI',
    'JAMES BOND ZERO ZERO SEVEN',
    'HARRY POTTER',
    'MISS MARPLE DETECTIVE',
    'WINNIE THE POOH',
    'PETER PAN IN NEVERLAND',
  ],
};

const CATEGORY_PREFIX: Record<PuzzleCategory, string> = {
  Phrases: 'ph',
  'Movies & TV': 'mt',
  'Food & Drink': 'fd',
  Places: 'pl',
  Things: 'th',
  'Music & Songs': 'ms',
  'Fun & Games': 'fg',
  'People & Icons': 'pi',
};

export const PUZZLE_BANK: PuzzleItem[] = PUZZLE_CATEGORIES.flatMap((category) =>
  RAW_PUZZLES[category].map((phrase, idx) => ({
    id: `${CATEGORY_PREFIX[category]}-${idx + 1}`,
    category,
    phrase,
  }))
);

export const BOARD_ROWS = 4;
export const BOARD_COLS = 14;

export interface BoardCell {
  row: number;
  col: number;
  char: string | null; // null = unused studio tile
  isCorner: boolean; // studio corner bezel tile on (0,0), (0,13), (3,0), (3,13)
  isLetter: boolean; // A-Z
  isAutoRevealed: boolean; // punctuation like apostrophe, hyphen, &
}

export interface GridLayoutResult {
  grid: BoardCell[][];
  fits: boolean;
  reason?: string;
}

const ROW_MAX_CLASSIC = [12, 14, 14, 12];
const ROW_MAX_FULL = [14, 14, 14, 14];

function tryWrapWords(words: string[], rowLimits: number[]): string[] | null {
  const layoutsToTry: number[][] = [
    [1],          // single middle row (14)
    [1, 2],       // two middle rows (14, 14)
    [0, 1, 2],    // top 3 rows
    [1, 2, 3],    // bottom 3 rows
    [0, 1, 2, 3], // all 4 rows
  ];

  for (const activeRows of layoutsToTry) {
    const lines: string[] = Array(BOARD_ROWS).fill('');
    let rowIdxPtr = 0;
    let success = true;

    for (const word of words) {
      let placed = false;
      while (rowIdxPtr < activeRows.length) {
        const targetRow = activeRows[rowIdxPtr];
        const limit = rowLimits[targetRow];
        const current = lines[targetRow];
        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length <= limit) {
          lines[targetRow] = candidate;
          placed = true;
          break;
        }
        rowIdxPtr++;
      }
      if (!placed) {
        success = false;
        break;
      }
    }

    if (success) {
      return lines;
    }
  }

  return null;
}

/**
 * Normalizes a puzzle string to uppercase letters, spaces, and clean punctuation.
 */
export function sanitizePhrase(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9\s'&\-!?.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips punctuation and normalizes whitespace for forgiving solve verification.
 */
export function normalizeForSolve(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lays out any puzzle phrase cleanly onto the 4x14 game-show grid.
 * Prefers classic 12-14-14-12 geometry (dark corner blocks), expanding to 14-14-14-14 if needed.
 */
export function layoutPuzzleToGrid(rawPhrase: string): GridLayoutResult {
  const cleaned = sanitizePhrase(rawPhrase);
  const words = cleaned ? cleaned.split(' ') : [];

  const createEmptyGrid = (useCorners: boolean): BoardCell[][] =>
    Array.from({ length: BOARD_ROWS }, (_, row) =>
      Array.from({ length: BOARD_COLS }, (_, col) => {
        const isCorner =
          useCorners &&
          (row === 0 || row === BOARD_ROWS - 1) &&
          (col === 0 || col === BOARD_COLS - 1);
        return {
          row,
          col,
          char: null,
          isCorner,
          isLetter: false,
          isAutoRevealed: false,
        };
      })
    );

  if (words.length === 0) {
    return {
      grid: createEmptyGrid(true),
      fits: false,
      reason: 'Enter at least one word.',
    };
  }

  const longestWord = Math.max(...words.map((w) => w.length));
  if (longestWord > BOARD_COLS) {
    return {
      grid: createEmptyGrid(true),
      fits: false,
      reason: `Words can be at most ${BOARD_COLS} characters long.`,
    };
  }

  let useCorners = true;
  let packedLines = tryWrapWords(words, ROW_MAX_CLASSIC);
  if (!packedLines) {
    useCorners = false;
    packedLines = tryWrapWords(words, ROW_MAX_FULL);
  }

  if (!packedLines) {
    return {
      grid: createEmptyGrid(true),
      fits: false,
      reason: 'Phrase is too long for the 4-row board. Shorten it slightly.',
    };
  }

  const grid = createEmptyGrid(useCorners);

  for (let row = 0; row < BOARD_ROWS; row++) {
    const line = packedLines[row];
    if (!line) continue;
    const minCol = useCorners && (row === 0 || row === BOARD_ROWS - 1) ? 1 : 0;
    const availableCols =
      useCorners && (row === 0 || row === BOARD_ROWS - 1)
        ? BOARD_COLS - 2
        : BOARD_COLS;
    const startCol = minCol + Math.floor((availableCols - line.length) / 2);

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === ' ') continue;
      const isLetter = /^[A-Z]$/.test(ch);
      grid[row][startCol + i] = {
        row,
        col: startCol + i,
        char: ch,
        isCorner: false,
        isLetter,
        isAutoRevealed: !isLetter,
      };
    }
  }

  return { grid, fits: true };
}

export const VOWELS = ['A', 'E', 'I', 'O', 'U'] as const;
export const CONSONANTS = [
  'B', 'C', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
  'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'X', 'Y', 'Z',
] as const;

export function isVowel(letter: string): boolean {
  return (VOWELS as readonly string[]).includes(letter.toUpperCase());
}

export function getUniqueLettersInPhrase(phrase: string): Set<string> {
  const set = new Set<string>();
  for (const ch of phrase.toUpperCase()) {
    if (/^[A-Z]$/.test(ch)) {
      set.add(ch);
    }
  }
  return set;
}
