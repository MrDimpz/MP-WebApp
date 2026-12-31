import { Question, QuizCategory } from '../types/game';
import { GEOGRAPHY_EXPANSION } from './packs/geographyPack';
import { SCIENCE_EXPANSION } from './packs/sciencePack';
import { POP_CULTURE_EXPANSION } from './packs/popCulturePack';
import { HISTORY_EXPANSION } from './packs/historyPack';
import { WORD_PUZZLES_EXPANSION } from './packs/wordPuzzlesPack';

export const QUIZ_CATEGORIES: QuizCategory[] = [
  'Geography',
  'Pop Culture',
  'Science',
  'History',
  'Word Puzzles',
];

export const BUILTIN_QUESTIONS: Question[] = [
  // GEOGRAPHY
  {
    id: 'geo-1',
    category: 'Geography',
    prompt: 'Which country has the most natural lakes in the world?',
    choices: ['Finland', 'Canada', 'Russia', 'Brazil'],
    answerIndex: 1,
    acceptedAnswers: ['canada', 'can'],
    funFact: 'Canada holds over 60% of all the natural lakes on Earth.',
  },
  {
    id: 'geo-2',
    category: 'Geography',
    prompt: 'What is the capital city of Australia?',
    choices: ['Sydney', 'Melbourne', 'Canberra', 'Perth'],
    answerIndex: 2,
    acceptedAnswers: ['canberra'],
    funFact: 'Canberra was purpose-built in 1913 as a compromise between Sydney and Melbourne.',
  },
  {
    id: 'geo-3',
    category: 'Geography',
    prompt: 'Which river flows through Cairo and empties into the Mediterranean Sea?',
    choices: ['Amazon', 'Nile', 'Danube', 'Tigris'],
    answerIndex: 1,
    acceptedAnswers: ['nile', 'the nile', 'nile river'],
    funFact: 'The Nile stretches roughly 6,650 kilometers northward across northeastern Africa.',
  },
  {
    id: 'geo-4',
    category: 'Geography',
    prompt: 'Mount Fuji is an iconic volcanic peak located on which Japanese island?',
    choices: ['Hokkaido', 'Kyushu', 'Honshu', 'Shikoku'],
    answerIndex: 2,
    acceptedAnswers: ['honshu'],
    funFact: 'Honshu is Japan’s largest island and home to Tokyo, Kyoto, and Osaka.',
  },
  {
    id: 'geo-5',
    category: 'Geography',
    prompt: 'Which South American country is home to the Atacama Desert?',
    choices: ['Chile', 'Argentina', 'Colombia', 'Ecuador'],
    answerIndex: 0,
    acceptedAnswers: ['chile'],
    funFact: 'Parts of the Atacama are the driest non-polar places on Earth.',
  },
  {
    id: 'geo-6',
    category: 'Geography',
    prompt: 'Which European city is famously divided by the Bosphorus Strait across two continents?',
    choices: ['Athens', 'Istanbul', 'Lisbon', 'Venice'],
    answerIndex: 1,
    acceptedAnswers: ['istanbul', 'constantinople'],
    funFact: 'Istanbul straddles both Europe and Asia along the Bosphorus.',
  },
  {
    id: 'geo-7',
    category: 'Geography',
    prompt: 'What is the smallest independent country in the world by land area?',
    choices: ['Monaco', 'San Marino', 'Vatican City', 'Liechtenstein'],
    answerIndex: 2,
    acceptedAnswers: ['vatican city', 'vatican', 'the vatican'],
    funFact: 'Vatican City covers just 0.49 square kilometers inside Rome.',
  },

  // SCIENCE
  {
    id: 'sci-1',
    category: 'Science',
    prompt: 'Which planet in our solar system has the most prominent ring system?',
    choices: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    answerIndex: 1,
    acceptedAnswers: ['saturn'],
    funFact: 'Saturn’s rings are mostly water ice particles spanning up to 282,000 km wide.',
  },
  {
    id: 'sci-2',
    category: 'Science',
    prompt: 'What is the chemical symbol for Gold on the periodic table?',
    choices: ['Gd', 'Ag', 'Au', 'Go'],
    answerIndex: 2,
    acceptedAnswers: ['au', 'aurum'],
    funFact: 'Au comes from the Latin word "aurum", meaning shining dawn.',
  },
  {
    id: 'sci-3',
    category: 'Science',
    prompt: 'How many hearts does an octopus have?',
    choices: ['One', 'Two', 'Three', 'Four'],
    answerIndex: 2,
    acceptedAnswers: ['three', '3'],
    funFact: 'Two hearts pump blood to the gills, and one pumps it to the rest of the body.',
  },
  {
    id: 'sci-4',
    category: 'Science',
    prompt: 'What gas makes up about 78% of Earth’s atmosphere?',
    choices: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'],
    answerIndex: 1,
    acceptedAnswers: ['nitrogen', 'n2'],
    funFact: 'Oxygen makes up about 21%, while nitrogen dominates at 78%.',
  },
  {
    id: 'sci-5',
    category: 'Science',
    prompt: 'What is the hardest naturally occurring mineral on the Mohs scale?',
    choices: ['Quartz', 'Topaz', 'Ruby', 'Diamond'],
    answerIndex: 3,
    acceptedAnswers: ['diamond', 'diamonds'],
    funFact: 'Diamond scores a perfect 10 on the Mohs hardness scale.',
  },
  {
    id: 'sci-6',
    category: 'Science',
    prompt: 'Which part of the human cell is known as its powerhouse because it produces ATP?',
    choices: ['Nucleus', 'Ribosome', 'Mitochondria', 'Golgi body'],
    answerIndex: 2,
    acceptedAnswers: ['mitochondria', 'mitochondrion'],
    funFact: 'Mitochondria even contain their own small circular DNA.',
  },
  {
    id: 'sci-7',
    category: 'Science',
    prompt: 'At what temperature are Celsius and Fahrenheit exactly equal?',
    choices: ['0 degrees', '-32 degrees', '-40 degrees', '-18 degrees'],
    answerIndex: 2,
    acceptedAnswers: ['-40', '-40 degrees', 'minus 40', 'negative 40'],
    funFact: 'Both scales cross at exactly -40°.',
  },

  // POP CULTURE
  {
    id: 'pop-1',
    category: 'Pop Culture',
    prompt: 'Which sandbox video game holds the record as the best-selling game of all time?',
    choices: ['Tetris', 'Minecraft', 'Grand Theft Auto V', 'Roblox'],
    answerIndex: 1,
    acceptedAnswers: ['minecraft'],
    funFact: 'Minecraft has surpassed 300 million copies sold across platforms.',
  },
  {
    id: 'pop-2',
    category: 'Pop Culture',
    prompt: 'In Studio Ghibli’s "Spirited Away", what is the name of the main character?',
    choices: ['Sophie', 'Chihiro', 'Kiki', 'Ponyo'],
    answerIndex: 1,
    acceptedAnswers: ['chihiro', 'sen'],
    funFact: 'Yubaba renames Chihiro to "Sen" while she works at the bathhouse.',
  },
  {
    id: 'pop-3',
    category: 'Pop Culture',
    prompt: 'Which classic board game uses interlocking letter tiles to form crossword words?',
    choices: ['Catan', 'Scrabble', 'Risk', 'Clue'],
    answerIndex: 1,
    acceptedAnswers: ['scrabble'],
    funFact: 'Architect Alfred Mosher Butts invented Scrabble in 1938.',
  },
  {
    id: 'pop-4',
    category: 'Pop Culture',
    prompt: 'What fictional African nation is the home of Black Panther?',
    choices: ['Genosha', 'Wakanda', 'Sokovia', 'Latveria'],
    answerIndex: 1,
    acceptedAnswers: ['wakanda'],
    funFact: 'Wakanda is famed in the Marvel universe for its rich vibranium deposits.',
  },
  {
    id: 'pop-5',
    category: 'Pop Culture',
    prompt: 'Who created the colorful interlocking plastic brick toy system called LEGO?',
    choices: ['Ole Kirk Christiansen', 'Walt Disney', 'Milton Bradley', 'Erno Rubik'],
    answerIndex: 0,
    acceptedAnswers: ['ole kirk christiansen', 'christiansen', 'ole kirk'],
    funFact: 'The name LEGO comes from the Danish phrase "leg godt", meaning "play well".',
  },
  {
    id: 'pop-6',
    category: 'Pop Culture',
    prompt: 'Which animated Pixar film features a house lifted into the sky by thousands of balloons?',
    choices: ['Wall-E', 'Up', 'Coco', 'Soul'],
    answerIndex: 1,
    acceptedAnswers: ['up'],
    funFact: 'Pixar animators modeled over 10,000 individual balloons for Carl’s flying house.',
  },
  {
    id: 'pop-7',
    category: 'Pop Culture',
    prompt: 'What is the name of the iconic yellow electric mascot of the Pokémon franchise?',
    choices: ['Eevee', 'Charmander', 'Pikachu', 'Jigglypuff'],
    answerIndex: 2,
    acceptedAnswers: ['pikachu', 'pika'],
    funFact: 'Pikachu is Pokémon #025 in the National Pokédex.',
  },

  // HISTORY
  {
    id: 'his-1',
    category: 'History',
    prompt: 'In which year did Apollo 11 first land humans on the Moon?',
    choices: ['1965', '1969', '1972', '1961'],
    answerIndex: 1,
    acceptedAnswers: ['1969', '69'],
    funFact: 'Neil Armstrong and Buzz Aldrin landed on the Sea of Tranquility on July 20, 1969.',
  },
  {
    id: 'his-2',
    category: 'History',
    prompt: 'Which ancient wonder was located in Alexandria, Egypt, and guided sailors at night?',
    choices: ['Hanging Gardens', 'Colossus of Rhodes', 'The Great Lighthouse', 'Temple of Artemis'],
    answerIndex: 2,
    acceptedAnswers: ['lighthouse', 'the great lighthouse', 'pharos', 'lighthouse of alexandria'],
    funFact: 'The Pharos of Alexandria stood over 100 meters tall for centuries.',
  },
  {
    id: 'his-3',
    category: 'History',
    prompt: 'Who painted the ceiling of the Sistine Chapel in Vatican City?',
    choices: ['Leonardo da Vinci', 'Michelangelo', 'Raphael', 'Donatello'],
    answerIndex: 1,
    acceptedAnswers: ['michelangelo'],
    funFact: 'Michelangelo completed the ceiling frescoes between 1508 and 1512.',
  },
  {
    id: 'his-4',
    category: 'History',
    prompt: 'Which 15th-century invention by Johannes Gutenberg revolutionized the spread of books?',
    choices: ['Steam Engine', 'Printing Press', 'Telescope', 'Compass'],
    answerIndex: 1,
    acceptedAnswers: ['printing press', 'movable type', 'press'],
    funFact: 'Gutenberg’s movable-type press sparked Europe’s information revolution.',
  },
  {
    id: 'his-5',
    category: 'History',
    prompt: 'Which ancient civilization built the mountaintop citadel of Machu Picchu?',
    choices: ['Maya', 'Aztec', 'Inca', 'Olmec'],
    answerIndex: 2,
    acceptedAnswers: ['inca', 'incas', 'incan'],
    funFact: 'Machu Picchu was built with interlocking dry-stone walls without mortar.',
  },
  {
    id: 'his-6',
    category: 'History',
    prompt: 'Who was the first person to win two Nobel Prizes in two different sciences?',
    choices: ['Albert Einstein', 'Marie Curie', 'Nikola Tesla', 'Rosalind Franklin'],
    answerIndex: 1,
    acceptedAnswers: ['marie curie', 'curie'],
    funFact: 'Marie Curie won the Nobel Prize in Physics (1903) and Chemistry (1911).',
  },
  {
    id: 'his-7',
    category: 'History',
    prompt: 'In 1760, mapmaker John Spilsbury created the very first version of what classic pastime?',
    choices: ['Chess', 'Jigsaw Puzzle', 'Dominoes', 'Origami'],
    answerIndex: 1,
    acceptedAnswers: ['jigsaw puzzle', 'jigsaw', 'puzzle', 'puzzles'],
    funFact: 'Spilsbury sawed a wooden map of Europe along country borders to teach geography!',
  },

  // WORD PUZZLES
  {
    id: 'wrd-1',
    category: 'Word Puzzles',
    prompt: 'Unscramble this architectural word: "B L U P E R N I T"',
    choices: ['Blueprint', 'Plumbering', 'Lumberpit', 'Burnpile'],
    answerIndex: 0,
    acceptedAnswers: ['blueprint', 'blueprints'],
    funFact: 'Blueprints originally got their blue color from the cyanotype chemical process.',
  },
  {
    id: 'wrd-2',
    category: 'Word Puzzles',
    prompt: 'What 5-letter English word becomes shorter when you add two letters to it?',
    choices: ['Small', 'Short', 'Brief', 'Tiny'],
    answerIndex: 1,
    acceptedAnswers: ['short'],
    funFact: 'Add "e-r" to "short" and it literally becomes "shorter"!',
  },
  {
    id: 'wrd-3',
    category: 'Word Puzzles',
    prompt: 'Missing Piece Word: "SKY _ _ _ _ _ _ R" (a very tall city building)',
    choices: ['Skywalker', 'Skyscraper', 'Skylighter', 'Skyhopper'],
    answerIndex: 1,
    acceptedAnswers: ['skyscraper', 'skyscrapers'],
    funFact: 'The term "skyscraper" originally referred to a tall mast sail on a ship.',
  },
  {
    id: 'wrd-4',
    category: 'Word Puzzles',
    prompt: 'Which word is a palindrome (reads the same forwards and backwards)?',
    choices: ['Bridge', 'Civic', 'Tower', 'Plaza'],
    answerIndex: 1,
    acceptedAnswers: ['civic'],
    funFact: 'C-I-V-I-C reads identically in reverse.',
  },
  {
    id: 'wrd-5',
    category: 'Word Puzzles',
    prompt: 'Riddle: I have cities, but no houses; mountains, but no trees; and water, but no fish. What am I?',
    choices: ['A Dream', 'A Map', 'A Mirror', 'A Cloud'],
    answerIndex: 1,
    acceptedAnswers: ['map', 'a map'],
    funFact: 'Just like the first jigsaw puzzles, maps hold whole worlds on paper.',
  },
  {
    id: 'wrd-6',
    category: 'Word Puzzles',
    prompt: 'Missing Piece Word: "C O _ _ L E S T O N E" (classic paved village street)',
    choices: ['Cobblestone', 'Cornerstone', 'Copperstone', 'Collarstone'],
    answerIndex: 0,
    acceptedAnswers: ['cobblestone', 'cobble', 'bb'],
    funFact: 'Cobblestones were naturally rounded river stones set into historic roads.',
  },
  {
    id: 'wrd-7',
    category: 'Word Puzzles',
    prompt: 'What 7-letter word contains hundreds of letters inside it?',
    choices: ['Library', 'Mailbox', 'Journal', 'Caption'],
    answerIndex: 1,
    acceptedAnswers: ['mailbox', 'postbox'],
    funFact: 'A mailbox literally holds letters!',
  },
  {
    id: 'wrd-8',
    category: 'Word Puzzles',
    prompt: 'Anagrams: Rearrange the letters of "LISTEN" to form another 6-letter word.',
    choices: ['Silent', 'Tinsel', 'Inlets', 'All of these'],
    answerIndex: 3,
    acceptedAnswers: ['all of these', 'silent', 'tinsel', 'inlets', 'all'],
    funFact: 'LISTEN, SILENT, TINSEL, and INLETS are all exact anagrams of each other!',
  },

  // EXTRA GEOGRAPHY (geo-8 through geo-24)
  {
    id: 'geo-8',
    category: 'Geography',
    prompt: 'Which African country is home to the ancient pyramids of Giza?',
    choices: ['Morocco', 'Egypt', 'Sudan', 'Tunisia'],
    answerIndex: 1,
    acceptedAnswers: ['egypt'],
    funFact: 'The Great Pyramid of Giza is the oldest of the Seven Wonders of the Ancient World.',
  },
  {
    id: 'geo-9',
    category: 'Geography',
    prompt: 'What is the longest mountain range above sea level on Earth?',
    choices: ['Himalayas', 'Rockies', 'Andes', 'Alps'],
    answerIndex: 2,
    acceptedAnswers: ['andes', 'the andes', 'andes mountains'],
    funFact: 'The Andes stretch over 7,000 kilometers along the western edge of South America.',
  },
  {
    id: 'geo-10',
    category: 'Geography',
    prompt: 'Which Nordic country is known as the "Land of Fire and Ice"?',
    choices: ['Norway', 'Iceland', 'Finland', 'Sweden'],
    answerIndex: 1,
    acceptedAnswers: ['iceland'],
    funFact: 'Iceland sits directly atop the Mid-Atlantic Ridge, pairing active volcanoes with vast glaciers.',
  },
  {
    id: 'geo-11',
    category: 'Geography',
    prompt: 'What is the capital city of Canada?',
    choices: ['Toronto', 'Vancouver', 'Montreal', 'Ottawa'],
    answerIndex: 3,
    acceptedAnswers: ['ottawa'],
    funFact: 'Ottawa’s Rideau Canal freezes in winter to become one of the world’s largest skating rinks.',
  },
  {
    id: 'geo-12',
    category: 'Geography',
    prompt: 'Which ocean is the largest and deepest on Earth?',
    choices: ['Atlantic Ocean', 'Indian Ocean', 'Pacific Ocean', 'Arctic Ocean'],
    answerIndex: 2,
    acceptedAnswers: ['pacific', 'pacific ocean', 'the pacific'],
    funFact: 'The Pacific covers more area than all of Earth’s landmasses combined.',
  },
  {
    id: 'geo-13',
    category: 'Geography',
    prompt: 'In which country would you visit the ancient rose-red rock city of Petra?',
    choices: ['Jordan', 'Oman', 'Lebanon', 'Greece'],
    answerIndex: 0,
    acceptedAnswers: ['jordan'],
    funFact: 'Petra’s famous Treasury façade was carved directly into sandstone cliffs over 2,000 years ago.',
  },
  {
    id: 'geo-14',
    category: 'Geography',
    prompt: 'Which European country is shaped unmistakably like a high-heeled boot?',
    choices: ['Spain', 'Portugal', 'Italy', 'Croatia'],
    answerIndex: 2,
    acceptedAnswers: ['italy'],
    funFact: 'Sicily sits just off the "toe" of the Italian peninsula across the Strait of Messina.',
  },
  {
    id: 'geo-15',
    category: 'Geography',
    prompt: 'Which U.S. state has the longest ocean coastline?',
    choices: ['California', 'Florida', 'Hawaii', 'Alaska'],
    answerIndex: 3,
    acceptedAnswers: ['alaska', 'ak'],
    funFact: 'Alaska’s coastline is longer than the coastlines of all other U.S. states combined.',
  },
  {
    id: 'geo-16',
    category: 'Geography',
    prompt: 'What is the world’s largest coral reef system, located off the coast of Queensland?',
    choices: ['Belize Barrier Reef', 'Great Barrier Reef', 'Red Sea Coral Reef', 'Palawan Reef'],
    answerIndex: 1,
    acceptedAnswers: ['great barrier reef', 'barrier reef'],
    funFact: 'The Great Barrier Reef stretches more than 2,300 kilometers and is visible from orbit.',
  },
  {
    id: 'geo-17',
    category: 'Geography',
    prompt: 'Which South American nation is the only one where Portuguese is the official language?',
    choices: ['Argentina', 'Peru', 'Brazil', 'Uruguay'],
    answerIndex: 2,
    acceptedAnswers: ['brazil', 'brasil'],
    funFact: 'Brazil is the fifth-largest country in the world by both area and population.',
  },
  {
    id: 'geo-18',
    category: 'Geography',
    prompt: 'Which iconic waterfall sits on the border between Zambia and Zimbabwe?',
    choices: ['Angel Falls', 'Niagara Falls', 'Victoria Falls', 'Iguazu Falls'],
    answerIndex: 2,
    acceptedAnswers: ['victoria falls', 'mosi-oa-tunya'],
    funFact: 'Its local name, Mosi-oa-Tunya, translates to "The Smoke That Thunders."',
  },
  {
    id: 'geo-19',
    category: 'Geography',
    prompt: 'What is the capital city of South Korea?',
    choices: ['Busan', 'Incheon', 'Seoul', 'Kyoto'],
    answerIndex: 2,
    acceptedAnswers: ['seoul'],
    funFact: 'Seoul’s metropolitan area is home to roughly half of South Korea’s entire population.',
  },
  {
    id: 'geo-20',
    category: 'Geography',
    prompt: 'Which massive island is the largest non-continental island in the world?',
    choices: ['Madagascar', 'Borneo', 'Greenland', 'New Guinea'],
    answerIndex: 2,
    acceptedAnswers: ['greenland'],
    funFact: 'About 80% of Greenland is covered by a thick sheet of glacial ice.',
  },
  {
    id: 'geo-21',
    category: 'Geography',
    prompt: 'Which imaginary line runs around Earth’s middle at 0 degrees latitude?',
    choices: ['Prime Meridian', 'Tropic of Cancer', 'Equator', 'Arctic Circle'],
    answerIndex: 2,
    acceptedAnswers: ['equator', 'the equator'],
    funFact: 'The Equator passes through 13 countries across South America, Africa, and Asia.',
  },
  {
    id: 'geo-22',
    category: 'Geography',
    prompt: 'Which Asian city-state is famous for the Marina Bay Sands sky-park and Gardens by the Bay?',
    choices: ['Hong Kong', 'Singapore', 'Taipei', 'Kuala Lumpur'],
    answerIndex: 1,
    acceptedAnswers: ['singapore'],
    funFact: 'Singapore’s iconic Supertrees act as vertical gardens and harvest solar energy.',
  },
  {
    id: 'geo-23',
    category: 'Geography',
    prompt: 'Mount Kilimanjaro, Africa’s highest peak, is located in which country?',
    choices: ['Kenya', 'Tanzania', 'Ethiopia', 'Uganda'],
    answerIndex: 1,
    acceptedAnswers: ['tanzania'],
    funFact: 'Kilimanjaro is the tallest free-standing mountain in the world at 5,895 meters.',
  },
  {
    id: 'geo-24',
    category: 'Geography',
    prompt: 'Which canal connects the Atlantic and Pacific Oceans across Central America?',
    choices: ['Suez Canal', 'Panama Canal', 'Erie Canal', 'Kiel Canal'],
    answerIndex: 1,
    acceptedAnswers: ['panama canal', 'panama'],
    funFact: 'Giant lock chambers lift ships 26 meters above sea level to cross Gatun Lake.',
  },

  // EXTRA SCIENCE (sci-8 through sci-24)
  {
    id: 'sci-8',
    category: 'Science',
    prompt: 'Which planet in our solar system is known as the Red Planet?',
    choices: ['Venus', 'Mars', 'Mercury', 'Jupiter'],
    answerIndex: 1,
    acceptedAnswers: ['mars'],
    funFact: 'Iron oxide—basically rust—in the Martian soil gives Mars its reddish color.',
  },
  {
    id: 'sci-9',
    category: 'Science',
    prompt: 'What is the largest organ of the human body?',
    choices: ['Liver', 'Brain', 'Skin', 'Lungs'],
    answerIndex: 2,
    acceptedAnswers: ['skin', 'the skin'],
    funFact: 'Adult human skin covers roughly 2 square meters and renews itself continuously.',
  },
  {
    id: 'sci-10',
    category: 'Science',
    prompt: 'What is the chemical formula for table salt?',
    choices: ['H2O', 'CO2', 'NaCl', 'KCl'],
    answerIndex: 2,
    acceptedAnswers: ['nacl', 'sodium chloride'],
    funFact: 'Sodium (a reactive metal) and chlorine (a toxic gas) combine to form harmless salt crystals.',
  },
  {
    id: 'sci-11',
    category: 'Science',
    prompt: 'Which force keeps planets in orbit around the Sun?',
    choices: ['Magnetism', 'Gravity', 'Friction', 'Nuclear force'],
    answerIndex: 1,
    acceptedAnswers: ['gravity', 'gravitation'],
    funFact: 'Gravity curves spacetime around massive objects, guiding moons and planets along smooth orbits.',
  },
  {
    id: 'sci-12',
    category: 'Science',
    prompt: 'Roughly how long does it take sunlight to travel from the Sun to Earth?',
    choices: ['8 seconds', '8 minutes', '8 hours', '8 days'],
    answerIndex: 1,
    acceptedAnswers: ['8 minutes', 'eight minutes', '8 min', '8m'],
    funFact: 'Light travels at nearly 300,000 km/s, covering 150 million kilometers in about 8 minutes 20 seconds.',
  },
  {
    id: 'sci-13',
    category: 'Science',
    prompt: 'Which blood type is widely known as the universal red-cell donor?',
    choices: ['AB Positive', 'A Negative', 'O Negative', 'B Positive'],
    answerIndex: 2,
    acceptedAnswers: ['o negative', 'o-', 'o neg'],
    funFact: 'O-negative red blood cells lack A, B, and Rh antigens, making them safe in emergencies.',
  },
  {
    id: 'sci-14',
    category: 'Science',
    prompt: 'What type of animal is a Komodo dragon?',
    choices: ['Amphibian', 'Lizard', 'Crocodilian', 'Mammal'],
    answerIndex: 1,
    acceptedAnswers: ['lizard', 'monitor lizard', 'reptile'],
    funFact: 'Komodo dragons are the largest living lizards on Earth, reaching up to 3 meters long.',
  },
  {
    id: 'sci-15',
    category: 'Science',
    prompt: 'Which metal is liquid at standard room temperature?',
    choices: ['Aluminum', 'Mercury', 'Lithium', 'Zinc'],
    answerIndex: 1,
    acceptedAnswers: ['mercury', 'hg', 'quicksilver'],
    funFact: 'Mercury melts at -38.8°C, which is why it was historically nicknamed quicksilver.',
  },
  {
    id: 'sci-16',
    category: 'Science',
    prompt: 'What process do green plants use to convert sunlight into chemical energy?',
    choices: ['Respiration', 'Fermentation', 'Photosynthesis', 'Osmosis'],
    answerIndex: 2,
    acceptedAnswers: ['photosynthesis'],
    funFact: 'Photosynthesis uses sunlight, water, and carbon dioxide to produce glucose and oxygen.',
  },
  {
    id: 'sci-17',
    category: 'Science',
    prompt: 'How many bones are in a typical adult human skeleton?',
    choices: ['186', '206', '256', '300'],
    answerIndex: 1,
    acceptedAnswers: ['206'],
    funFact: 'Babies are born with around 270–300 bones, many of which fuse together as they grow.',
  },
  {
    id: 'sci-18',
    category: 'Science',
    prompt: 'What is the SI unit used to measure electrical resistance?',
    choices: ['Volt', 'Ampere', 'Ohm', 'Watt'],
    answerIndex: 2,
    acceptedAnswers: ['ohm', 'ohms'],
    funFact: 'The ohm is named after German physicist Georg Simon Ohm and uses the symbol Ω.',
  },
  {
    id: 'sci-19',
    category: 'Science',
    prompt: 'Which subatomic particle carries a negative electrical charge?',
    choices: ['Proton', 'Neutron', 'Electron', 'Photon'],
    answerIndex: 2,
    acceptedAnswers: ['electron', 'electrons'],
    funFact: 'Electrons are nearly 2,000 times lighter than protons or neutrons.',
  },
  {
    id: 'sci-20',
    category: 'Science',
    prompt: 'Which bird is the only one capable of hovering and flying backwards with ease?',
    choices: ['Kingfisher', 'Hummingbird', 'Swift', 'Swallow'],
    answerIndex: 1,
    acceptedAnswers: ['hummingbird', 'hummingbirds'],
    funFact: 'Hummingbirds rotate their wings in a figure-eight pattern up to 80 times per second.',
  },
  {
    id: 'sci-21',
    category: 'Science',
    prompt: 'What scale is commonly used to measure the magnitude of earthquakes?',
    choices: ['Beaufort scale', 'Richter scale', 'Kelvin scale', 'Scoville scale'],
    answerIndex: 1,
    acceptedAnswers: ['richter', 'richter scale', 'moment magnitude'],
    funFact: 'Each whole-number step up represents about 31.6 times more seismic energy released.',
  },
  {
    id: 'sci-22',
    category: 'Science',
    prompt: 'Which planet spins on its side with an axial tilt of about 98 degrees?',
    choices: ['Neptune', 'Uranus', 'Venus', 'Saturn'],
    answerIndex: 1,
    acceptedAnswers: ['uranus'],
    funFact: 'Uranus essentially rolls around the Sun on its side, giving it 42-year-long polar seasons.',
  },
  {
    id: 'sci-23',
    category: 'Science',
    prompt: 'What kind of cloud is tall, anvil-shaped, and produces thunderstorms?',
    choices: ['Cirrus', 'Stratus', 'Cumulonimbus', 'Altostratus'],
    answerIndex: 2,
    acceptedAnswers: ['cumulonimbus'],
    funFact: 'Cumulonimbus storm towers can climb more than 12 kilometers into the atmosphere.',
  },
  {
    id: 'sci-24',
    category: 'Science',
    prompt: 'What vitamin does human skin naturally synthesize when exposed to sunlight?',
    choices: ['Vitamin A', 'Vitamin B12', 'Vitamin C', 'Vitamin D'],
    answerIndex: 3,
    acceptedAnswers: ['vitamin d', 'd'],
    funFact: 'Vitamin D helps the body absorb calcium to build strong bones.',
  },

  // EXTRA POP CULTURE (pop-8 through pop-24)
  {
    id: 'pop-8',
    category: 'Pop Culture',
    prompt: 'In Nintendo’s "The Legend of Zelda", what is the name of the playable green-clad hero?',
    choices: ['Zelda', 'Link', 'Ganon', 'Epona'],
    answerIndex: 1,
    acceptedAnswers: ['link'],
    funFact: 'Zelda is the princess of Hyrule, while Link is the recurring hero.',
  },
  {
    id: 'pop-9',
    category: 'Pop Culture',
    prompt: 'Which 1993 Steven Spielberg blockbuster brought cloned dinosaurs to a theme park island?',
    choices: ['Jaws', 'Jurassic Park', 'E.T.', 'King Kong'],
    answerIndex: 1,
    acceptedAnswers: ['jurassic park'],
    funFact: 'Jurassic Park blended groundbreaking CGI with full-scale animatronic dinosaurs.',
  },
  {
    id: 'pop-10',
    category: 'Pop Culture',
    prompt: 'What is the name of the magical school attended by Harry Potter?',
    choices: ['Beauxbatons', 'Durmstrang', 'Hogwarts', 'Ilvermorny'],
    answerIndex: 2,
    acceptedAnswers: ['hogwarts'],
    funFact: 'Hogwarts is sorted into four houses: Gryffindor, Hufflepuff, Ravenclaw, and Slytherin.',
  },
  {
    id: 'pop-11',
    category: 'Pop Culture',
    prompt: 'Which puzzle toy invented in 1974 by Ernő Rubik has 43 quintillion possible combinations?',
    choices: ['Tangram', 'Rubik’s Cube', 'Perplexus', 'Bop It'],
    answerIndex: 1,
    acceptedAnswers: ['rubiks cube', 'rubik cube', 'cube', 'rubik'],
    funFact: 'Ernő Rubik originally built the cube to help his architecture students understand 3D geometry.',
  },
  {
    id: 'pop-12',
    category: 'Pop Culture',
    prompt: 'In "Star Wars", what is the name of Han Solo’s famous starship?',
    choices: ['Star Destroyer', 'Millennium Falcon', 'X-Wing', 'Enterprise'],
    answerIndex: 1,
    acceptedAnswers: ['millennium falcon', 'falcon'],
    funFact: 'George Lucas reportedly drew inspiration for the Falcon’s saucer shape from a hamburger with an olive.',
  },
  {
    id: 'pop-13',
    category: 'Pop Culture',
    prompt: 'Which Japanese arcade icon debuted in 1980 as a yellow pie-shaped character eating dots?',
    choices: ['Sonic', 'Pac-Man', 'Kirby', 'Q*bert'],
    answerIndex: 1,
    acceptedAnswers: ['pacman', 'pac-man', 'pac man'],
    funFact: 'Designer Toru Iwatani was inspired by a pizza with a single slice removed.',
  },
  {
    id: 'pop-14',
    category: 'Pop Culture',
    prompt: 'Which pop superstar’s "Eras Tour" became the highest-grossing concert tour in history?',
    choices: ['Beyoncé', 'Taylor Swift', 'Bruno Mars', 'Dua Lipa'],
    answerIndex: 1,
    acceptedAnswers: ['taylor swift', 'swift'],
    funFact: 'The Eras Tour spanned five continents and celebrated over a decade of albums in a 3+ hour set.',
  },
  {
    id: 'pop-15',
    category: 'Pop Culture',
    prompt: 'In "The Lord of the Rings", where must the One Ring be destroyed?',
    choices: ['Helm’s Deep', 'Mount Doom', 'Minas Tirith', 'Rivendell'],
    answerIndex: 1,
    acceptedAnswers: ['mount doom', 'mt doom', 'orodruin'],
    funFact: 'Mount Doom is the active volcano in Mordor where Sauron forged the Ring.',
  },
  {
    id: 'pop-16',
    category: 'Pop Culture',
    prompt: 'Which classic strategy board game challenges players to collect wood, brick, sheep, wheat, and ore?',
    choices: ['Monopoly', 'Catan', 'Ticket to Ride', 'Carcassonne'],
    answerIndex: 1,
    acceptedAnswers: ['catan', 'settlers of catan'],
    funFact: 'Catan uses interlocking hexagonal terrain tiles so every game board is different.',
  },
  {
    id: 'pop-17',
    category: 'Pop Culture',
    prompt: 'Which animated Disney movie features the hit song "Let It Go"?',
    choices: ['Tangled', 'Moana', 'Frozen', 'Encanto'],
    answerIndex: 2,
    acceptedAnswers: ['frozen'],
    funFact: 'Frozen’s "Let It Go" won both the Academy Award and Grammy Award for Best Song.',
  },
  {
    id: 'pop-18',
    category: 'Pop Culture',
    prompt: 'What is the name of the friendly blue hedgehog mascot of SEGA?',
    choices: ['Tails', 'Shadow', 'Sonic', 'Knuckles'],
    answerIndex: 2,
    acceptedAnswers: ['sonic', 'sonic the hedgehog'],
    funFact: 'Sonic debuted in 1991 to showcase the high-speed scrolling of the Sega Genesis.',
  },
  {
    id: 'pop-19',
    category: 'Pop Culture',
    prompt: 'Which cozy life-simulation game puts you in debt to a raccoon-dog landlord named Tom Nook?',
    choices: ['Stardew Valley', 'Animal Crossing', 'The Sims', 'Harvest Moon'],
    answerIndex: 1,
    acceptedAnswers: ['animal crossing', 'acnh', 'new horizons'],
    funFact: 'Tom Nook charges zero interest and never sets a deadline on your house loans!',
  },
  {
    id: 'pop-20',
    category: 'Pop Culture',
    prompt: 'Which superhero’s secret identity is photographer Peter Parker?',
    choices: ['Batman', 'Spider-Man', 'Flash', 'Iron Man'],
    answerIndex: 1,
    acceptedAnswers: ['spiderman', 'spider-man', 'spider man'],
    funFact: 'Spider-Man first swung into comics in Amazing Fantasy #15 in 1962.',
  },
  {
    id: 'pop-21',
    category: 'Pop Culture',
    prompt: 'In Pixar’s "Toy Story", what is the name of the space ranger action figure?',
    choices: ['Woody', 'Buzz Lightyear', 'Rex', 'Slinky'],
    answerIndex: 1,
    acceptedAnswers: ['buzz', 'buzz lightyear', 'lightyear'],
    funFact: 'Buzz Lightyear was named in tribute to Apollo 11 astronaut Buzz Aldrin.',
  },
  {
    id: 'pop-22',
    category: 'Pop Culture',
    prompt: 'Which iconic British rock band recorded the albums "Abbey Road" and "Sgt. Pepper’s"?',
    choices: ['The Rolling Stones', 'The Beatles', 'Queen', 'Pink Floyd'],
    answerIndex: 1,
    acceptedAnswers: ['the beatles', 'beatles'],
    funFact: 'The Abbey Road zebra-crosswalk cover photo was shot in just 10 minutes outside the studio.',
  },
  {
    id: 'pop-23',
    category: 'Pop Culture',
    prompt: 'Which city-building video game series lets mayors zone residential, commercial, and industrial tiles?',
    choices: ['SimCity', 'Pac-Man', 'Portal', 'Doom'],
    answerIndex: 0,
    acceptedAnswers: ['simcity', 'sim city', 'cities skylines'],
    funFact: 'Will Wright created SimCity in 1989 after realizing he enjoyed building maps more than bombing them.',
  },
  {
    id: 'pop-24',
    category: 'Pop Culture',
    prompt: 'In "Stranger Things", what is the eerie parallel dimension beneath Hawkins called?',
    choices: ['The Shadow Realm', 'The Upside Down', 'The Nether', 'The Rift'],
    answerIndex: 1,
    acceptedAnswers: ['upside down', 'the upside down'],
    funFact: 'The kids name it the Upside Down by flipping their Dungeons & Dragons board over.',
  },

  // EXTRA HISTORY (his-8 through his-24)
  {
    id: 'his-8',
    category: 'History',
    prompt: 'Which massive amphitheater in Rome hosted gladiator contests in ancient times?',
    choices: ['Parthenon', 'Colosseum', 'Pantheon', 'Acropolis'],
    answerIndex: 1,
    acceptedAnswers: ['colosseum', 'the colosseum', 'coliseum'],
    funFact: 'Completed in 80 AD, the Colosseum could seat over 50,000 spectators.',
  },
  {
    id: 'his-9',
    category: 'History',
    prompt: 'Which famous ship struck an iceberg and sank on its maiden voyage in April 1912?',
    choices: ['Lusitania', 'RMS Titanic', 'Queen Mary', 'Britannic'],
    answerIndex: 1,
    acceptedAnswers: ['titanic', 'rms titanic', 'the titanic'],
    funFact: 'The wreck of the Titanic wasn’t discovered on the Atlantic seafloor until 1985.',
  },
  {
    id: 'his-10',
    category: 'History',
    prompt: 'Who was the first President of the United States?',
    choices: ['Thomas Jefferson', 'John Adams', 'George Washington', 'Benjamin Franklin'],
    answerIndex: 2,
    acceptedAnswers: ['george washington', 'washington'],
    funFact: 'Washington was inaugurated in New York City in 1789 before Washington, D.C. was built.',
  },
  {
    id: 'his-11',
    category: 'History',
    prompt: 'Which ancient trade network linked China with the Mediterranean world for centuries?',
    choices: ['Amber Road', 'Silk Road', 'Spice Trail', 'Gold Route'],
    answerIndex: 1,
    acceptedAnswers: ['silk road', 'the silk road'],
    funFact: 'Besides silk and spices, the Silk Road carried paper, compasses, art, and astronomy.',
  },
  {
    id: 'his-12',
    category: 'History',
    prompt: 'Which Renaissance polymath painted the "Mona Lisa" and sketched flying machines?',
    choices: ['Raphael', 'Leonardo da Vinci', 'Botticelli', 'Galileo'],
    answerIndex: 1,
    acceptedAnswers: ['leonardo da vinci', 'da vinci', 'leonardo'],
    funFact: 'Da Vinci wrote many of his notebook pages in mirror-image handwriting from right to left.',
  },
  {
    id: 'his-13',
    category: 'History',
    prompt: 'In which country was the Great Wall built across centuries to protect northern borders?',
    choices: ['Japan', 'Mongolia', 'China', 'Korea'],
    answerIndex: 2,
    acceptedAnswers: ['china'],
    funFact: 'All branches of the Great Wall combined measure over 21,000 kilometers long.',
  },
  {
    id: 'his-14',
    category: 'History',
    prompt: 'Which famous barrier dividing a European capital fell in November 1989?',
    choices: ['Hadrian’s Wall', 'Berlin Wall', 'Iron Wall', 'Vienna Wall'],
    answerIndex: 1,
    acceptedAnswers: ['berlin wall', 'the berlin wall'],
    funFact: 'The Berlin Wall had stood for 28 years separating East and West Berlin.',
  },
  {
    id: 'his-15',
    category: 'History',
    prompt: 'Who were the two American bicycle mechanics who achieved powered airplane flight in 1903?',
    choices: ['The Warner Brothers', 'The Wright Brothers', 'The Lumière Brothers', 'The Montgolfier Brothers'],
    answerIndex: 1,
    acceptedAnswers: ['wright brothers', 'the wright brothers', 'orville and wilbur wright'],
    funFact: 'Their historic first flight at Kitty Hawk lasted 12 seconds and covered 36 meters.',
  },
  {
    id: 'his-16',
    category: 'History',
    prompt: 'Which ancient writing system of Egypt used pictorial symbols carved on temple walls?',
    choices: ['Cuneiform', 'Hieroglyphics', 'Runes', 'Sanskrit'],
    answerIndex: 1,
    acceptedAnswers: ['hieroglyphics', 'hieroglyphs', 'egyptian hieroglyphs'],
    funFact: 'The Rosetta Stone unlocked hieroglyphics because it repeated the same decree in three scripts.',
  },
  {
    id: 'his-17',
    category: 'History',
    prompt: 'Which French landmark tower was built as the entrance arch for the 1889 World’s Fair?',
    choices: ['Arc de Triomphe', 'Eiffel Tower', 'Louvre Pyramid', 'Notre-Dame'],
    answerIndex: 1,
    acceptedAnswers: ['eiffel tower', 'the eiffel tower'],
    funFact: 'The Eiffel Tower was originally intended to be dismantled after 20 years!',
  },
  {
    id: 'his-18',
    category: 'History',
    prompt: 'Which medieval document signed in 1215 limited the power of England’s King John?',
    choices: ['Domesday Book', 'Magna Carta', 'Treaty of Paris', 'Bayeux Charter'],
    answerIndex: 1,
    acceptedAnswers: ['magna carta', 'the magna carta'],
    funFact: 'Magna Carta means "Great Charter" in Latin and inspired modern constitutional law.',
  },
  {
    id: 'his-19',
    category: 'History',
    prompt: 'Which Roman city was buried under volcanic ash when Mount Vesuvius erupted in 79 AD?',
    choices: ['Carthage', 'Pompeii', 'Sparta', 'Verona'],
    answerIndex: 1,
    acceptedAnswers: ['pompeii'],
    funFact: 'The thick layer of ash preserved Pompeii’s streets, bakeries, and mosaics for nearly 1,700 years.',
  },
  {
    id: 'his-20',
    category: 'History',
    prompt: 'Who became the first human to journey into outer space aboard Vostok 1 in 1961?',
    choices: ['Neil Armstrong', 'Yuri Gagarin', 'John Glenn', 'Buzz Aldrin'],
    answerIndex: 1,
    acceptedAnswers: ['yuri gagarin', 'gagarin'],
    funFact: 'Gagarin completed a full orbit of Earth in 108 minutes on April 12, 1961.',
  },
  {
    id: 'his-21',
    category: 'History',
    prompt: 'Which Queen of Egypt was famous for her alliances with Julius Caesar and Mark Antony?',
    choices: ['Nefertiti', 'Hatshepsut', 'Cleopatra', 'Boudica'],
    answerIndex: 2,
    acceptedAnswers: ['cleopatra', 'cleopatra vii'],
    funFact: 'Cleopatra spoke at least seven languages and was the first Ptolemaic ruler to learn Egyptian.',
  },
  {
    id: 'his-22',
    category: 'History',
    prompt: 'Which towering marble mausoleum in Agra, India, was commissioned by Emperor Shah Jahan?',
    choices: ['Red Fort', 'Taj Mahal', 'Hawa Mahal', 'Amber Fort'],
    answerIndex: 1,
    acceptedAnswers: ['taj mahal', 'the taj mahal'],
    funFact: 'Roughly 20,000 artisans worked for over two decades to complete the Taj Mahal.',
  },
  {
    id: 'his-23',
    category: 'History',
    prompt: 'Which inventor is widely credited with patenting the first practical telephone in 1876?',
    choices: ['Thomas Edison', 'Alexander Graham Bell', 'Guglielmo Marconi', 'James Watt'],
    answerIndex: 1,
    acceptedAnswers: ['alexander graham bell', 'bell', 'graham bell'],
    funFact: 'Bell’s first transmitted words were to his assistant: "Mr. Watson, come here, I want to see you."',
  },
  {
    id: 'his-24',
    category: 'History',
    prompt: 'Which ancient Greek city-state is considered the birthplace of democracy?',
    choices: ['Sparta', 'Corinth', 'Athens', 'Thebes'],
    answerIndex: 2,
    acceptedAnswers: ['athens'],
    funFact: 'The word "democracy" comes from the Greek "demos" (people) and "kratos" (power).',
  },

  // EXTRA WORD PUZZLES (wrd-9 through wrd-24)
  {
    id: 'wrd-9',
    category: 'Word Puzzles',
    prompt: 'Riddle: The more you take away from me, the bigger I get. What am I?',
    choices: ['A Shadow', 'A Hole', 'A Cloud', 'A Debt'],
    answerIndex: 1,
    acceptedAnswers: ['hole', 'a hole', 'pit'],
    funFact: 'Just like every unbuilt plot in Quiz City before its first foundation snaps in!',
  },
  {
    id: 'wrd-10',
    category: 'Word Puzzles',
    prompt: 'Unscramble this city landmark word: "C H A R I T E C T"',
    choices: ['Architect', 'Character', 'Chartrite', 'Charioter'],
    answerIndex: 0,
    acceptedAnswers: ['architect'],
    funFact: 'From Greek "arkhi-" (chief) and "tekton" (builder).',
  },
  {
    id: 'wrd-11',
    category: 'Word Puzzles',
    prompt: 'Which 7-letter word reads the same forwards and backwards (a palindrome)?',
    choices: ['Racecar', 'Skyline', 'Lantern', 'Compass'],
    answerIndex: 0,
    acceptedAnswers: ['racecar', 'race car'],
    funFact: 'R-A-C-E-C-A-R is symmetrical around the center letter E.',
  },
  {
    id: 'wrd-12',
    category: 'Word Puzzles',
    prompt: 'Riddle: What has keys that open no locks, space without a room, and lets you enter without going inside?',
    choices: ['A Piano', 'A Keyboard', 'A Map', 'A Compass'],
    answerIndex: 1,
    acceptedAnswers: ['keyboard', 'a keyboard'],
    funFact: 'You might even be using one right now to type trivia answers!',
  },
  {
    id: 'wrd-13',
    category: 'Word Puzzles',
    prompt: 'Missing Piece Word: "P E N T _ _ U S E" (luxury apartment on the top floor)',
    choices: ['Penthouse', 'Pentmouse', 'Pentlouse', 'Pentrouse'],
    answerIndex: 0,
    acceptedAnswers: ['penthouse', 'ho'],
    funFact: 'Originally, a penthouse was simply a small lean-to shed built on a roof.',
  },
  {
    id: 'wrd-14',
    category: 'Word Puzzles',
    prompt: 'Anagrams: Rearrange the letters of "EARTH" to spell a vital human organ.',
    choices: ['Heart', 'Hater', 'Rheat', 'Thera'],
    answerIndex: 0,
    acceptedAnswers: ['heart'],
    funFact: 'Just move the H from the end of EARTH to the front to get HEART.',
  },
  {
    id: 'wrd-15',
    category: 'Word Puzzles',
    prompt: 'Riddle: What has hands and a face, yet cannot clap or smile?',
    choices: ['A Statue', 'A Clock', 'A Portrait', 'A Robot'],
    answerIndex: 1,
    acceptedAnswers: ['clock', 'a clock', 'watch', 'a watch'],
    funFact: 'Tier 11 in Quiz City crowns your plot with a glowing four-faced Civic Clocktower!',
  },
  {
    id: 'wrd-16',
    category: 'Word Puzzles',
    prompt: 'What common English word is always spelled incorrectly in every dictionary?',
    choices: ['Awkward', 'Incorrectly', 'Misspelled', 'Unusual'],
    answerIndex: 1,
    acceptedAnswers: ['incorrectly'],
    funFact: 'Literally spelled I-N-C-O-R-R-E-C-T-L-Y!',
  },
  {
    id: 'wrd-17',
    category: 'Word Puzzles',
    prompt: 'Unscramble this construction word: "F U N D O A T I O N"',
    choices: ['Fountain', 'Foundation', 'Infusion', 'Donation'],
    answerIndex: 1,
    acceptedAnswers: ['foundation'],
    funFact: 'Every towering skyscraper begins with a rock-solid foundation.',
  },
  {
    id: 'wrd-18',
    category: 'Word Puzzles',
    prompt: 'Riddle: I speak without a mouth and hear without ears. I have no body, yet I come alive with wind. What am I?',
    choices: ['A Whisper', 'An Echo', 'A Song', 'A Shadow'],
    answerIndex: 1,
    acceptedAnswers: ['echo', 'an echo'],
    funFact: 'Echoes happen when sound waves bounce off hard canyon or building walls.',
  },
  {
    id: 'wrd-19',
    category: 'Word Puzzles',
    prompt: 'Missing Piece Word: "L A N D _ _ R K" (an iconic recognizable structure)',
    choices: ['Landpark', 'Landmark', 'Landbark', 'Landlark'],
    answerIndex: 1,
    acceptedAnswers: ['landmark', 'ma'],
    funFact: 'Landmarks originally meant visible geographic markers guiding travelers and sailors.',
  },
  {
    id: 'wrd-20',
    category: 'Word Puzzles',
    prompt: 'Which word contains all five standard vowels (A, E, I, O, U) in alphabetical order?',
    choices: ['Facetious', 'Education', 'Equation', 'Dialogue'],
    answerIndex: 0,
    acceptedAnswers: ['facetious', 'abstemious'],
    funFact: 'F-A-c-E-t-I-O-U-s hits A, E, I, O, and U in exact A-to-U sequence!',
  },
  {
    id: 'wrd-21',
    category: 'Word Puzzles',
    prompt: 'Riddle: What goes up and never comes down?',
    choices: ['A Balloon', 'Your Age', 'A Rocket', 'Smoke'],
    answerIndex: 1,
    acceptedAnswers: ['age', 'your age'],
    funFact: 'Unlike puzzle pieces dropping into Quiz City, your age only climbs upward.',
  },
  {
    id: 'wrd-22',
    category: 'Word Puzzles',
    prompt: 'Anagrams: Rearrange the letters of "ASTRONOMER" to spell a famous two-word cosmic phrase.',
    choices: ['Moon Starer', 'Star Roamer', 'Mars Tenor', 'No More Star'],
    answerIndex: 0,
    acceptedAnswers: ['moon starer', 'moonstarer'],
    funFact: 'ASTRONOMER and MOON STARER share the exact same 10 letters!',
  },
  {
    id: 'wrd-23',
    category: 'Word Puzzles',
    prompt: 'Riddle: What has a neck without a head and two arms without hands?',
    choices: ['A Bottle', 'A Shirt', 'A Guitar', 'A River'],
    answerIndex: 1,
    acceptedAnswers: ['shirt', 'a shirt', 'sweater', 'jacket'],
    funFact: 'A shirt has a collar/neck and two sleeves/arms.',
  },
  {
    id: 'wrd-24',
    category: 'Word Puzzles',
    prompt: 'Missing Piece Word: "M E T R O _ _ L I S" (a bustling major city)',
    choices: ['Metropolis', 'Metrobolis', 'Metrololis', 'Metrosolis'],
    answerIndex: 0,
    acceptedAnswers: ['metropolis', 'po'],
    funFact: 'Metropolis comes from ancient Greek for "mother city."',
  },
  ...GEOGRAPHY_EXPANSION,
  ...SCIENCE_EXPANSION,
  ...POP_CULTURE_EXPANSION,
  ...HISTORY_EXPANSION,
  ...WORD_PUZZLES_EXPANSION,
];

const CUSTOM_STORAGE_KEY = 'missing-piece-quiz-city-custom-questions-v1';

export function loadCustomQuestions(): Question[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (q) =>
        q &&
        typeof q.id === 'string' &&
        typeof q.prompt === 'string' &&
        Array.isArray(q.choices) &&
        q.choices.length === 4,
    );
  } catch {
    return [];
  }
}

export function saveCustomQuestions(questions: Question[]) {
  try {
    window.localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(questions));
  } catch {
    // Ignore storage quota errors
  }
}

function shuffleQuestionChoices(question: Question): Question {
  const hasLockedLastChoice = question.choices.some((choice) =>
    /^(all|none) of (these|the above)$/i.test(choice.trim()),
  );
  if (hasLockedLastChoice) {
    return question;
  }

  const indexed = question.choices.map((text, idx) => ({
    text,
    isCorrect: idx === question.answerIndex,
  }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  const newAnswerIndex = indexed.findIndex((item) => item.isCorrect);
  return {
    ...question,
    choices: [
      indexed[0].text,
      indexed[1].text,
      indexed[2].text,
      indexed[3].text,
    ],
    answerIndex: newAnswerIndex >= 0 ? newAnswerIndex : question.answerIndex,
  };
}

export function shuffleQuestions(pool: Question[], count: number): Question[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy
    .slice(0, Math.min(count, copy.length))
    .map(shuffleQuestionChoices);
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

const CHOICE_LETTERS = ['a', 'b', 'c', 'd'];
const CHOICE_NUMBERS = ['1', '2', '3', '4'];

/**
 * Case-insensitive fuzzy answer matcher.
 * Accepts choice letters (A-D), numbers (1-4), exact choice text, accepted synonyms,
 * or typo-tolerant fuzzy matches for multi-character answers.
 */
export function isAnswerCorrect(rawInput: string, question: Question): boolean {
  const norm = normalizeText(rawInput);
  if (!norm) return false;

  const correctLetter = CHOICE_LETTERS[question.answerIndex];
  const correctNumber = CHOICE_NUMBERS[question.answerIndex];

  // Direct letter or number match (e.g., "b", "2", "option b")
  if (
    norm === correctLetter ||
    norm === correctNumber ||
    norm === `option ${correctLetter}` ||
    norm === `choice ${correctLetter}`
  ) {
    return true;
  }

  // If the user explicitly typed a different single letter A-D or number 1-4, reject fast
  if (CHOICE_LETTERS.includes(norm) || CHOICE_NUMBERS.includes(norm)) {
    return false;
  }

  const targets = [
    normalizeText(question.choices[question.answerIndex]),
    ...question.acceptedAnswers.map(normalizeText),
  ].filter(Boolean);

  for (const target of targets) {
    if (norm === target) return true;
    // Allow substring match when user types a short chat sentence like "its canberra!"
    if (target.length >= 4 && norm.includes(target)) return true;
    // Allow slight typos via Levenshtein distance
    const maxDist = target.length >= 8 ? 2 : target.length >= 5 ? 1 : 0;
    if (maxDist > 0 && levenshtein(norm, target) <= maxDist) {
      return true;
    }
  }

  return false;
}

export interface SimulatedViewer {
  username: string;
  skill: number; // 0.45..0.92 probability of answering right
  colorHex: string;
  accentHex: string;
}

export const PLOT_PALETTE: Array<{ colorHex: string; accentHex: string }> = [
  { colorHex: '#f43f5e', accentHex: '#fda4af' }, // Coral
  { colorHex: '#0d9488', accentHex: '#5eead4' }, // Teal
  { colorHex: '#f59e0b', accentHex: '#fde68a' }, // Amber
  { colorHex: '#4f46e5', accentHex: '#a5b4fc' }, // Indigo
  { colorHex: '#10b981', accentHex: '#6ee7b7' }, // Emerald
  { colorHex: '#0284c7', accentHex: '#7dd3fc' }, // Sky
  { colorHex: '#ea580c', accentHex: '#fdba74' }, // Tangerine
  { colorHex: '#9333ea', accentHex: '#d8b4fe' }, // Violet
  { colorHex: '#e11d48', accentHex: '#fecdd3' }, // Rose
  { colorHex: '#0891b2', accentHex: '#67e8f9' }, // Cyan
  { colorHex: '#ca8a04', accentHex: '#fef08a' }, // Gold Ochre
  { colorHex: '#2563eb', accentHex: '#93c5fd' }, // Cobalt
];

export const SIMULATED_VIEWERS: SimulatedViewer[] = [
  { username: 'PixelMomo', skill: 0.86, ...PLOT_PALETTE[0] },
  { username: 'KaitoBuilds', skill: 0.82, ...PLOT_PALETTE[1] },
  { username: 'SunnyTaco', skill: 0.72, ...PLOT_PALETTE[2] },
  { username: 'JigsawJen', skill: 0.89, ...PLOT_PALETTE[3] },
  { username: 'NoraDraws', skill: 0.77, ...PLOT_PALETTE[4] },
  { username: 'ZedPlays', skill: 0.68, ...PLOT_PALETTE[5] },
  { username: 'MochiPop', skill: 0.79, ...PLOT_PALETTE[6] },
  { username: 'BrickMaster', skill: 0.84, ...PLOT_PALETTE[7] },
  { username: 'LunaQuiz', skill: 0.88, ...PLOT_PALETTE[8] },
  { username: 'TheoCraft', skill: 0.65, ...PLOT_PALETTE[9] },
  { username: 'BobaByte', skill: 0.74, ...PLOT_PALETTE[10] },
  { username: 'CinderFox', skill: 0.71, ...PLOT_PALETTE[11] },
  { username: 'PipSqueak', skill: 0.62, ...PLOT_PALETTE[0] },
  { username: 'AstraNova', skill: 0.81, ...PLOT_PALETTE[3] },
  { username: 'CloverBit', skill: 0.75, ...PLOT_PALETTE[4] },
  { username: 'WaffleKing', skill: 0.69, ...PLOT_PALETTE[2] },
  { username: 'SoraSky', skill: 0.83, ...PLOT_PALETTE[5] },
  { username: 'TobyTiles', skill: 0.76, ...PLOT_PALETTE[1] },
  { username: 'MinaSpark', skill: 0.79, ...PLOT_PALETTE[7] },
  { username: 'OllieVibe', skill: 0.64, ...PLOT_PALETTE[6] },
];

export const CHAT_HYPE_REACTIONS = [
  'That snap animation is so clean!',
  'Let’s gooo, roof piece unlocked!',
  'Ooh close one!',
  'My neighborhood is looking cozy',
  'Wait I knew that one!!',
  'Golden piece!!',
  'Building a whole skyline here',
  'Next question bring it on!',
];
