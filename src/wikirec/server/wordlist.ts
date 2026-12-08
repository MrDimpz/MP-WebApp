export class TrieNode {
  children: Map<string, TrieNode> = new Map();
  isWord = false;
}

export class Trie {
  root = new TrieNode();
  wordCount = 0;

  insert(word: string) {
    const clean = word.trim().toLowerCase();
    if (!clean || !/^[a-z]+$/.test(clean)) return;
    let node = this.root;
    for (const ch of clean) {
      let next = node.children.get(ch);
      if (!next) {
        next = new TrieNode();
        node.children.set(ch, next);
      }
      node = next;
    }
    if (!node.isWord) {
      node.isWord = true;
      this.wordCount++;
    }
  }

  has(word: string): boolean {
    let node = this.root;
    for (const ch of word) {
      const next = node.children.get(ch);
      if (!next) return false;
      node = next;
    }
    return node.isWord;
  }

  hasPrefix(prefix: string): boolean {
    let node = this.root;
    for (const ch of prefix) {
      const next = node.children.get(ch);
      if (!next) return false;
      node = next;
    }
    return true;
  }
}

export const STOPLIST = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'of', 'to', 'in',
  'on', 'at', 'by', 'for', 'with', 'as', 'is', 'are', 'was', 'were', 'be', 'been',
  'being', 'am', 'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would',
  'shall', 'should', 'can', 'could', 'may', 'might', 'must', 'this', 'that',
  'these', 'those', 'it', 'its', 'they', 'them', 'their', 'there', 'here',
  'he', 'she', 'we', 'you', 'your', 'his', 'her', 'him', 'me', 'my', 'our',
  'who', 'whom', 'whose', 'which', 'what', 'when', 'where', 'why', 'how',
  'not', 'no', 'so', 'than', 'too', 'very', 'just', 'also', 'such', 'into',
  'from', 'about', 'after', 'before', 'over', 'under', 'between', 'through',
  'during', 'while', 'because', 'although', 'though', 'since', 'until',
  'one', 'two', 'three', 'first', 'second', 'new', 'old', 'other',
  'some', 'any', 'all', 'each', 'every', 'most', 'many', 'much', 'more',
  'less', 'few', 'several', 'both', 'either', 'neither',
]);

// Curated high-frequency Common words (Zipf >= 4.2)
const COMMON_WORDS_RAW = `
time year people way day man thing woman life child world school state family student group country problem hand part place case week company system program question work government number night point home water room mother area money story fact month lot right study book eye job word business issue side kind head house service friend father power hour game line end member law car city community name president team minute idea kid body information back parent face others level office door health person art war history party result change morning reason research girl guy moment air teacher force education foot boy age policy process music market sense serviceplan college interest death experience effect use class control care field development role effort rate heart drug show leader light voice wife police mind price report decision son view relationship town road arm difference value building action model season society tax director position player agree record paper space ground form event official matter center couple site project hit base activity star table need court produce eat teach oil sytuations cost industry figure street image phone data picture practice piece land product doctor wall patient worker news test movie north love support technology step baby computer type attention film tree source organization choose look century evidence window difficult listen cultureillion plan আচরণ
able acid aged also area army away baby back ball band bank base bath bear beat bell belt best bill bird blow blue boat body bomb bond bone book boom枚 boot born boss both bowl bulk burn bush busy call calm came camp card care Carl case cash cast cell chat chip city clad claim clay clean clear club coal coat code cold come cook cool cope copy core cost crew crop dark data date dawn days dead deal dean dear debt deep deny desk dial dick diet disc disk does done door dose down draw drew drop drug dual duke dust duty each earn ease east easy edge else even ever evil exit face fact fail fair fall farm fast fate fear feed feel feet fell felt file fill film find fine fire firm fish five flat fled flew flowfood foot ford form fort four free from fuel full fund gain game gate gave gear gene gift girl give glad goal goes gold golf gone good gray grew grey grow gulf hair half hall hand hang hard harm hate have head hear heat held hell help here hero high hill hire hold hole holy home hope horn host hour huge hung hunt hurt idea inch into iron item jack jane jean john join jump jury just keen keep kent kept kick kill kind king knee knew know lack lady laid lake land lane last late lead left less life lift like line link list live load loan lock logo long look lord lose loss lost loud love luck made mail main make male mall many mark mass matt meal mean meat meet menu mere mess Emi mile milk mill mind mine miss mode mood moon more most move much must name navy near neck need news next nice nick nine none norm nose note okay once only onto open oral area
planet star galaxy orbit solar lunar eclipse comet asteroid meteor nebula cosmos gravity telescope rocket satellite launch shuttle station astronaut module probe crater surface atmosphere oxygen carbon nitrogen hydrogen heliumiron nickel copper silver gold metal crystal mineral rock stone magma lava volcano earthquake fault plate tectonic ocean sea wave tide current reef island coast shore beach sand cliff canyon valley river stream lake pond glacier ice snow rain cloud storm wind hurricane tornado climate weather season spring summer autumn winter forest woods jungle desert tundra meadow prairie savanna plant tree leaf root bark trunk branch seed flower petal pollen grass moss fern fungus mushroom animal mammal reptile amphibian bird insect spider fish shark whale dolphin seal otter bear wolf fox deer lion tiger leopard cheetah elephant rhino hippo giraffe zebra horse donkey camel sheep goat pig cow bull dog cat mouse rat squirrel rabbit hare bat eagle hawk owl falcon parrot penguin swan duck goose frog toad snake lizard turtle crocodile alligator crab lobster shrimp octopus squid snail worm bee wasp ant butterfly moth beetle fly mosquito
science physics chemistry biology astronomy geology ecology genetics evolution anatomy medicine surgery vaccine virus bacteria cell tissue organ brain heart lung liver kidney stomach muscle bone nerve blood artery vein artery hormone enzyme protein vitamin mineral calorie nutrient diet exercise fitness sport game match tournament league champion medal trophy score goal point pass shot kick throw catch run jump swim dive cycle race track court field stadium arena gym pool coach referee fan crowd team club player captain uniform helmet glove boot racket bat ball net post ring bell whistle clock timer watch calendar schedule planner journal diary letter note page chapter volume library archive museum gallery theater cinema stage screen actor actress director producer writer author poet artist painter sculptor composer musician singer dancer orchestra band choir symphony concert opera ballet drama comedy tragedy novel poem essay article review biography history legend myth folklore tradition custom culture language dialect alphabet grammar vocabulary dictionary encyclopedia translation
`.trim().split(/\s+/);

// Rare encyclopedic words (3.0 <= Zipf < 4.2)
const RARE_WORDS_RAW = `
alchemy archive artifact asteroid aurora basilica biosphere broccoli calligraphy catapult cathedral centrifuge chronicle citadel clarinet Cobalt coliseum compass concerto conduit constellation corridor crucible cryptogram curvature cylinder cypress labyrinth latitude longitude magnetism manuscript marathon mechanism meridian metaphor meteorite microbes millennium mineralogy monolith季 monument mosaic nebula obsidian odometerelisk orchestra origami paradigm paradox parchment pavilion pendulum peninsula pergola permafrost petroglyph phenomenon phoneme photon pinnacle plankton plateau polarity porcelain portcullis positron precipice predator prelude prism prodigy prophecy protocol pulsar pyramid quadrant quarantineasar quaternion quicksilver quintessence radiation barometer biosphere boulevard cartography catalyst cavern celestial chameleon chandelier charisma chronicleinnamon cipher cloister coalescent cobblestone colloquium combustion compendium concentric confluence conservatory contagion continuum contraband conundrum convection copernican corollary cosmogony cosmology counterweight cratered crescendo crystalline culinary curvature cybernetic cyclotron
archipelago bioluminescence luminescence photosynthesis chemosynthesis metamorphosis symbiosis osmosis diffusion refraction diffraction interference polarization spectroscopy chromatography electrophoresis centrifugation distillation calcination sublimation condensation evaporation precipitation crystallization polymerization fermentation pasteurization sterilization immunization vaccination inoculation gestation hibernation estivation migration echolocation navigation triangulation radiolarian foraminifera stromatolite trilobite ammonite archaeopteryx megalodon mastodon mammoth sabertooth Neanderthal Paleolithic Mesolithic Neolithic Bronze Iron Antiquity Medieval Renaissance Enlightenment Industrial Modern Postmodern Romanticism Impressionism Expressionism Cubism Surrealism Futurism Minimalism Brutalism Baroque Rococo Gothic Neoclassical Byzantine Romanesque Ottoman Mughal Ming Qing Tokugawa Meiji Hellenistic Ptolemaic Seleucid Maurya Gupta Abbasid Umayyad Fatimid Mamluk Safavid Timurid Carolingian Merovingian Plantagenet Tudor Stuart Habsburg Romanov Bourbon
`.trim().split(/\s+/);

// Ultra-rare words (Zipf < 3.0)
const ULTRA_WORDS_RAW = `
abiogenesis archaeoastronomy bathyscaphe birefringence biostratigraphy chromatophore chronolect circumvallation clathrate coccolithophore cryovolcanism dendrochronology диагенез eigenstate electroreception endosymbiosis epiphenomenon estremophile euchromatin exobiology ferromagnetism fluorophore geochronology glottochronology gravitropism halophile heliophysics hemocyanin heterochromatin hydrostatics hyperfine ichnology ignimbrite interferometry isostasy karyotype kymograph libration lithification magnetosphere mechanoreception megafauna magnetohydrodynamics metasomatism microgravity мімесис morphogen mycorrhiza nucleosynthesis oceanography odontocete olfaction ommatidium ontogeny ophiolite organogenesis paleoclimatology paleomagnetism palynology panspermia parsec pathognomonic pedogenesis perihelion petrology piezoelectrics planimal plasmonics pleiotropy pneumatophore poikilotherm polynyas protostar pyroclastic radiolaria regolith rheology SapirWhorf seismology selenography sericulture solifluction sonoluminescence spallation speleology stoichiometrics stratigraphy stromatolites superfluidity synapomorphy taphonomy technosignature tektite thermocline thermohaline thigmotropism tokamak triboluminescence тропосфера vitrification xenolith zeugma zoogeography
quasar pulsar magnetar blazar neutron baryon lepton boson hadron quark gluon tachyon neutrino graviton antimatter singularity eventhorizon Schwarzschild Hawking Chandrasekhar Oppenheimer Feynman Dirac Schrodinger Heisenberg Planck Maxwell Faraday Ampere Volta Ohm Joule Watt Kelvin Celsius Fahrenheit Rankine Avogadro Boltzmann Doppler Coriolis Foucault Mercator Fibonacci Euclid Pythagoras Archimedes Eratosthenes Hipparchus Ptolemy Copernicus Kepler Galileo Newton Leibniz Euler Gauss Riemann Lobachevsky Poincaré Hilbert Gödel Turing Shannon VonNeumann Lovelace Babbage Boole DeMorgan Venn Bayes Markov MonteCarlo Fourier Laplace Lagrange Legendre Bessel Chebyshev Hermite Hyperbola Parabola Ellipse Cycloid Epicycloid Catenary Brachistochrone Tautochrone KleinMoebius Torus Polyhedron Tetrahedron Octahedron Dodecahedron Icosahedron Tesseract Simplex Manifold Topology Homology Cohomology Homotopy Isomorphism Homeomorphism Diffeomorphism Automorphism Endomorphism Epimorphism Monomorphism Functor Monad Groupoid Semigroup Monoid Quasigroup Loop Ring Field Module Vector Tensor Spinor Bivector Multivector Clifford Grassmann LieAlgebra
`.trim().split(/\s+/);

// Additional 3-7 letter common grid building blocks so 8-connected grids always have rich solvable paths
const GRID_CORE_WORDS = `
ace act add age ago aid aim air ale all amp and ant any ape apt arc are ark arm art ash ask ate awe axe
bad bag ban bar bat bay bed bee beg bet bid big bin bit契 bow box boy bra bud bug bum bun bus but buy
cab cad cam can cap car cat caw cay cel cep chi cid cig cis cob cod cog col con coo cop cor cos cot cow cox coy coz cub cud cue cup cur cut
dab dad dag dah dak dal dam dan dap daw day deb dee def del den dev dew dex dey dib did die dif dig dim din dip dis dit div doc doe dog dol dom don doo dop dor dos dot dow dry dub dud due dug duh dui dun duo dup dye
ear eat ebb eco eds eel eff efs eft egg ego eke eld elf elk ell elm els eme ems emu end eng ens eon era ere erg ern err ers ess eta eth eve ewe eye
fab fad fag fan far fas fat fax fay fed fee feh fem fen fer fes fet feu few fey fez fib fid fie fig fil fin fir fit fix fiz flu fly fob foe fog foh fon fop for fou fox foy fro fry fub fud fug fum fun fur
gab gad gae gag gal gam gan gap gar gas gat gay ged gee gel gem gen get gey ghi gib gid gie gig gin gip gis git gnu goa gob god goo gor gos got gox goy gul gum gun gut guv guy gym gyp
had hae hag hah haj ham hao hap has hat haw hay heh hem hen hep her hes het hew hex hey hic hid hie him hin hip his hit hmm hob hod hoe hog hon hop hos hot how hoy hub hue hug huh hum hun hup hut hyp
ice ich ick icy ids iff ifs igg ilk ill imp ink inn ins ion ire irk ism its ivy
jab jag jam jar jaw jay jee jet jeu jew jib jig jin job joe jog jot jow joy jug jun jus jut
kab kae kaf kas kat kay kea kef keg ken kep kex key khi kid kif kin kip kir kis kit koa kob koi kop kor kos kue kye
lab lac lad lag lah lam lap lar las lat lav law lax lay lea led lee leg lei lek Let leu lev lex ley lib lid lie lin lip lis lit lob log loo lop lor lot low lox lug lum luv lux lye
mac mad mae mag man map mar mas mat maw max may med meg mel mem men met mew mho mib mic mid mig mil mim mir mis mix moa mob moc mod moe mog moi mol mom mon moo mop mor mos mot mow mud mug mum mun mus mut myc
nab nae nag nah nam nan nap naw nay neb nee net new nib nil nim nip nit nix nob nod nog noh nom noo nor nos not now nth nub nug nun nus nut
oaf oak oar oat oba obe obi oca oda odd ode ods oes off oft ohm oho ohs oil oka oke old ole oms one ono ons ooh oot ope ops opt ora orb orc ore ors ort ose oud our out ova owe owl own oxo oxy
pac pad pah pal pam pan pap par pas pat paw pax pay pea pec ped pee peg peh pen pep per pes pet pew phi pht pia pic pie pig pin pip pis pit piu pix ply pod poh poi pol pom poo pop pot pow pox pro pry psi pub pud pug pul pun pup pur pus put pya pye pyx
qat qis qua
rad rag rah rai raj ram ran rap ras rat raw rax ray reb rec red ree ref reg rei rem rep res ret rev rex rho ria rib rid rif rig rim rin rip rob roc rod roe rom roo rot row rub rue rug rum run rut rya rye
sab sac sad sae sag sal sap sat sau saw sax say sea sec see seg sei sel sen ser set sew sex sha she shh shy sib sic sim sin sip sir sis sit six ska ski sky sly sob sod sogoh sol som son sop sos sot sou sow sox soy spa spy sri sty sub sud sue suk sum sun sup suq syn
tab tad tae tag taj tam tan tao tap tar tas tat tau tav taw tax tea ted tee teg tel ten tet tew the tho thy tic tie til tin tip tis tit tod toe tog tom ton too top tor tot tow toy try tsk tub tug tui tum tun tup tut tux twa two tye
udo ugh uke ulu umm ump uns upo ups urb urd urn urp use uta ute uts
vac van var vas vat vau vav vaw vee veg vet vex via vid vie vig vim vin vis voe vow vox vug vum
wab wad wae wag wan wap war was wat waw wax way web wed wee wen wet wha who why wig win wis wit wiz woe wog wok won woo wop wos wot wow wry wud wye wyn
xis
yad yah yak yam yap yar yaw yay yea yeh yen yep yes yet yew yid yin yip yob yod yok yom yon you yow yuk yum yup
zag zap zas zax zed zee zek zep zig zin zip zit zoa zoo zuz zzz
starters starling stardom starlight starlit starlet stargaze Starship
planetarium planetary planchette
galaxies galactic
scientist scientific sciences
historian historical histories
mountainous mountaineer mountains
oceanic oceanographer oceans
architecture architectural architect
philosopher philosophical philosophy
literature literary literal
electrical electricity electron electronics
magnetic magnetism magnetometer
chemical chemist chemicals
biological biologist organism organisms
astronomer astronomical astrophysics
geological geologist geography geographic
democracy democratic republic constitutional
revolution revolutionary evolutionary
civilization civilized ancient classical medieval
instrument instrumental orchestra symphony musical composer
paintings painter sculpture sculptor artistic gallery museum
discovery discoveries invention inventor laboratory experiment
atmosphere atmospheric climate weather tropical arctic antarctic
continent continental peninsula archipelago islander
mediterranean atlantic pacific caribbean himalayan amazonian
emperor empress empire kingdom dynasty monarch monarchy parliament
cathedral monastery temple sanctuary pyramid monument ruin
railroad railway locomotive steamship aviation aircraft spacecraft
telegraph telephone television broadcast satellite wireless network
algorithm computer software hardware processor database encryption
`.trim().split(/\s+/);

export interface WikiArticleSeed {
  title: string;
  category: string;
  extract: string;
  url: string;
  titleWords: string[];
  keywords: string[];
}

export interface SeasonalWikiArticleSeed extends WikiArticleSeed {
  seasonTag?: 'halloween' | 'christmas' | 'easter' | 'autumn' | 'winter' | 'spring' | 'summer' | 'general';
}

export const CURATED_WIKI_ARTICLES: SeasonalWikiArticleSeed[] = [
  // Halloween & Late October Curated Articles
  {
    title: 'Carved Jack Lantern Pumpkin',
    category: 'Halloween & Folklore',
    seasonTag: 'halloween',
    extract: 'A jack-o-lantern is a carved lantern, most commonly made from a pumpkin, turnip, or rutabaga, associated with the holiday of Halloween. Originating in Irish and Scottish folklore surrounding the legend of Stingy Jack and wandering spectral lights, carved pumpkins glow on doorsteps every October.',
    url: 'https://en.wikipedia.org/wiki/Jack-o%27-lantern',
    titleWords: ['carved', 'jack', 'lantern', 'pumpkin'],
    keywords: ['halloween', 'autumn', 'candle', 'flame', 'night', 'ghost', 'spirit', 'carve', 'seed', 'orange', 'gourd', 'harvest', 'october', 'light', 'dark', 'mask', 'treat', 'folklore', 'myth', 'glow'],
  },
  {
    title: 'Ancient Celtic Samhain Festival',
    category: 'Halloween & History',
    seasonTag: 'halloween',
    extract: 'Samhain is a Gaelic seasonal festival observed from sunset on October 31 to November 1, marking the end of the harvest season and the beginning of winter. In Celtic tradition, the boundary between this world and the Otherworld thinned at Samhain, inspiring bonfires, guising, and modern Halloween customs.',
    url: 'https://en.wikipedia.org/wiki/Samhain',
    titleWords: ['ancient', 'celtic', 'samhain', 'festival'],
    keywords: ['harvest', 'winter', 'autumn', 'fire', 'bonfire', 'feast', 'spirit', 'ghost', 'mask', 'costume', 'apple', 'nut', 'night', 'october', 'custom', 'folk', 'hearth', 'hill', 'flame', 'dark'],
  },
  {
    title: 'Gothic Vampire Folklore Legend',
    category: 'Folklore & Literature',
    seasonTag: 'halloween',
    extract: 'A vampire is a mythical creature in folklore that subsists by feeding on the vital essence of the living. Popularized in Gothic fiction by John Polidori and Bram Stoker classic novel Dracula, vampire legends blend Eastern European superstition with Victorian nocturnal mystery.',
    url: 'https://en.wikipedia.org/wiki/Vampire',
    titleWords: ['gothic', 'vampire', 'folklore', 'legend'],
    keywords: ['night', 'castle', 'bat', 'shadow', 'fang', 'cape', 'blood', 'moon', 'grave', 'crypt', 'coffins', 'garlic', 'silver', 'mirror', 'myth', 'novel', 'dark', 'count', 'mist', 'sleep'],
  },
  {
    title: 'Sleepy Hollow Headless Horseman',
    category: 'Autumn Folklore & Tales',
    seasonTag: 'halloween',
    extract: 'The Legend of Sleepy Hollow by Washington Irving tells the story of schoolmaster Ichabod Crane and his midnight encounter with the Headless Horseman, a ghostly Hessian trooper said to ride through the autumn woods in search of his missing head.',
    url: 'https://en.wikipedia.org/wiki/The_Legend_of_Sleepy_Hollow',
    titleWords: ['sleepy', 'hollow', 'headless', 'horseman'],
    keywords: ['horse', 'rider', 'bridge', 'woods', 'forest', 'night', 'pumpkin', 'ghost', 'tale', 'legend', 'autumn', 'valley', 'church', 'moon', 'shadow', 'lantern', 'chase', 'fear', 'folklore', 'story'],
  },
  // Christmas & Winter Curated Articles
  {
    title: 'Evergreen Christmas Tree Tradition',
    category: 'Christmas & Winter',
    seasonTag: 'christmas',
    extract: 'A Christmas tree is a decorated tree, usually an evergreen conifer such as a spruce, pine, or fir, associated with the celebration of Christmas. Originating in Renaissance Germany, trees are illuminated with fairy lights, glass baubles, tinsel, and a shining star or angel at the crown.',
    url: 'https://en.wikipedia.org/wiki/Christmas_tree',
    titleWords: ['evergreen', 'christmas', 'tree', 'tradition'],
    keywords: ['pine', 'spruce', 'fir', 'branch', 'needle', 'star', 'angel', 'light', 'tinsel', 'gift', 'snow', 'winter', 'carol', 'wreath', 'holly', 'candle', 'green', 'gold', 'red', 'feast'],
  },
  {
    title: 'Arctic Reindeer Winter Sleigh',
    category: 'Winter & Holiday Lore',
    seasonTag: 'christmas',
    extract: 'In festive folklore, Santa Claus rides a magical flying sleigh pulled by reindeer across the Christmas Eve sky to deliver gifts. Real Arctic reindeer are remarkably adapted to polar winters with hollow insulating fur, wide hooves for snow, and ultraviolet vision.',
    url: 'https://en.wikipedia.org/wiki/Santa_Claus%27s_reindeer',
    titleWords: ['arctic', 'reindeer', 'winter', 'sleigh'],
    keywords: ['snow', 'ice', 'north', 'pole', 'bell', 'roof', 'chimney', 'gift', 'toy', 'sack', 'antler', 'herd', 'tundra', 'frost', 'cold', 'night', 'star', 'flight', 'magic', 'carol'],
  },
  // Easter & Spring Curated Articles
  {
    title: 'Decorated Painted Easter Eggs',
    category: 'Easter & Springtime',
    seasonTag: 'easter',
    extract: 'Easter eggs are decorated eggs given to celebrate Easter and the arrival of springtime. Across cultures, traditions range from intricately wax-resisted Ukrainian pysanky and Imperial Faberge jeweled eggs to chocolate eggs hidden in garden hunts by the Easter Bunny.',
    url: 'https://en.wikipedia.org/wiki/Easter_egg',
    titleWords: ['decorated', 'painted', 'easter', 'eggs'],
    keywords: ['spring', 'basket', 'rabbit', 'bunny', 'hunt', 'garden', 'flower', 'lily', 'tulip', 'candy', 'shell', 'paint', 'dye', 'color', 'gold', 'ribbon', 'chick', 'nest', 'grass', 'feast'],
  },
  // General Encyclopedic Articles
  {
    title: 'Solar Eclipse Phenomenon',
    category: 'Astronomy & Space',
    seasonTag: 'general',
    extract: 'A solar eclipse occurs when the Moon passes between Earth and the Sun, obscuring the view of the Sun from a small part of the Earth, either totally or partially. During totality, the solar corona shimmers in the darkened sky while diamond ring effects appear along the lunar limb.',
    url: 'https://en.wikipedia.org/wiki/Solar_eclipse',
    titleWords: ['solar', 'eclipse', 'phenomenon'],
    keywords: ['moon', 'earth', 'sun', 'shadow', 'corona', 'orbit', 'lunar', 'light', 'totality', 'planet', 'sky', 'star', 'dark', 'ring', 'phase', 'align', 'space', 'view', 'time', 'path'],
  },
  {
    title: 'Great Barrier Coral Reef',
    category: 'Marine Ecology',
    seasonTag: 'general',
    extract: 'The Great Barrier Reef is the world largest coral reef system composed of over two thousand individual reefs and nine hundred islands stretching across the Coral Sea off the coast of Queensland, Australia. Built by billions of tiny organisms known as coral polyps, it supports extraordinary marine biodiversity.',
    url: 'https://en.wikipedia.org/wiki/Great_Barrier_Reef',
    titleWords: ['great', 'barrier', 'coral', 'reef'],
    keywords: ['ocean', 'sea', 'island', 'coast', 'water', 'marine', 'fish', 'shark', 'whale', 'turtle', 'sand', 'wave', 'tide', 'shell', 'life', 'dive', 'deep', 'blue', 'warm', 'tropics'],
  },
  {
    title: 'Ancient Library of Alexandria',
    category: 'Ancient History',
    seasonTag: 'general',
    extract: 'The Great Library of Alexandria in Egypt was one of the largest and most significant libraries of the ancient world. Functioning as a major center of Hellenistic scholarship under the Ptolemaic dynasty, it housed hundreds of thousands of papyrus scrolls covering mathematics, astronomy, literature, and medicine.',
    url: 'https://en.wikipedia.org/wiki/Library_of_Alexandria',
    titleWords: ['ancient', 'library', 'alexandria'],
    keywords: ['book', 'scroll', 'egypt', 'history', 'scholar', 'read', 'write', 'text', 'king', 'port', 'fire', 'stone', 'hall', 'study', 'wise', 'math', 'star', 'poet', 'greek', 'harbor'],
  },
  {
    title: 'Northern Aurora Borealis Lights',
    category: 'Atmospheric Physics',
    seasonTag: 'general',
    extract: 'An aurora, often called the northern lights or aurora borealis, is a natural light display in Earth sky predominantly seen in high-latitude regions around the Arctic and Antarctic. Auroras display dynamic curtains, rays, spirals, and flickers caused by solar wind disturbances in the magnetosphere.',
    url: 'https://en.wikipedia.org/wiki/Aurora',
    titleWords: ['northern', 'aurora', 'lights'],
    keywords: ['sky', 'night', 'glow', 'green', 'solar', 'wind', 'pole', 'arctic', 'ice', 'snow', 'cold', 'star', 'field', 'storm', 'ray', 'band', 'wave', 'atom', 'gas', 'ion'],
  },
  {
    title: 'Monarch Butterfly Migration',
    category: 'Entomology & Nature',
    seasonTag: 'autumn',
    extract: 'Monarch butterfly migration is the phenomenon in which millions of monarch butterflies travel thousands of miles across North America from southern Canada to overwintering mountain forests in central Mexico, navigating by a sun compass and circadian clock.',
    url: 'https://en.wikipedia.org/wiki/Monarch_butterfly_migration',
    titleWords: ['monarch', 'butterfly', 'migration'],
    keywords: ['wing', 'flight', 'insect', 'flower', 'plant', 'leaf', 'tree', 'forest', 'south', 'north', 'wind', 'sun', 'warm', 'cold', 'orange', 'black', 'gold', 'nest', 'egg', 'path'],
  },
  {
    title: 'Voyager Interstellar Space Probe',
    category: 'Space Exploration',
    seasonTag: 'general',
    extract: 'The Voyager program launched twin robotic probes, Voyager 1 and Voyager 2, to study the outer planets Jupiter, Saturn, Uranus, and Neptune before crossing the heliopause into interstellar space carrying the Golden Record.',
    url: 'https://en.wikipedia.org/wiki/Voyager_program',
    titleWords: ['voyager', 'space', 'probe'],
    keywords: ['star', 'planet', 'orbit', 'moon', 'ring', 'saturn', 'jupiter', 'solar', 'radio', 'signal', 'disk', 'gold', 'record', 'earth', 'launch', 'rocket', 'flight', 'deep', 'craft', 'camera'],
  },
  {
    title: 'Machu Picchu Inca Citadel',
    category: 'World Heritage',
    seasonTag: 'general',
    extract: 'Machu Picchu is a fifteenth-century Inca citadel located in the Eastern Cordillera of southern Peru high on a mountain ridge above the Sacred Valley. Built with dry-stone walls fitted without mortar, it aligns with astronomical solstices and mountain peaks.',
    url: 'https://en.wikipedia.org/wiki/Machu_Picchu',
    titleWords: ['machu', 'picchu', 'inca', 'citadel'],
    keywords: ['peru', 'andes', 'stone', 'ridge', 'peak', 'valley', 'temple', 'terrace', 'cloud', 'ruin', 'empire', 'trail', 'gold', 'sun', 'river', 'mountain', 'ancient', 'wall', 'king', 'llama'],
  },
  {
    title: 'Mariana Trench Ocean Floor',
    category: 'Oceanography',
    seasonTag: 'general',
    extract: 'The Mariana Trench is an oceanic trench located in the western Pacific Ocean east of the Mariana Islands. It is the deepest known oceanic trench on Earth, plunging to Challenger Deep nearly eleven thousand meters below sea level under crushing pressure.',
    url: 'https://en.wikipedia.org/wiki/Mariana_Trench',
    titleWords: ['mariana', 'trench', 'ocean', 'floor'],
    keywords: ['deep', 'pacific', 'water', 'crust', 'plate', 'pressure', 'dark', 'abyss', 'sub', 'dive', 'vent', 'fish', 'crab', 'shrimp', 'sea', 'floor', 'earth', 'depth', 'island', 'sonar'],
  },
  {
    title: 'Rosetta Stone Egyptian Script',
    category: 'Archaeology',
    seasonTag: 'general',
    extract: 'The Rosetta Stone is a granodiorite stele inscribed with three versions of a decree issued in Memphis, Egypt in 196 BC. Because the decree appears in ancient Egyptian hieroglyphs, Demotic script, and Ancient Greek, it provided the vital key to deciphering hieroglyphics.',
    url: 'https://en.wikipedia.org/wiki/Rosetta_Stone',
    titleWords: ['rosetta', 'stone', 'script'],
    keywords: ['egypt', 'greek', 'carve', 'tablet', 'symbol', 'read', 'king', 'priest', 'temple', 'museum', 'code', 'word', 'text', 'scholar', 'history', 'royal', 'slab', 'nile', 'delta', 'glyph'],
  },
  {
    title: 'Mount Vesuvius Volcanic Eruption',
    category: 'Geology & History',
    seasonTag: 'general',
    extract: 'Mount Vesuvius is a stratovolcano on the Gulf of Naples in Campania, Italy. It is best known for its catastrophic eruption in AD 79 that buried the Roman cities of Pompeii and Herculaneum beneath layers of volcanic ash and pumice.',
    url: 'https://en.wikipedia.org/wiki/Mount_Vesuvius',
    titleWords: ['mount', 'vesuvius', 'volcanic', 'eruption'],
    keywords: ['lava', 'ash', 'smoke', 'crater', 'italy', 'naples', 'roman', 'city', 'ruin', 'magma', 'rock', 'cone', 'fire', 'cloud', 'quake', 'slope', 'earth', 'heat', 'bay', 'stone'],
  },
  {
    title: 'Hubble Space Telescope',
    category: 'Astronomy & Optics',
    seasonTag: 'general',
    extract: 'The Hubble Space Telescope is a space telescope launched into low Earth orbit in 1990. Orbiting above the distortion of Earth atmosphere, its mirror captures sharp deep-field images of distant galaxies, nebulae, and star clusters.',
    url: 'https://en.wikipedia.org/wiki/Hubble_Space_Telescope',
    titleWords: ['hubble', 'space', 'telescope'],
    keywords: ['orbit', 'mirror', 'lens', 'star', 'galaxy', 'nebula', 'light', 'cosmos', 'deep', 'field', 'planet', 'launch', 'shuttle', 'solar', 'panel', 'image', 'sky', 'dark', 'comet', 'moon'],
  },
  {
    title: 'Amazon Tropical Rainforest Basin',
    category: 'Ecology & Geography',
    seasonTag: 'general',
    extract: 'The Amazon rainforest is a moist broadleaf tropical forest covering most of the Amazon basin in South America. Fed by the mighty Amazon River, its dense canopy shelters jaguars, macaws, river dolphins, and millions of insect and plant species.',
    url: 'https://en.wikipedia.org/wiki/Amazon_rainforest',
    titleWords: ['amazon', 'tropical', 'basin'],
    keywords: ['river', 'tree', 'canopy', 'jungle', 'rain', 'green', 'leaf', 'bird', 'macaw', 'jaguar', 'monkey', 'frog', 'vine', 'plant', 'brazil', 'wild', 'humid', 'water', 'earth', 'wood'],
  },
  {
    title: 'Silk Road Ancient Trade',
    category: 'World History',
    seasonTag: 'general',
    extract: 'The Silk Road was a vast network of Eurasian trade routes active from the second century BC until the mid-fifteenth century. Caravans carried silk, spices, paper, glass, tea, and ideas between East Asia, Persia, Arabia, and the Mediterranean.',
    url: 'https://en.wikipedia.org/wiki/Silk_Road',
    titleWords: ['silk', 'road', 'ancient', 'trade'],
    keywords: ['camel', 'desert', 'oasis', 'spice', 'gold', 'tea', 'paper', 'cloth', 'china', 'persia', 'market', 'city', 'route', 'path', 'horse', 'jade', 'glass', 'silver', 'coin', 'travel'],
  },
  {
    title: 'Panama Canal Shipping Route',
    category: 'Civil Engineering',
    seasonTag: 'general',
    extract: 'The Panama Canal is an artificial waterway in Panama connecting the Atlantic Ocean with the Pacific Ocean across the Isthmus of Panama. Massive lock chambers lift ocean vessels up to Gatun Lake and lower them back to sea level.',
    url: 'https://en.wikipedia.org/wiki/Panama_Canal',
    titleWords: ['panama', 'canal', 'shipping', 'route'],
    keywords: ['ship', 'lock', 'water', 'lake', 'ocean', 'sea', 'port', 'cargo', 'trade', 'gate', 'bridge', 'steel', 'river', 'coast', 'basin', 'vessel', 'hull', 'dock', 'zone', 'earth'],
  },
  {
    title: 'Yellowstone Geothermal Geyser Park',
    category: 'Natural Wonders',
    seasonTag: 'general',
    extract: 'Yellowstone National Park sits atop a massive volcanic caldera in the western United States. Famous for Old Faithful, prismatic hot springs, steaming fumaroles, and wild herds of bison and wolves, it was established as the first national park in 1872.',
    url: 'https://en.wikipedia.org/wiki/Yellowstone_National_Park',
    titleWords: ['geyser', 'park', 'spring'],
    keywords: ['steam', 'hot', 'pool', 'bison', 'wolf', 'bear', 'elk', 'pine', 'forest', 'river', 'canyon', 'falls', 'rock', 'heat', 'earth', 'vent', 'basin', 'wild', 'trail', 'lake'],
  },
  {
    title: 'Terracotta Army Clay Warriors',
    category: 'Chinese Archaeology',
    seasonTag: 'general',
    extract: 'The Terracotta Army is a collection of thousands of life-sized clay sculptures depicting the armies of Qin Shi Huang, the first Emperor of China. Buried near his mausoleum in Xi an, each soldier features unique facial expressions, armor, and weapons.',
    url: 'https://en.wikipedia.org/wiki/Terracotta_Army',
    titleWords: ['army', 'clay', 'warriors'],
    keywords: ['china', 'tomb', 'statue', 'horse', 'chariot', 'sword', 'spear', 'armor', 'emperor', 'pit', 'earth', 'kiln', 'paint', 'bronze', 'guard', 'rank', 'face', 'stone', 'dig', 'relic'],
  },
  {
    title: 'Sahara Desert Sand Dunes',
    category: 'World Geography',
    seasonTag: 'general',
    extract: 'The Sahara is a vast desert spanning North Africa from the Atlantic coast to the Red Sea. Its landscapes include towering golden sand seas called ergs, rocky plateaus, dry river valleys, and palm-fringed desert oases.',
    url: 'https://en.wikipedia.org/wiki/Sahara',
    titleWords: ['sahara', 'desert', 'sand', 'dunes'],
    keywords: ['africa', 'sun', 'heat', 'dry', 'wind', 'dune', 'oasis', 'palm', 'camel', 'rock', 'dust', 'storm', 'night', 'star', 'cold', 'salt', 'well', 'caravan', 'ridge', 'gold'],
  },
  {
    title: 'Eiffel Tower Iron Lattice',
    category: 'Architecture & Landmarks',
    seasonTag: 'general',
    extract: 'The Eiffel Tower is a wrought-iron lattice tower standing on the Champ de Mars in Paris, France. Designed by engineer Gustave Eiffel for the 1889 World Fair, it rises over three hundred meters above the Seine River.',
    url: 'https://en.wikipedia.org/wiki/Eiffel_Tower',
    titleWords: ['eiffel', 'tower', 'iron', 'lattice'],
    keywords: ['paris', 'france', 'steel', 'rivet', 'arch', 'view', 'deck', 'lift', 'light', 'sparkle', 'night', 'river', 'park', 'city', 'tall', 'spire', 'radio', 'beam', 'fair', 'art'],
  },
  {
    title: 'Galapagos Island Giant Tortoise',
    category: 'Evolutionary Biology',
    seasonTag: 'general',
    extract: 'The Galapagos Islands are a volcanic archipelago straddling the equator in the Pacific Ocean. Their isolated wildlife—including giant tortoises, marine iguanas, and Darwin finches—inspired Charles Darwin theory of evolution by natural selection.',
    url: 'https://en.wikipedia.org/wiki/Gal%C3%A1pagos_Islands',
    titleWords: ['galapagos', 'island', 'giant', 'tortoise'],
    keywords: ['finch', 'bird', 'shell', 'iguana', 'seal', 'lava', 'rock', 'ocean', 'beagle', 'darwin', 'reef', 'coast', 'wild', 'species', 'plant', 'cactus', 'wave', 'sand', 'crater', 'life'],
  },
  {
    title: 'Stonehenge Prehistoric Ring Monument',
    category: 'Prehistoric Archaeology',
    seasonTag: 'general',
    extract: 'Stonehenge is a prehistoric monument on Salisbury Plain in Wiltshire, England. Its iconic outer ring of vertical sarsen standing stones topped with horizontal lintels aligns closely with sunrise on the summer solstice and sunset on the winter solstice.',
    url: 'https://en.wikipedia.org/wiki/Stonehenge',
    titleWords: ['ring', 'monument', 'stone'],
    keywords: ['circle', 'england', 'plain', 'sun', 'dawn', 'dusk', 'rock', 'slate', 'barrow', 'ditch', 'earth', 'ridge', 'sky', 'star', 'ancient', 'druid', 'myth', 'field', 'grass', 'hill'],
  },
  {
    title: 'Viking Longship Nordic Voyages',
    category: 'Medieval History',
    seasonTag: 'general',
    extract: 'Viking longships were sleek clinker-built wooden vessels used by Norse explorers, traders, and raiders across the North Atlantic. Shallow drafts allowed them to sail both open seas and shallow rivers from Scandinavia to Iceland, Greenland, and Vinland.',
    url: 'https://en.wikipedia.org/wiki/Longship',
    titleWords: ['viking', 'longship', 'nordic', 'voyages'],
    keywords: ['ship', 'oar', 'sail', 'mast', 'oak', 'wood', 'dragon', 'prow', 'shield', 'sea', 'fjord', 'storm', 'wave', 'north', 'ice', 'coast', 'river', 'trade', 'rune', 'helm'],
  },
  {
    title: 'Golden Gate Suspension Bridge',
    category: 'Iconic Engineering',
    seasonTag: 'general',
    extract: 'The Golden Gate Bridge is a suspension bridge spanning the Golden Gate strait between San Francisco Bay and the Pacific Ocean. Painted in vivid International Orange to stand out in coastal fog, its twin Art Deco steel towers are world-famous.',
    url: 'https://en.wikipedia.org/wiki/Golden_Gate_Bridge',
    titleWords: ['golden', 'gate', 'bridge'],
    keywords: ['bay', 'fog', 'cable', 'wire', 'tower', 'steel', 'orange', 'red', 'span', 'road', 'water', 'tide', 'wind', 'ship', 'coast', 'cliff', 'park', 'city', 'arch', 'deck'],
  },
  {
    title: 'Printing Press Movable Type',
    category: 'History of Invention',
    seasonTag: 'general',
    extract: 'Around 1440 in Mainz, Johannes Gutenberg introduced the mechanical movable-type printing press to Europe. Combining metal alloy type, oil-based ink, and a wooden screw press, it sparked the Printing Revolution and spread literacy worldwide.',
    url: 'https://en.wikipedia.org/wiki/Printing_press',
    titleWords: ['printing', 'press', 'movable', 'type'],
    keywords: ['book', 'page', 'ink', 'paper', 'metal', 'lead', 'letter', 'font', 'print', 'sheet', 'screw', 'wood', 'craft', 'read', 'word', 'copy', 'bind', 'quill', 'text', 'news'],
  },
  {
    title: 'Petra Rose Red Rock',
    category: 'Ancient Architecture',
    seasonTag: 'general',
    extract: 'Petra is an archaeological city in southern Jordan carved directly into rose-red sandstone cliffs by the Nabataeans. Entered through the narrow Siq canyon, its ornate Treasury facade and ingenious water conduits thrived along desert caravan routes.',
    url: 'https://en.wikipedia.org/wiki/Petra',
    titleWords: ['petra', 'rose', 'red', 'rock'],
    keywords: ['jordan', 'cliff', 'canyon', 'sand', 'stone', 'carve', 'tomb', 'temple', 'pillar', 'arch', 'water', 'canal', 'desert', 'trade', 'spice', 'ruin', 'cave', 'stair', 'sun', 'wall'],
  },
  {
    title: 'Giant Panda Bamboo Forest',
    category: 'Wildlife Conservation',
    seasonTag: 'general',
    extract: 'The giant panda is a black-and-white bear native to misty mountain bamboo forests in central China. Though classified as a carnivore, its diet consists almost entirely of bamboo shoots and leaves, grasped with a specialized wrist bone acting like a thumb.',
    url: 'https://en.wikipedia.org/wiki/Giant_panda',
    titleWords: ['giant', 'panda', 'bamboo', 'forest'],
    keywords: ['bear', 'black', 'white', 'fur', 'paw', 'claw', 'leaf', 'shoot', 'stem', 'mist', 'hill', 'china', 'cub', 'climb', 'tree', 'wild', 'chew', 'eat', 'nap', 'park'],
  },
  {
    title: 'Saturn Planetary Ice Rings',
    category: 'Planetary Science',
    seasonTag: 'general',
    extract: 'Saturn is the sixth planet from the Sun and the second-largest gas giant in the Solar System. Its prominent ring system consists of billions of water-ice particles and rocky debris orbiting alongside more than a hundred moons including Titan and Enceladus.',
    url: 'https://en.wikipedia.org/wiki/Saturn',
    titleWords: ['saturn', 'ice', 'rings'],
    keywords: ['planet', 'gas', 'giant', 'moon', 'titan', 'orbit', 'solar', 'dust', 'rock', 'band', 'storm', 'cloud', 'wind', 'gold', 'space', 'probe', 'star', 'sky', 'cold', 'core'],
  },
  {
    title: 'Venice Grand Lagoon Canals',
    category: 'European Cities',
    seasonTag: 'general',
    extract: 'Venice is a historic city in northeastern Italy built across more than a hundred small islands in a marshy Adriatic lagoon. Connected by stone footbridges and navigated by wooden gondolas and water buses, its palaces line the sweeping Grand Canal.',
    url: 'https://en.wikipedia.org/wiki/Venice',
    titleWords: ['venice', 'grand', 'lagoon', 'canals'],
    keywords: ['italy', 'water', 'boat', 'oar', 'bridge', 'island', 'stone', 'mask', 'glass', 'square', 'palace', 'bell', 'tower', 'sea', 'tide', 'dock', 'art', 'paint', 'arch', 'port'],
  },
  {
    title: 'Antarctica Frozen Polar Continent',
    category: 'Polar Geography',
    seasonTag: 'winter',
    extract: 'Antarctica is Earth southernmost and least-populated continent, encircling the geographic South Pole. Covered by an immense ice sheet holding most of the planet fresh water, its icy coasts host emperor penguins, seals, and international research stations.',
    url: 'https://en.wikipedia.org/wiki/Antarctica',
    titleWords: ['frozen', 'polar', 'continent'],
    keywords: ['ice', 'snow', 'cold', 'wind', 'pole', 'south', 'shelf', 'glacier', 'berg', 'seal', 'whale', 'bird', 'krill', 'frost', 'white', 'camp', 'sled', 'ocean', 'star', 'dark'],
  },
  {
    title: 'Honeybee Hive Pollination Dance',
    category: 'Entomology',
    seasonTag: 'general',
    extract: 'Honeybees live in highly organized colonies inside hexagonal beeswax honeycombs. Forager bees perform a waggle dance to communicate the exact direction and distance of nectar-rich flowers relative to the sun, pollinating vital crops worldwide.',
    url: 'https://en.wikipedia.org/wiki/Honey_bee',
    titleWords: ['honeybee', 'hive', 'dance'],
    keywords: ['bee', 'wax', 'comb', 'honey', 'queen', 'drone', 'wing', 'buzz', 'sting', 'pollen', 'flower', 'sweet', 'gold', 'cell', 'swarm', 'nectar', 'bloom', 'sun', 'plant', 'garden'],
  },
  {
    title: 'Grand Canyon Colorado River',
    category: 'Geological Formations',
    seasonTag: 'general',
    extract: 'The Grand Canyon is a steep-sided gorge carved by the Colorado River in northern Arizona. Exposing nearly two billion years of colorful sedimentary rock layers, its mile-deep cliffs shift from ochre and crimson to violet at sunrise and sunset.',
    url: 'https://en.wikipedia.org/wiki/Grand_Canyon',
    titleWords: ['grand', 'canyon', 'colorado', 'river'],
    keywords: ['rock', 'cliff', 'gorge', 'red', 'layer', 'stone', 'trail', 'rim', 'mule', 'raft', 'water', 'rapid', 'eagle', 'desert', 'sun', 'mesa', 'ridge', 'wall', 'view', 'deep'],
  },
  {
    title: 'Origami Japanese Paper Folding',
    category: 'Traditional Arts',
    seasonTag: 'general',
    extract: 'Origami is the Japanese art of paper folding, transforming a flat square sheet of paper into intricate sculptures without cuts or glue. Classic forms include the paper crane, lotus flower, frog, and geometric modular polyhedra.',
    url: 'https://en.wikipedia.org/wiki/Origami',
    titleWords: ['origami', 'japanese', 'paper', 'folding'],
    keywords: ['fold', 'crease', 'square', 'sheet', 'crane', 'bird', 'wing', 'star', 'box', 'art', 'craft', 'hand', 'angle', 'edge', 'line', 'shape', 'japan', 'silk', 'color', 'form'],
  },
  {
    title: 'Wright Brothers Powered Flight',
    category: 'Aviation History',
    seasonTag: 'general',
    extract: 'Orville and Wilbur Wright achieved the first controlled, sustained flight of a powered heavier-than-air aircraft near Kitty Hawk, North Carolina in December 1903. Their three-axis wing-warping control system laid the foundation for modern aviation.',
    url: 'https://en.wikipedia.org/wiki/Wright_brothers',
    titleWords: ['wright', 'brothers', 'powered', 'flight'],
    keywords: ['wing', 'plane', 'fly', 'sky', 'wind', 'dune', 'sand', 'wood', 'cloth', 'wire', 'prop', 'motor', 'pilot', 'glide', 'air', 'lift', 'tail', 'track', 'beach', 'bird'],
  },
  {
    title: 'Coral Atoll Pacific Lagoon',
    category: 'Marine Geography',
    seasonTag: 'general',
    extract: 'An atoll is a ring-shaped coral reef, island, or series of islets surrounding a sheltered central lagoon. Formed over millennia as volcanic islands slowly sink beneath tropical seas, atolls create vibrant turquoise havens for reef fish and seabirds.',
    url: 'https://en.wikipedia.org/wiki/Atoll',
    titleWords: ['coral', 'atoll', 'pacific', 'lagoon'],
    keywords: ['reef', 'ring', 'island', 'sand', 'palm', 'water', 'blue', 'tide', 'wave', 'fish', 'shell', 'shark', 'dive', 'boat', 'shore', 'ocean', 'sea', 'sun', 'warm', 'bird'],
  },
  {
    title: 'Chess Grandmaster Strategy Board',
    category: 'Mind Sports',
    seasonTag: 'general',
    extract: 'Chess is an abstract strategy board game played between two opponents on a checkered sixty-four-square grid. Each player commands sixteen pieces—including pawns, knights, bishops, rooks, a queen, and a king—seeking checkmate.',
    url: 'https://en.wikipedia.org/wiki/Chess',
    titleWords: ['chess', 'strategy', 'board'],
    keywords: ['king', 'queen', 'rook', 'knight', 'pawn', 'bishop', 'check', 'mate', 'move', 'rank', 'file', 'clock', 'game', 'play', 'white', 'black', 'square', 'match', 'trap', 'win'],
  },
  {
    title: 'Apollo Lunar Moon Landing',
    category: 'Spaceflight History',
    seasonTag: 'general',
    extract: 'Apollo 11 was the historic 1969 spaceflight that first landed humans on the Moon. Launched atop a Saturn V rocket, the lunar module Eagle touched down in the Sea of Tranquility as astronauts collected lunar rock samples and planted a flag.',
    url: 'https://en.wikipedia.org/wiki/Apollo_11',
    titleWords: ['apollo', 'lunar', 'moon', 'landing'],
    keywords: ['rocket', 'space', 'orbit', 'eagle', 'dust', 'crater', 'suit', 'boot', 'step', 'flag', 'earth', 'radio', 'crew', 'launch', 'stage', 'craft', 'star', 'sky', 'rock', 'sea'],
  },
  {
    title: 'Bioluminescent Glowing Ocean Waves',
    category: 'Marine Biology',
    seasonTag: 'general',
    extract: 'Bioluminescence is the production and emission of visible light by living organisms through a chemical reaction involving luciferin. In coastal oceans, microscopic dinoflagellates make breaking waves and boat wakes glow electric blue at night.',
    url: 'https://en.wikipedia.org/wiki/Bioluminescence',
    titleWords: ['glowing', 'ocean', 'waves'],
    keywords: ['light', 'glow', 'blue', 'night', 'sea', 'wave', 'shore', 'beach', 'dark', 'spark', 'jelly', 'squid', 'fish', 'cell', 'deep', 'flash', 'reef', 'water', 'tide', 'neon'],
  },
  {
    title: 'Angkor Wat Temple Complex',
    category: 'Southeast Asian Heritage',
    seasonTag: 'general',
    extract: 'Angkor Wat is a vast stone temple complex in northern Cambodia originally constructed in the early twelfth century by the Khmer Empire. Surrounded by a wide moat, its five lotus-bud towers and carved bas-relief galleries stand among jungle trees.',
    url: 'https://en.wikipedia.org/wiki/Angkor_Wat',
    titleWords: ['angkor', 'wat', 'temple', 'complex'],
    keywords: ['stone', 'tower', 'moat', 'water', 'carve', 'wall', 'lotus', 'tree', 'root', 'jungle', 'dawn', 'sun', 'ruin', 'king', 'hall', 'gate', 'bridge', 'arch', 'statue', 'gold'],
  },
  {
    title: 'Espresso Coffee Bean Roasting',
    category: 'Culinary Arts',
    seasonTag: 'general',
    extract: 'Coffee is a brewed beverage prepared from roasted seeds of tropical Coffea cherries grown across equatorial highlands. Roasting transforms green beans into aromatic dark gems whose oils and flavors produce espresso, cappuccino, and pour-over brews.',
    url: 'https://en.wikipedia.org/wiki/Coffee',
    titleWords: ['espresso', 'coffee', 'bean', 'roasting'],
    keywords: ['roast', 'brew', 'cup', 'mug', 'steam', 'foam', 'milk', 'crema', 'grind', 'mill', 'aroma', 'dark', 'warm', 'cafe', 'seed', 'plant', 'cherry', 'taste', 'sip', 'morning'],
  },
  {
    title: 'Great Wall Northern China',
    category: 'Ancient Fortifications',
    seasonTag: 'general',
    extract: 'The Great Wall of China is a series of stone, brick, and tamped-earth fortifications winding across mountain ridges and steppes of northern China. Built over centuries by successive dynasties, watchtowers relayed beacon smoke signals across valleys.',
    url: 'https://en.wikipedia.org/wiki/Great_Wall_of_China',
    titleWords: ['great', 'wall', 'northern', 'china'],
    keywords: ['brick', 'stone', 'tower', 'ridge', 'hill', 'gate', 'pass', 'guard', 'smoke', 'fire', 'step', 'stair', 'wind', 'mist', 'empire', 'border', 'fort', 'path', 'mountain', 'sky'],
  },
  {
    title: 'Sunken Titanic Ocean Liner',
    category: 'Maritime History',
    seasonTag: 'general',
    extract: 'RMS Titanic was a British passenger ocean liner built in Belfast that sank in the North Atlantic Ocean during her maiden voyage in April 1912 after striking an iceberg. Her wreck was discovered nearly four kilometers beneath the waves in 1985.',
    url: 'https://en.wikipedia.org/wiki/Titanic',
    titleWords: ['sunken', 'titanic', 'ocean', 'liner'],
    keywords: ['ship', 'hull', 'deck', 'bow', 'stern', 'funnel', 'steam', 'ice', 'berg', 'sea', 'cold', 'night', 'star', 'boat', 'radio', 'signal', 'wreck', 'deep', 'bell', 'port'],
  },
  {
    title: 'Chocolate Cacao Bean Harvest',
    category: 'Food & Botanicals',
    seasonTag: 'general',
    extract: 'Chocolate is made from the fermented, dried, and roasted seeds of the tropical cacao tree. Prized by ancient Maya and Aztec civilizations as a spiced ceremonial drink, modern chocolatiers temper cocoa butter into smooth bars and truffles.',
    url: 'https://en.wikipedia.org/wiki/Chocolate',
    titleWords: ['chocolate', 'cacao', 'bean', 'harvest'],
    keywords: ['cocoa', 'sweet', 'dark', 'milk', 'bar', 'melt', 'pod', 'tree', 'seed', 'roast', 'sugar', 'spice', 'drink', 'cake', 'candy', 'cream', 'gold', 'rich', 'taste', 'maya'],
  },
  {
    title: 'Olympic Torch Summer Games',
    category: 'World Sports',
    seasonTag: 'general',
    extract: 'The Olympic Games are leading international sporting competitions inspired by ancient festivals held at Olympia in Greece. Athletes from over two hundred nations gather beneath the five interlocking rings to compete for gold, silver, and bronze medals.',
    url: 'https://en.wikipedia.org/wiki/Olympic_Games',
    titleWords: ['olympic', 'torch', 'summer', 'games'],
    keywords: ['flame', 'ring', 'gold', 'silver', 'bronze', 'medal', 'track', 'swim', 'jump', 'run', 'throw', 'team', 'arena', 'stadium', 'crown', 'laurel', 'greece', 'race', 'sport', 'win'],
  },
  {
    title: 'Lighthouse Coastal Warning Beacon',
    category: 'Maritime Navigation',
    seasonTag: 'general',
    extract: 'A lighthouse is a tall coastal tower designed to emit rotating beams of light through Fresnel lenses to guide mariners past rocky reefs, shoals, and harbor entrances. From the ancient Pharos of Alexandria to modern automated beacons, they guard sea lanes.',
    url: 'https://en.wikipedia.org/wiki/Lighthouse',
    titleWords: ['coastal', 'warning', 'beacon'],
    keywords: ['light', 'beam', 'lens', 'tower', 'cliff', 'rock', 'wave', 'storm', 'fog', 'horn', 'ship', 'sail', 'coast', 'shore', 'harbor', 'lamp', 'glass', 'stair', 'sea', 'night'],
  },
  {
    title: 'Redwood Coastal Giant Trees',
    category: 'Botany & Forests',
    seasonTag: 'general',
    extract: 'Coast redwoods along the misty Pacific coastline of northern California are the tallest living trees on Earth, soaring over one hundred meters high. Thick tannin-rich bark protects these ancient giants from forest fires and insects for two millennia.',
    url: 'https://en.wikipedia.org/wiki/Sequoia_sempervirens',
    titleWords: ['redwood', 'coastal', 'giant', 'trees'],
    keywords: ['tree', 'bark', 'trunk', 'wood', 'forest', 'fog', 'mist', 'fern', 'moss', 'cone', 'seed', 'root', 'shade', 'tall', 'green', 'grove', 'trail', 'rain', 'fire', 'ring'],
  },
  {
    title: 'Colosseum Roman Stone Arena',
    category: 'Classical Antiquity',
    seasonTag: 'general',
    extract: 'The Colosseum is a monumental elliptical amphitheatre in the heart of Rome built of travertine limestone, tuff, and brick-faced concrete. Completed in AD 80, its tiered arches and underground hypogeum hosted spectacles for fifty thousand spectators.',
    url: 'https://en.wikipedia.org/wiki/Colosseum',
    titleWords: ['colosseum', 'roman', 'stone', 'arena'],
    keywords: ['rome', 'italy', 'arch', 'vault', 'column', 'tier', 'seat', 'sand', 'floor', 'gate', 'crowd', 'brick', 'marble', 'ruin', 'empire', 'stage', 'tunnel', 'wall', 'ring', 'dome'],
  },
  {
    title: 'Origami Paper Crane Legend',
    category: 'Folklore & Culture',
    seasonTag: 'general',
    extract: 'In Japanese folklore, the red-crowned crane is a symbol of longevity and good fortune. Traditional legend holds that anyone who folds one thousand paper cranes strung together on threads will be granted a heartfelt wish for peace or healing.',
    url: 'https://en.wikipedia.org/wiki/One_thousand_origami_cranes',
    titleWords: ['paper', 'crane', 'legend'],
    keywords: ['bird', 'wing', 'fold', 'paper', 'wish', 'peace', 'hope', 'thread', 'string', 'color', 'japan', 'myth', 'story', 'gift', 'heart', 'sky', 'fly', 'luck', 'gold', 'silk'],
  },
];

let cachedTrie: Trie | null = null;
let cachedFreqMap: Map<string, number> | null = null;

export function getFrequencyMap(): Map<string, number> {
  if (cachedFreqMap) return cachedFreqMap;
  const map = new Map<string, number>();

  for (const raw of GRID_CORE_WORDS) {
    const w = raw.replace(/[^a-zA-Z]/g, '').toLowerCase();
    if (w.length >= 3) map.set(w, 4.6);
  }
  for (const raw of COMMON_WORDS_RAW) {
    const w = raw.replace(/[^a-zA-Z]/g, '').toLowerCase();
    if (w.length >= 3) map.set(w, 4.8);
  }
  for (const raw of RARE_WORDS_RAW) {
    const w = raw.replace(/[^a-zA-Z]/g, '').toLowerCase();
    if (w.length >= 4) map.set(w, 3.5);
  }
  for (const raw of ULTRA_WORDS_RAW) {
    const w = raw.replace(/[^a-zA-Z]/g, '').toLowerCase();
    if (w.length >= 4) map.set(w, 2.3);
  }
  for (const art of CURATED_WIKI_ARTICLES) {
    for (const w of art.titleWords) {
      const clean = w.toLowerCase();
      if (!map.has(clean)) map.set(clean, 3.8);
    }
    for (const w of art.keywords) {
      const clean = w.toLowerCase();
      if (!map.has(clean)) map.set(clean, 4.4);
    }
    const tokens = art.extract.toLowerCase().match(/[a-z]{3,12}/g) || [];
    for (const tok of tokens) {
      if (!map.has(tok)) {
        map.set(tok, tok.length >= 8 ? 2.7 : tok.length >= 6 ? 3.5 : 4.3);
      }
    }
  }

  cachedFreqMap = map;
  return map;
}

export function getTrie(): Trie {
  if (cachedTrie) return cachedTrie;
  const trie = new Trie();
  const freq = getFrequencyMap();
  for (const word of freq.keys()) {
    trie.insert(word);
  }
  cachedTrie = trie;
  return trie;
}

export function singularizeForTitleAlias(word: string): string | null {
  const w = String(word || '').toLowerCase();
  if (w.length < 4) return null;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('es') && (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('ses'))) {
    return w.slice(0, -2);
  }
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
    return w.slice(0, -1);
  }
  return null;
}

// Compute Easter Sunday (Meeus/Jones/Butcher algorithm) so Easter-season detection works for any year
function getEasterDate(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

// Return a rich, diverse list of Wikipedia article slugs tailored to the current calendar season/holiday
function getDateSeasonalWikiSlugs(now = new Date()): {
  label: string;
  seasonTag: SeasonalWikiArticleSeed['seasonTag'];
  slugs: string[];
} {
  const month = now.getMonth() + 1; // 1..12
  const day = now.getDate();
  const year = now.getFullYear();

  // Check proximity to Easter (within 14 days before to 5 days after Easter Sunday)
  const easter = getEasterDate(year);
  const easterMs = new Date(year, easter.month - 1, easter.day).getTime();
  const nowMs = new Date(year, month - 1, day).getTime();
  const daysFromEaster = Math.round((nowMs - easterMs) / (1000 * 60 * 60 * 24));

  if (daysFromEaster >= -14 && daysFromEaster <= 5) {
    return {
      label: 'Easter & Springtime',
      seasonTag: 'easter',
      slugs: [
        'Easter_egg',
        'Easter_Bunny',
        'Hot_cross_bun',
        'Fabergé_egg',
        'Paschal_candle',
        'Egg_rolling',
        'Spring_equinox',
        'Tulip_mania',
        'Cherry_blossom',
        'European_hare',
        'Daffodil',
        'Chocolate',
        'Vernal_pool',
        'Butterfly_gardening',
      ],
    };
  }

  // Halloween & Spooky Season (Oct 15 – Nov 2)
  if ((month === 10 && day >= 15) || (month === 11 && day <= 2)) {
    return {
      label: 'Halloween & Autumn Folklore',
      seasonTag: 'halloween',
      slugs: [
        'Jack-o%27-lantern',
        'Trick-or-treating',
        'Samhain',
        'Haunted_house',
        'Day_of_the_Dead',
        'Headless_Horseman',
        'Salem_witch_trials',
        'Gothic_fiction',
        'Vampire_folklore',
        'Werewolf',
        'Frankenstein',
        'Bram_Stoker',
        'Black_cat',
        'Ghost_ship',
        'Will-o%27-the-wisp',
        'Gargoyle',
        'Common_raven',
        'Barn_owl',
        'Autumn_leaf_color',
        'Apple_bobbing',
      ],
    };
  }

  // Bonfire Night / Mid-November / Thanksgiving (Nov 3 – Nov 30)
  if (month === 11) {
    return {
      label: 'Autumn & Harvest Season',
      seasonTag: 'autumn',
      slugs: [
        'Gunpowder_Plot',
        'Guy_Fawkes_Night',
        'Fireworks',
        'Thanksgiving',
        'Mayflower',
        'Cornucopia',
        'Wild_turkey',
        'Pumpkin_pie',
        'Cranberry',
        'Harvest_festival',
        'Autumn_leaf_color',
        'Bird_migration',
      ],
    };
  }

  // Christmas, Winter Solstice & New Year (Dec 1 – Jan 5)
  if (month === 12 || (month === 1 && day <= 5)) {
    return {
      label: 'Christmas & Winter Season',
      seasonTag: 'christmas',
      slugs: [
        'Christmas_tree',
        'Santa_Claus',
        'Reindeer',
        'Winter_solstice',
        'Snowflake',
        'The_Nutcracker',
        'Gingerbread_house',
        'Yule_log',
        'Mistletoe',
        'Christmas_carol',
        'Silent_Night',
        'Candy_cane',
        'Advent_calendar',
        'Christmas_market',
        'Sleigh',
        'Aurora',
        'New_Year%27s_Eve',
        'Auld_Lang_Syne',
      ],
    };
  }

  // Valentine's Day (Feb 1 – Feb 16)
  if (month === 2 && day <= 16) {
    return {
      label: "Valentine's & Romance",
      seasonTag: 'winter',
      slugs: [
        'Valentine%27s_Day',
        'Cupid',
        'Garden_rose',
        'Chocolate_truffle',
        'Love_letter',
        'Courtly_love',
        'Romeo_and_Juliet',
        'Mute_swan',
      ],
    };
  }

  // St. Patrick's Day & Early Spring (Mar 10 – Mar 25)
  if (month === 3 && day >= 10 && day <= 25) {
    return {
      label: "St. Patrick's & Spring Equinox",
      seasonTag: 'spring',
      slugs: [
        'Saint_Patrick%27s_Day',
        'Shamrock',
        'Leprechaun',
        'Celtic_mythology',
        'Spring_equinox',
        'Rainbow',
        'Cherry_blossom',
        'Giant%27s_Causeway',
      ],
    };
  }

  // General Seasonal Fallbacks by Month
  if (month >= 3 && month <= 5) {
    return {
      label: 'Spring & Nature',
      seasonTag: 'spring',
      slugs: [
        'Cherry_blossom',
        'Honey_bee',
        'Botanical_garden',
        'Rainforest',
        'Pollination',
        'Hummingbird',
        'Greenhouse',
        'Rainbow',
      ],
    };
  }
  if (month >= 6 && month <= 8) {
    return {
      label: 'Summer & Solstice',
      seasonTag: 'summer',
      slugs: [
        'Summer_solstice',
        'Stonehenge',
        'Coral_reef',
        'Bioluminescence',
        'Firefly',
        'Perseids',
        'Lighthouse',
        'Sandcastle',
      ],
    };
  }
  if (month >= 9 && month <= 10) {
    return {
      label: 'Autumn & Harvest',
      seasonTag: 'autumn',
      slugs: [
        'Autumn_leaf_color',
        'Harvest_festival',
        'Apple_orchard',
        'Monarch_butterfly_migration',
        'Equinox',
        'Deciduous_forest',
        'Jack-o%27-lantern',
        'Samhain',
      ],
    };
  }
  return {
    label: 'Winter & Polar Wonders',
    seasonTag: 'winter',
    slugs: [
      'Snowflake',
      'Aurora',
      'Glacier',
      'Polar_bear',
      'Emperor_penguin',
      'Iceberg',
      'Avalanche',
      'Winter_solstice',
    ],
  };
}

// Persistent non-repeating history of played Wikipedia articles (survives reloads & streams)
const RECENT_ARTICLES_STORAGE_KEY = 'mp_wikirec_recent_articles_v2';
const MAX_RECENT_HISTORY = 300;
let recentArticleTitles: string[] = loadPersistedRecentArticles();
let roundSelectionCounter = 0;

// Prefetched queue of genuine random English Wikipedia articles fetched in CORS-safe batches
let randomArticleQueue: WikiArticleSeed[] = [];
let prefetchInFlight: Promise<void> | null = null;

function loadPersistedRecentArticles(): string[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(RECENT_ARTICLES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .slice(-MAX_RECENT_HISTORY);
        }
      }
    }
  } catch {
    // Ignore storage errors in private browsing or SSR
  }
  return [];
}

function savePersistedRecentArticles() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        RECENT_ARTICLES_STORAGE_KEY,
        JSON.stringify(recentArticleTitles.slice(-MAX_RECENT_HISTORY))
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
      let val = 0;
      do {
        crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % maxExclusive;
    }
  } catch {
    // Fall back to Math.random
  }
  return Math.floor(Math.random() * maxExclusive);
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function normalizeArticleKey(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function markArticleUsed(title: string) {
  const norm = normalizeArticleKey(title);
  if (!norm) return;
  const existingIdx = recentArticleTitles.indexOf(norm);
  if (existingIdx !== -1) {
    recentArticleTitles.splice(existingIdx, 1);
  }
  recentArticleTitles.push(norm);
  if (recentArticleTitles.length > MAX_RECENT_HISTORY) {
    recentArticleTitles.splice(0, recentArticleTitles.length - MAX_RECENT_HISTORY);
  }
  savePersistedRecentArticles();
}

function isArticleRecentlyUsed(title: string): boolean {
  const norm = normalizeArticleKey(title);
  return norm.length > 0 && recentArticleTitles.includes(norm);
}

function isDisambiguationOrList(title: string, description: string, extract: string): boolean {
  const t = title.toLowerCase();
  const d = description.toLowerCase();
  const e = extract.toLowerCase();
  if (
    t.startsWith('list of ') ||
    t.startsWith('index of ') ||
    t.startsWith('outline of ') ||
    t.startsWith('timeline of ') ||
    t.startsWith('glossary of ') ||
    /^\d{3,4}(\s|$)/.test(t)
  ) {
    return true;
  }
  if (d.includes('disambiguation') || d.includes('wikimedia list article')) {
    return true;
  }
  if (e.includes('may refer to:') || e.includes('can refer to:')) {
    return true;
  }
  return false;
}

function buildArticleSeedFromWikiSummary(
  data: any,
  defaultCategory: string
): WikiArticleSeed | null {
  const rawTitle = String(data?.title || '')
    .replace(/\s*\([^)]*\)\s*/g, '')
    .replace(/_/g, ' ')
    .trim();
  const extract = String(data?.extract || '').trim();
  const description = String(data?.description || '').trim();
  if (!rawTitle || extract.length < 90) return null;
  if (isDisambiguationOrList(rawTitle, description, extract)) return null;

  const words = (rawTitle.toLowerCase().match(/[a-z]+/g) || []).filter(
    (w) => w.length >= 3 && w.length <= 9 && !STOPLIST.has(w)
  );
  const uniqueTitleWords = Array.from(new Set(words)).slice(0, 4);
  if (uniqueTitleWords.length < 1) return null;

  const extractTokens = (extract.toLowerCase().match(/[a-z]{4,10}/g) || []).filter(
    (w) => !STOPLIST.has(w)
  );
  if (extractTokens.length < 8) return null;

  return {
    title: rawTitle,
    category: description
      ? `${defaultCategory} · ${description.slice(0, 36)}`
      : defaultCategory,
    extract,
    url:
      data?.fullurl ||
      data?.content_urls?.desktop?.page ||
      `https://en.wikipedia.org/wiki/${encodeURIComponent(rawTitle.replace(/ /g, '_'))}`,
    titleWords: uniqueTitleWords,
    keywords: Array.from(new Set(extractTokens)).slice(0, 30),
  };
}

/**
 * Fetches a batch of 25 genuinely random English Wikipedia main-namespace articles
 * using MediaWiki's CORS-safe Action API (origin=*, zero custom headers -> no preflight!).
 */
async function fetchRandomWikipediaBatch(timeoutMs = 4500): Promise<WikiArticleSeed[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const cacheBust = `${Date.now()}_${cryptoRandomInt(1_000_000)}`;
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*` +
      `&generator=random&grnnamespace=0&grnlimit=25` +
      `&prop=extracts|description|info&exintro=1&explaintext=1&exchars=900&inprop=url` +
      `&_cb=${cacheBust}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    const pagesObj = data?.query?.pages;
    if (!pagesObj || typeof pagesObj !== 'object') return [];

    const multiWord: WikiArticleSeed[] = [];
    const singleWord: WikiArticleSeed[] = [];
    const seen = new Set<string>();

    for (const page of Object.values<any>(pagesObj)) {
      const built = buildArticleSeedFromWikiSummary(page, 'Wikipedia Random');
      if (!built) continue;
      const key = normalizeArticleKey(built.title);
      if (!key || seen.has(key) || isArticleRecentlyUsed(built.title)) continue;
      seen.add(key);
      if (built.titleWords.length >= 2) {
        multiWord.push(built);
      } else if (built.extract.length >= 160) {
        singleWord.push(built);
      }
    }

    // Prefer rich 2–4 word titles, append strong single-word articles only if needed
    const combined = [
      ...shuffleArray(multiWord),
      ...shuffleArray(singleWord).slice(0, 2),
    ];
    return combined;
  } catch {
    return [];
  }
}

async function ensureRandomArticleQueue(minCount = 1): Promise<void> {
  // Drop any queued items that may have been played meanwhile
  randomArticleQueue = randomArticleQueue.filter(
    (a) => !isArticleRecentlyUsed(a.title)
  );
  if (randomArticleQueue.length >= minCount) return;

  if (prefetchInFlight) {
    await prefetchInFlight;
    return;
  }

  prefetchInFlight = (async () => {
    const existingKeys = new Set(
      randomArticleQueue.map((a) => normalizeArticleKey(a.title))
    );
    // Up to 2 fast batches so we reliably get fresh multi-word Wikipedia articles
    for (let attempt = 0; attempt < 2; attempt++) {
      const batch = await fetchRandomWikipediaBatch(4500);
      for (const art of batch) {
        const key = normalizeArticleKey(art.title);
        if (!existingKeys.has(key) && !isArticleRecentlyUsed(art.title)) {
          existingKeys.add(key);
          randomArticleQueue.push(art);
        }
      }
      if (randomArticleQueue.length >= Math.max(minCount, 6)) break;
    }
    randomArticleQueue = shuffleArray(randomArticleQueue);
  })().finally(() => {
    prefetchInFlight = null;
  });

  await prefetchInFlight;
}

/**
 * CORS-safe fetch of a specific Wikipedia article slug via MediaWiki Action API.
 */
async function fetchWikipediaArticleBySlug(
  slug: string,
  categoryLabel: string,
  timeoutMs = 3500
): Promise<WikiArticleSeed | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const titleParam = encodeURIComponent(decodeURIComponent(slug).replace(/_/g, ' '));
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*` +
      `&titles=${titleParam}&redirects=1` +
      `&prop=extracts|description|info&exintro=1&explaintext=1&exchars=900&inprop=url`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const pagesObj = data?.query?.pages;
    if (!pagesObj || typeof pagesObj !== 'object') return null;
    const firstPage = Object.values<any>(pagesObj).find((p) => p && !p.missing);
    if (!firstPage) return null;
    return buildArticleSeedFromWikiSummary(firstPage, categoryLabel);
  } catch {
    return null;
  }
}

// Cache Wikipedia "On This Day" articles per MM-DD so we don't re-fetch on every round
let cachedOnThisDayKey = '';
let cachedOnThisDayArticles: WikiArticleSeed[] = [];

async function getOnThisDayCandidates(now = new Date()): Promise<WikiArticleSeed[]> {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const key = `${mm}-${dd}`;
  if (cachedOnThisDayKey === key && cachedOnThisDayArticles.length > 0) {
    return cachedOnThisDayArticles;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    // No custom headers -> simple CORS GET request supported by Wikimedia REST API
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${mm}/${dd}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const events = [
        ...(Array.isArray(data?.holidays) ? data.holidays : []),
        ...(Array.isArray(data?.selected) ? data.selected : []),
      ];
      const candidates: WikiArticleSeed[] = [];
      const seen = new Set<string>();
      for (const ev of events) {
        const pages = Array.isArray(ev?.pages) ? ev.pages : [];
        for (const p of pages) {
          const built = buildArticleSeedFromWikiSummary(p, `On This Day (${mm}/${dd})`);
          if (
            built &&
            built.titleWords.length >= 2 &&
            !seen.has(normalizeArticleKey(built.title))
          ) {
            seen.add(normalizeArticleKey(built.title));
            candidates.push(built);
          }
        }
      }
      if (candidates.length > 0) {
        cachedOnThisDayKey = key;
        cachedOnThisDayArticles = shuffleArray(candidates);
        return cachedOnThisDayArticles;
      }
    }
  } catch {}
  return [];
}

export async function fetchWikipediaRoundArticle(options?: {
  seedKey?: string;
  compactSingleWord?: boolean;
}): Promise<WikiArticleSeed> {
  const trie = getTrie();
  const freq = getFrequencyMap();

  if (options?.compactSingleWord) {
    const compactCandidates = [
      'pumpkin', 'lantern', 'phantom', 'vampire', 'harvest', 'reindeer', 'snowfall',
      'planet', 'galaxy', 'eclipse', 'volcano', 'glacier', 'compass', 'library',
      'crystal', 'orchard', 'monarch', 'thunder', 'harbor', 'canyon',
    ];
    const chosen = options.seedKey
      ? compactCandidates[Math.abs(hashCode(options.seedKey)) % compactCandidates.length]
      : compactCandidates[cryptoRandomInt(compactCandidates.length)];
    trie.insert(chosen);
    return {
      title: chosen.toUpperCase(),
      category: 'WikiWord 4×4 Target',
      extract: `Find the hidden target word (${chosen.length} letters) inside the 4×4 letter grid. Uncovering 75% of common words highlights the exact starting tile!`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(chosen)}`,
      titleWords: [chosen],
      keywords: [chosen],
    };
  }

  // Deterministic Daily Solo puzzle
  if (options?.seedKey && options.seedKey.startsWith('daily-')) {
    const idx = Math.abs(hashCode(options.seedKey)) % CURATED_WIKI_ARTICLES.length;
    const base = CURATED_WIKI_ARTICLES[idx];
    registerArticleWordsInDictionary(base, trie, freq);
    return base;
  }

  roundSelectionCounter += 1;
  const now = new Date();
  const seasonalInfo = getDateSeasonalWikiSlugs(now);

  // Sprinkle an unused seasonal / On-This-Day article occasionally (1 in every 6 rounds)
  // while keeping ~83% of LIVE rounds genuinely random across all of Wikipedia!
  const tryDateThemed = roundSelectionCounter % 6 === 0;

  if (tryDateThemed) {
    // 1. Try an unused Wikipedia "On This Day" article for today's date
    const onThisDayPool = await getOnThisDayCandidates(now);
    const unusedOnThisDay = onThisDayPool.filter((a) => !isArticleRecentlyUsed(a.title));
    if (unusedOnThisDay.length > 0 && cryptoRandomInt(2) === 0) {
      const pickedOtd = unusedOnThisDay[cryptoRandomInt(unusedOnThisDay.length)];
      markArticleUsed(pickedOtd.title);
      registerArticleWordsInDictionary(pickedOtd, trie, freq);
      return pickedOtd;
    }

    // 2. Otherwise try an unused seasonal slug via CORS-safe MediaWiki API
    const unusedSlugs = shuffleArray(
      seasonalInfo.slugs.filter((slug) => {
        const decoded = decodeURIComponent(slug).replace(/_/g, ' ');
        return !isArticleRecentlyUsed(decoded);
      })
    );
    if (unusedSlugs.length > 0) {
      const article = await fetchWikipediaArticleBySlug(
        unusedSlugs[0],
        seasonalInfo.label
      );
      if (article && !isArticleRecentlyUsed(article.title)) {
        markArticleUsed(article.title);
        registerArticleWordsInDictionary(article, trie, freq);
        return article;
      }
    }
  }

  // Primary LIVE source: genuine random Wikipedia articles from CORS-safe batch queue
  await ensureRandomArticleQueue(1);
  while (randomArticleQueue.length > 0) {
    const candidate = randomArticleQueue.shift()!;
    if (!isArticleRecentlyUsed(candidate.title)) {
      markArticleUsed(candidate.title);
      registerArticleWordsInDictionary(candidate, trie, freq);
      // Warm up the queue in the background when running low so the next round is instant
      if (randomArticleQueue.length < 4) {
        void ensureRandomArticleQueue(6);
      }
      return candidate;
    }
  }

  // Secondary live fallback: direct CORS-safe REST random summary (no forbidden headers)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch('https://en.wikipedia.org/api/rest_v1/page/random/summary', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const article = buildArticleSeedFromWikiSummary(
        data,
        'Wikipedia Featured Article'
      );
      if (
        article &&
        article.titleWords.length >= 2 &&
        !isArticleRecentlyUsed(article.title)
      ) {
        markArticleUsed(article.title);
        registerArticleWordsInDictionary(article, trie, freq);
        return article;
      }
    }
  } catch {
    // Fall back cleanly to expanded non-repeating curated deck
  }

  // Offline / fallback deck: never repeat any of the 48+ curated articles until all are exhausted
  const unusedCurated = CURATED_WIKI_ARTICLES.filter(
    (a) => !isArticleRecentlyUsed(a.title)
  );
  let picked: WikiArticleSeed;
  if (unusedCurated.length > 0) {
    picked = unusedCurated[cryptoRandomInt(unusedCurated.length)];
  } else {
    // All curated articles have been played — pick from the least-recently-used third
    const orderedByAge = [...CURATED_WIKI_ARTICLES].sort((a, b) => {
      const idxA = recentArticleTitles.indexOf(normalizeArticleKey(a.title));
      const idxB = recentArticleTitles.indexOf(normalizeArticleKey(b.title));
      return idxA - idxB;
    });
    const oldestSlice = orderedByAge.slice(0, Math.max(5, Math.ceil(orderedByAge.length / 3)));
    picked = oldestSlice[cryptoRandomInt(oldestSlice.length)];
  }
  markArticleUsed(picked.title);
  registerArticleWordsInDictionary(picked, trie, freq);
  return picked;
}

function registerArticleWordsInDictionary(article: WikiArticleSeed, trie: Trie, freq: Map<string, number>) {
  for (const w of article.titleWords) {
    const clean = w.toLowerCase().replace(/[^a-z]/g, '');
    if (clean.length >= 3) {
      trie.insert(clean);
      if (!freq.has(clean)) freq.set(clean, 3.8);
    }
  }
  for (const w of article.keywords) {
    const clean = w.toLowerCase().replace(/[^a-z]/g, '');
    if (clean.length >= 3) {
      trie.insert(clean);
      if (!freq.has(clean)) freq.set(clean, 4.3);
    }
  }
  const tokens = article.extract.toLowerCase().match(/[a-z]{3,11}/g) || [];
  for (const tok of tokens) {
    if (STOPLIST.has(tok)) continue;
    trie.insert(tok);
    if (!freq.has(tok)) {
      freq.set(tok, tok.length >= 8 ? 2.6 : tok.length >= 6 ? 3.5 : 4.3);
    }
  }
}

export function hashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}
