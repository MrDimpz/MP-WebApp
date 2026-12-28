import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Archive, ArrowLeft, ArrowUpRight, CheckCircle2, LogIn, LogOut, Trees, Trophy } from 'lucide-react';
import {
  getCleanDisplayName,
  logoutUser,
  useUnifiedAuth,
  type SoloGameId,
} from '@/lib/unified-game-auth';
import { fetchCollabEditionStatus } from '@/collabcrossword/lib/collabSync';
import colossalCoopV2Thumb from '@/assets/images/colossal_coop_v2_graffiti_1797036956922.jpg';
import { UserProfileIcon } from '../user-profile-icon';
import { GorillaShackTile } from '../gorilla-shack-tile';
import { SeoGuideSection } from '../seo-guide-section';
import {
  MobileGameSelector,
  type MobileGameSelectorItem,
} from '../mobile-game-selector';

const UnifiedAuthModal = lazy(() =>
  import('./unified-auth-modal').then((m) => ({ default: m.UnifiedAuthModal }))
);

const CRUCI_URL = 'https://cruci.missingpiecepuzzles.fun/';

export function SoloGameList() {
  const { user } = useUnifiedAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'leaderboards'>('leaderboards');
  const [activeLeaderboardGame, setActiveLeaderboardGame] = useState<SoloGameId>('crossword');
  const [collabV1Completed, setCollabV1Completed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCollabEditionStatus()
      .then((status) => {
        if (active) setCollabV1Completed(Boolean(status.v1Completed));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openModal = (
    gameId: SoloGameId = 'crossword',
    tab: 'account' | 'leaderboards' = 'leaderboards'
  ) => {
    setActiveLeaderboardGame(gameId);
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const mobileGameItems: MobileGameSelectorItem[] = [
    {
      id: 'crossword',
      title: 'Cruciverbalist Daily Crossword',
      href: CRUCI_URL,
      thumbnail: '/cruci-website-thumbnail.svg',
    },
    {
      id: 'rebus',
      title: 'Missing Rebus',
      to: '/solo-games/rebus',
      thumbnail: '/rebus-website-thumbnail.svg',
    },
    {
      id: 'squared',
      title: 'Squared — Daily Word Grid',
      to: '/solo-games/squared',
      thumbnail: '/squared-website-thumbnail.svg',
    },
    {
      id: 'thematix',
      title: 'Thematix — Word Association',
      to: '/solo-games/thematix',
      thumbnail: '/thematix-website-thumbnail.svg',
    },
    {
      id: 'destack',
      title: 'DeStack — Word Unstacking',
      to: '/solo-games/destack',
      thumbnail: '/destack-website-thumbnail.svg',
    },
    {
      id: 'colossal-coop',
      title: collabV1Completed
        ? 'Colossal Co-Op — All New 10,173-Clue Atlas'
        : 'Colossal Co-Op — Live Shared Atlas',
      to: '/solo-games/colossal-coop',
      thumbnail: collabV1Completed ? colossalCoopV2Thumb : '/colossal-coop-website-thumbnail.svg',
    },
    {
      id: 'short-fuse',
      title: 'Short Fuse Solo — Bot Arena',
      to: '/solo-games/short-fuse',
      thumbnail: '/shortfuse-website-thumbnail.svg',
    },
    {
      id: 'mpcolossal',
      title: 'MP Colossal — Giant Atlas',
      to: '/solo-games/mpcolossal',
      thumbnail: '/mpcolossal-website-thumbnail.svg?v=320',
    },
    {
      id: 'unolingo',
      title: 'Unolingo — 26-Letter Crossword',
      to: '/solo-games/unolingo',
      thumbnail: '/unolingo-website-thumbnail.svg',
    },
    {
      id: 'wikirec',
      title: 'WiKirecTangled',
      to: '/solo-games/wikirec',
      thumbnail: '/wikirec-website-thumbnail.svg',
    },
    {
      id: 'wikicon',
      title: 'WikiContexto',
      to: '/solo-games/wikicon',
      thumbnail: '/wikicon-website-thumbnail.svg',
    },
    {
      id: 'mpsearch',
      title: 'MP Search — Daily Word Search',
      to: '/solo-games/mpsearch',
      thumbnail: '/mpsearch-website-thumbnail.svg',
    },
    {
      id: 'mpdifference',
      title: 'MP Difference — Spot the Difference',
      to: '/solo-games/mpdifference',
      thumbnail: '/mpdifference-website-thumbnail.svg',
    },
    {
      id: 'tekscodle',
      title: 'TEKSCOdle — Price Guesser',
      to: '/solo-games/tekscodle',
      thumbnail: '/tekscodle-website-thumbnail.svg',
    },
    {
      id: 'wordhunt',
      title: 'Word Hunt — Alphabetical Ladder',
      to: '/solo-games/wordhunt',
      thumbnail: '/mpwh-website-thumbnail.svg',
    },
    {
      id: 'goingdeep',
      title: 'Going Deep — 4-in-1 Layered Puzzle',
      to: '/solo-games/goingdeep',
      thumbnail: '/goingdeep-website-thumbnail.svg',
    },
    {
      id: 'wordlock',
      title: 'WORDLOCK — 3D Mechanical Vault',
      to: '/solo-games/wordlock',
      thumbnail: '/wordlock-website-thumbnail.svg',
    },
    {
      id: 'crossjig',
      title: 'CrossJig — Tactile Crossword Jigsaw',
      to: '/solo-games/crossjig',
      thumbnail: '/crossjig-website-thumbnail.svg',
    },
    {
      id: 'grandwheel',
      title: 'Grand Wheel — Studio Prize Wheel',
      to: '/solo-games/grandwheel',
      thumbnail: '/grandwheel-website-thumbnail.svg',
    },
    {
      id: 'lexicube',
      title: 'LexiCube — 3D Word Cube',
      to: '/solo-games/lexicube',
      thumbnail: '/lexicube-website-thumbnail.svg',
    },
    {
      id: 'grandtier',
      title: 'Grand Tier — Radial Word Cake',
      to: '/solo-games/grandtier',
      thumbnail: '/grandtier-website-thumbnail.svg',
    },
    {
      id: 'strata',
      title: 'Strata — 3D Physics Anagrams',
      to: '/solo-games/strata',
      thumbnail: '/strata-website-thumbnail.svg',
    },
    {
      id: 'feud',
      title: 'Feud Solo — 100-Person Survey',
      to: '/solo-games/feud',
      thumbnail: '/feudint-website-thumbnail.svg',
    },
    {
      id: 'pointless',
      title: 'Pointless Solo — Obscure Trivia',
      to: '/solo-games/pointless',
      thumbnail: '/pointlessint-website-thumbnail.svg',
    },
    {
      id: 'flipgrid',
      title: 'FlipGrid Solo — Memory Match',
      to: '/solo-games/flipgrid',
      thumbnail: '/flipgrid-website-thumbnail.svg',
    },
    {
      id: 'introdrop',
      title: 'IntroDrop Solo — Music Intro Quiz',
      to: '/solo-games/introdrop',
      thumbnail: '/introdrop-website-thumbnail.svg',
    },
  ];

  return (
    <section className="solo-page" aria-labelledby="solo-title">
      <Link to="/" className="solo-back">
        <ArrowLeft size={15} /> Back to Home
      </Link>

      <div className="solo-hero">
        <p className="eyebrow">
          <span className="status-dot" /> SOLO GAMES
        </p>
        <h1 id="solo-title">Your game, your moment.</h1>
        <p className="max-w-2xl">
          Solo puzzles built to play at your own pace or weave into your creator content. Explore
          daily crosswords, word grids, visual rebuses, 3D word towers, prize wheels, and classic
          trivia — all synced to one account and public leaderboards.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            href="https://thegorillashack.co.uk/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B0948]/80 hover:bg-[#3A0E60] border border-[#F6C915]/50 hover:border-[#F6C915] px-3.5 py-2 text-xs font-bold text-[#F6C915] hover:text-[#FFE566] shadow-sm transition-all whitespace-nowrap"
          >
            <span>Visit The Gorilla Shack</span>
            <ArrowUpRight size={14} />
          </a>
          <a
            href="https://wildgrove.missingpiecepuzzles.fun/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#072e22] via-[#0d4633] to-[#08291f] border border-emerald-400/70 px-3.5 py-2 text-xs font-bold text-emerald-100 hover:border-[#facc15] hover:text-[#fef08a] shadow-sm transition-all whitespace-nowrap"
          >
            <Trees size={14} className="text-emerald-300 shrink-0" aria-hidden="true" />
            <span>Visit Wildgrove</span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>

      <div className="mb-10 rounded-2xl bg-gradient-to-r from-[#23063A] via-[#340A54] to-[#23063A] border-2 border-[#D4A437] p-4 sm:p-6 text-[#F5F3F7] shadow-[0_14px_34px_rgba(35,6,58,0.22)] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 overflow-hidden">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <UserProfileIcon
            user={user}
            imgClassName="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-[#F6C915] shadow-md"
            fallback={
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt="The Missing Piece Emblem"
                className="w-11 h-11 rounded-full object-contain shrink-0 drop-shadow"
              />
            }
          />
          <div className="min-w-0 flex-1">
            {user ? (
              <>
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-300 font-bold">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>UNIFIED SOLO GAMES ACCOUNT ACTIVE</span>
                </div>
                <div className="text-lg sm:text-xl font-extrabold text-[#F6C915] tracking-tight mt-0.5">
                  Welcome back, {getCleanDisplayName(user)}
                </div>
                <p className="text-xs sm:text-sm text-[#D6CBE2] mt-0.5 leading-relaxed">
                  Your account is synced across all 25 solo puzzle, trivia &amp; music games with
                  automatic cloud saves and public leaderboard rankings.
                </p>
              </>
            ) : (
              <>
                <div className="text-xs font-mono uppercase tracking-widest text-[#F6C915] font-bold">
                  ONE LOGIN · ALL SOLO GAMES · PUBLIC LEADERBOARDS
                </div>
                <div className="text-lg sm:text-xl font-extrabold text-white tracking-tight mt-0.5">
                  Sign in with Google or Email &amp; Password
                </div>
                <p className="text-xs sm:text-sm text-[#D6CBE2] mt-0.5 leading-relaxed">
                  Use a single account across all solo games to record your high scores and compete
                  on the visitor leaderboards.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => openModal(activeLeaderboardGame, 'account')}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-bold text-xs transition-all cursor-pointer"
              >
                <UserProfileIcon user={user} size={15} className="w-4 h-4 shrink-0" />
                <span>Account &amp; Display Name</span>
              </button>
              <button
                type="button"
                onClick={() => openModal(activeLeaderboardGame, 'leaderboards')}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-[#F6C915]/40 text-[#F6C915] font-bold text-xs transition-all cursor-pointer"
              >
                <Trophy size={15} />
                <span>Leaderboards</span>
              </button>
              <button
                type="button"
                onClick={() => logoutUser()}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-rose-500/25 text-[#D6CBE2] hover:text-rose-200 font-semibold text-xs transition-all cursor-pointer"
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openModal('crossword', 'account')}
                className="flex-1 md:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] font-extrabold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
              >
                <LogIn size={16} />
                <span>Sign In / Create Account</span>
              </button>
              <button
                type="button"
                onClick={() => openModal('crossword', 'leaderboards')}
                className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-[#F6C915]/50 text-[#F6C915] font-bold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <Trophy size={16} />
                <span>Leaderboards</span>
              </button>
            </>
          )}
        </div>
      </div>

      <MobileGameSelector items={mobileGameItems} label="Select a Solo Game" />

      <div className="game-list">
        <article className="game-card is-first">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">01 /</span>
          </div>
          <a
            href={CRUCI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="game-art game-art-thumb"
            aria-label="Open Cruciverbalist 20×20 Daily Crossword at cruci.missingpiecepuzzles.fun"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/cruci-website-thumbnail.svg"
              alt="Cruciverbalist 20×20 Daily Crossword website thumbnail"
              referrerPolicy="no-referrer"
            />
          </a>
          <h3>Cruciverbalist Daily Crossword</h3>
          <p>
            A 20×20 and 8×8 daily crossword game featuring custom thematic puzzles, a mixture of
            standard and cryptic clues, a tiered hint system, and cloud leaderboards.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <a
              className="game-link flex-1"
              href={CRUCI_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Play crossword{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </a>
            <button
              type="button"
              onClick={() => openModal('crossword', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">02 /</span>
          </div>
          <Link
            to="/solo-games/rebus"
            className="game-art game-art-thumb"
            aria-label="Open Missing Rebus Challenge Archive"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/rebus-website-thumbnail.svg"
              alt="Missing Rebus — Rebus Challenge Archive website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Missing Rebus</h3>
          <p>
            Interactive rebus puzzle archive featuring 733+ visual wordplay challenges, 53 printable
            worksheet grids, 4-tier progressive hints, and a 5-round timed sprint mode.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/rebus">
              Play Missing Rebus{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('rebus', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">03 /</span>
          </div>
          <Link
            to="/solo-games/squared"
            className="game-art game-art-thumb"
            aria-label="Open Squared Daily Word Grid Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/squared-website-thumbnail.svg"
              alt="Squared — Daily Word Grid Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Squared — Daily Word Grid</h3>
          <p>
            A tactile daily word-finding grid puzzle across 3×3 Express, 4×4 Classic, and 5×5 Royal
            boards. Swipe adjacent letters, rotate the board 90°, and uncover the daily Missing
            Piece word.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/squared">
              Play Squared{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('squared', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card is-wide-pair">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">04 /</span>
          </div>
          <Link
            to="/solo-games/thematix"
            className="game-art game-art-thumb"
            aria-label="Open Thematix Daily Word Association Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/thematix-website-thumbnail.svg"
              alt="Thematix — Daily Word Association Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Thematix — Word Association</h3>
          <p>
            Daily word association and trivia puzzle featuring Guess Mode, Fill Mode, six
            alphabetical theme-linked words, custom puzzle creation, daily archive, and streaks.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/thematix">
              Play Thematix{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('thematix', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card is-wide-pair">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">05 /</span>
          </div>
          <Link
            to="/solo-games/destack"
            className="game-art game-art-thumb"
            aria-label="Open DeStack Daily Word Unstacking Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/destack-website-thumbnail.svg"
              alt="DeStack — Daily Word Unstacking Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>DeStack — Word Unstacking</h3>
          <p>
            Unstack the daily 3D letter tower by finding 6 hidden five-letter words. Features
            Standard (4-layer) and Hard (6-layer) stack modes, progressive hints, daily archive,
            and leaderboards.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/destack">
              Play DeStack{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('destack', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card is-featured">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" />{' '}
              {collabV1Completed
                ? 'ALL NEW EDITION 2 · 48-PLAYER SHARED 344×344 ATLAS'
                : 'LIVE CO-OP · 48-PLAYER SHARED 210×210 ATLAS'}
            </span>
            <span className="card-number">{collabV1Completed ? 'CO-OP II /' : 'CO-OP /'}</span>
          </div>
          <div className="featured-layout">
            <Link
              to="/solo-games/colossal-coop"
              className="game-art game-art-thumb"
              aria-label={
                collabV1Completed
                  ? 'Open Colossal Co-Op Edition 2 — All New, Bigger and Better 10,173-Clue Collaborative Crossword Atlas'
                  : 'Open Colossal Co-Op Collaborative Crossword Atlas'
              }
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src={collabV1Completed ? colossalCoopV2Thumb : '/colossal-coop-website-thumbnail.svg'}
                alt={
                  collabV1Completed
                    ? 'Colossal Co-Op Edition 2 — All new, bigger and better 10,173-clue collaborative crossword thumbnail'
                    : 'Colossal Co-Op — Collaborative Pop Culture and Cryptic Crossword thumbnail'
                }
                referrerPolicy="no-referrer"
              />
            </Link>
            <div className="featured-body">
              <h3>
                Colossal <span className="text-[#F6C915]">Co-Op</span> —{' '}
                {collabV1Completed ? 'All New 10,173-Clue Atlas' : 'Live Shared Atlas'}
              </h3>
              <p>
                {collabV1Completed
                  ? "Volume 1 is complete and archived! Welcome to the all-new, bigger and better 344×344 interlocking Colossal Co-Op with 10,173 brand-new unique clues across 64 themed sectors—prioritizing Pop Culture and Cryptic clues alongside a classic mix. Claim an exclusive ink color from the 48-color palette, switch freely between Full Atlas and 12×12 Stream Mode, and team up in persistent real-time chat."
                  : "Team up on the same giant 210×210 interlocking crossword with up to 48 signed-in players solving simultaneously across 4,535 unique clues—prioritizing Pop Culture and Cryptic clues alongside a classic mix. Claim an exclusive ink color from the 48-color palette so every solver's letters stand out, switch freely between Full Atlas and 12×12 Stream Mode, and coordinate in persistent real-time team chat."}
              </p>
              <div className="featured-meta">
                <span>{collabV1Completed ? '10,173 Brand-New Clues' : '4,535 Unique Clues'}</span>
                <span aria-hidden="true">·</span>
                <span>{collabV1Completed ? '64 Themed Sectors' : 'Pop Culture & Cryptic'}</span>
                <span aria-hidden="true">·</span>
                <span>48 Exclusive Ink Colors</span>
                <span aria-hidden="true">·</span>
                <span>Live Team Chat</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
                <Link className="game-link flex-1" to="/solo-games/colossal-coop">
                  {collabV1Completed ? 'Play All-New Colossal Co-Op' : 'Join Colossal Co-Op Atlas'}{' '}
                  <span>
                    <ArrowUpRight size={22} />
                  </span>
                </Link>
                {collabV1Completed && (
                  <Link
                    to="/solo-games/colossal-coop?edition=archive"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#2B0938] text-[#F6C915] border border-[#D4A437]/70 hover:opacity-90 text-xs font-extrabold transition-opacity mt-3 whitespace-nowrap"
                  >
                    <Archive size={14} />
                    <span>Archive (Vol. 1)</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </article>

        <article className="game-card is-featured">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> SOLO ARENA · CUSTOM BOT MATCH &amp; DIFFICULTY
            </span>
            <span className="card-number">BOT ARENA /</span>
          </div>
          <div className="featured-layout">
            <Link
              to="/solo-games/short-fuse"
              className="game-art game-art-thumb"
              aria-label="Open Short Fuse Solo — Physics Word Elimination Arena vs Bots"
            >
              <img
                className="game-thumbnail"
                loading="lazy"
                decoding="async"
                src="/shortfuse-website-thumbnail.svg"
                alt="Short Fuse Solo — Physics Word Elimination Arena vs AI Bots thumbnail"
                referrerPolicy="no-referrer"
              />
            </Link>
            <div className="featured-body">
              <h3>
                Short <span className="text-[#F6C915]">Fuse</span> — Solo Bot Arena
              </h3>
              <p>
                Step into the ticking 2D physics word-elimination arena built for solo play against
                customizable AI bots. Choose from 1 to 49 opponents across Easy, Medium, Hard, and
                Expert difficulty, pick Relaxed to Blitz fuse timers, and switch between Fight
                Arena (one unique word per wave) and Climb Race (longer words rocket you above the
                cutoff) across 15 themed word categories.
              </p>
              <div className="featured-meta">
                <span>1–49 AI Bots</span>
                <span aria-hidden="true">·</span>
                <span>4 Difficulty Levels</span>
                <span aria-hidden="true">·</span>
                <span>Fight Arena &amp; Climb Race</span>
                <span aria-hidden="true">·</span>
                <span>15 Word Categories</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
                <Link className="game-link flex-1" to="/solo-games/short-fuse">
                  Play Short Fuse Solo{' '}
                  <span>
                    <ArrowUpRight size={22} />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </article>

        <article className="game-card is-featured">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> CENTERPIECE · UP TO 320×320 CROSSWORD ATLAS
            </span>
            <span className="card-number">11 /</span>
          </div>
          <div className="featured-layout">
            <Link
              to="/solo-games/mpcolossal"
              className="game-art game-art-thumb"
              aria-label="Open MP Colossal Giant Crossword Atlas"
            >
              <img
                className="game-thumbnail"
              loading="lazy"
              decoding="async"
                src="/mpcolossal-website-thumbnail.svg?v=320"
                alt="MP Colossal — Giant 320×320 Crossword Atlas with Popular Culture Expansion thumbnail"
                referrerPolicy="no-referrer"
              />
            </Link>
            <div className="featured-body">
              <h3>
                MP <span className="text-[#F6C915]">Colossal</span> — Giant Atlas
              </h3>
              <p>
                Navigate a seamless pan-and-zoom crossword atlas spanning up to 102,400 squares,
                64 themed sectors, and over 10,000 strictly unique clues—including 15 new outer
                Popular Culture sectors packed with music, movies, books, TV, gaming, and comics.
                Choose REALLY Colossal (320×320), Colossal (200×200), Grand (120×120), or
                District (60×60) scales, embark on Expedition Quests, jump instantly with the
                Atlas Radar minimap, or switch on 12×12 Stream Layout.
              </p>
              <div className="featured-meta">
                <span>Up to 102,400 Squares</span>
                <span aria-hidden="true">·</span>
                <span>64 Quest Sectors</span>
                <span aria-hidden="true">·</span>
                <span>10,000+ Unique Clues</span>
                <span aria-hidden="true">·</span>
                <span>Pop Culture Wing</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
                <Link className="game-link flex-1" to="/solo-games/mpcolossal">
                  Enter MP Colossal Atlas{' '}
                  <span>
                    <ArrowUpRight size={22} />
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => openModal('mpcolossal', 'leaderboards')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#F6C915] text-[#1D0830] hover:bg-[#FFE047] text-xs font-extrabold transition-colors cursor-pointer mt-3 shadow-sm"
                >
                  <Trophy size={14} />
                  <span>Leaderboard</span>
                </button>
              </div>
            </div>
          </div>
        </article>

        <article className="game-card is-wide-pair">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">06 /</span>
          </div>
          <Link
            to="/solo-games/unolingo"
            className="game-art game-art-thumb"
            aria-label="Open Unolingo Daily 26-Letter Crossword"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/unolingo-website-thumbnail.svg"
              alt="Unolingo — Daily 26-Letter Crossword website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Unolingo — 26-Letter Crossword</h3>
          <p>
            Place every letter A–Z once into a zero-clue 10×10 crossword grid using pure word
            deduction. Features daily London resets, a 183-day archive calendar, drag-and-drop
            tiles, daily streaks, and leaderboards.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/unolingo">
              Play Unolingo{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('unolingo', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card is-wide-pair">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">07 /</span>
          </div>
          <Link
            to="/solo-games/wikirec"
            className="game-art game-art-thumb"
            aria-label="Open WiKirecTangled Solo Wikipedia Word Grid"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/wikirec-website-thumbnail.svg"
              alt="WiKirecTangled — Solo Wikipedia Word Grid website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>WiKirecTangled</h3>
          <p>
            Trace 8-connected word paths across a tactile 3D keycap board to unlock Common, Rare,
            and Ultra tiers while uncovering the hidden Wikipedia Article Title. Play Daily Solo
            and Endless Practice rounds at your own pace.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/wikirec">
              Play WiKirecTangled{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('wikirec', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">08 /</span>
          </div>
          <Link
            to="/solo-games/wikicon"
            className="game-art game-art-thumb"
            aria-label="Open WikiContexto Solo Redacted Article Discovery"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/wikicon-website-thumbnail.svg"
              alt="WikiContexto — Solo Redacted Wikipedia Article Discovery website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>WikiContexto</h3>
          <p>
            Uncover a redacted Wikipedia article word-by-word using semantic closeness rankings,
            explore Daily Puzzles and the Previous Dailies Archive, or swipe hidden target words on
            the 7×7 Keycap Grid &amp; 5×7 Quote modes in solo play.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/wikicon">
              Play WikiContexto{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('wikicon', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">09 /</span>
          </div>
          <Link
            to="/solo-games/mpsearch"
            className="game-art game-art-thumb"
            aria-label="Open MP Search Daily 10x10 Word Search"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/mpsearch-website-thumbnail.svg"
              alt="MP Search — Daily 10×10 Word Search website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>MP Search — Daily Word Search</h3>
          <p>
            Discover 8 to 12 randomized thematic words hidden across a tactile 10×10 letterpress
            grid—horizontally, vertically, diagonally, and backwards with intersecting crossings.
            Features a 4-tier progressive hint system and a full 12-month (368-day) playable archive.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/mpsearch">
              Play MP Search{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('mpsearch', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">10 /</span>
          </div>
          <Link
            to="/solo-games/mpdifference"
            className="game-art game-art-thumb"
            aria-label="Open MP Difference Daily Spot the Difference"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/mpdifference-website-thumbnail.svg"
              alt="MP Difference — Daily Spot the Difference website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>MP Difference — Spot the Difference</h3>
          <p>
            Compare paired illustrated plates across 8 curated worlds under a 2.2× synchronized
            optical loupe. Spot missing objects, color shifts, flipped shapes, and swapped details
            across a 6-month daily archive with streak multipliers.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/mpdifference">
              Play MP Difference{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('mpdifference', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">12 /</span>
          </div>
          <Link
            to="/solo-games/tekscodle"
            className="game-art game-art-thumb"
            aria-label="Open TEKSCOdle UK Supermarket Price Guesser"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/tekscodle-website-thumbnail.svg"
              alt="TEKSCOdle — UK Supermarket Price Guesser website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>TEKSCOdle — Price Guesser</h3>
          <p>
            Price UK supermarket baskets across 1-item, 3-item, and 5-item rounds before the till
            rings. Features Daily Basket challenges, Endless Practice, instant Quick Play, 3 difficulty
            margins, and proximity till scoring.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/tekscodle">
              Play TEKSCOdle{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('tekscodle', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">13 /</span>
          </div>
          <Link
            to="/solo-games/wordhunt"
            className="game-art game-art-thumb"
            aria-label="Open Word Hunt Solo Alphabetical Ladder Game"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/mpwh-website-thumbnail.svg"
              alt="Word Hunt — Solo Alphabetical Word Ladder website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Word Hunt — Alphabetical Ladder</h3>
          <p>
            Narrow the A–Z dictionary bracket above and below to crack hidden 4–8 letter words in
            Classic (1 word), Dual (2 words), and Quad (4 boards) modes. Play Daily Challenges or
            Endless Practice across 7 languages with smart bisect hints.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/wordhunt">
              Play Word Hunt{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('wordhunt', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">14 /</span>
          </div>
          <Link
            to="/solo-games/goingdeep"
            className="game-art game-art-thumb"
            aria-label="Open Going Deep 4-in-1 Layered Daily Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/goingdeep-website-thumbnail.svg"
              alt="Going Deep — 4-in-1 Layered Daily Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Going Deep — 4-in-1 Layered Puzzle</h3>
          <p>
            Unlock hidden words via LetterLock, Anagram, Mini Crossword, and Word Search keys to
            sort a 16-word Connections board into four thematic layers. Play Standard (4 keys), Hard
            (8 keys), or Expert (12 keys) with a 14-day daily archive.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/goingdeep">
              Play Going Deep{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('goingdeep', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">15 /</span>
          </div>
          <Link
            to="/solo-games/wordlock"
            className="game-art game-art-thumb"
            aria-label="Open WORDLOCK 3D Mechanical Vault Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/wordlock-website-thumbnail.svg"
              alt="WORDLOCK — 3D Mechanical Conveyor Vault Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>WORDLOCK — 3D Mechanical Vault</h3>
          <p>
            Spin four interconnected 3D conveyor tumbler tracks until every horizontal row forms a
            valid 4-letter English word and the center bezel locks onto the secret Master Key.
            Features Easy, Standard, Hard &amp; Master tiers, a 6-month daily archive, and Unlimited
            locks.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/wordlock">
              Play WORDLOCK{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('wordlock', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">16 /</span>
          </div>
          <Link
            to="/solo-games/crossjig"
            className="game-art game-art-thumb"
            aria-label="Open CrossJig Tactile 3x3 Crossword Jigsaw Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/crossjig-website-thumbnail.svg"
              alt="CrossJig — Tactile 3×3 Crossword Jigsaw website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>CrossJig — Tactile Crossword Jigsaw</h3>
          <p>
            Swap 3×3 crossword fragments to fuse valid dictionary words across every horizontal and
            vertical seam. Play Daily Challenges across a full 1-year (365-day) calendar archive or
            endless puzzles in Mini (3×3), Classic (3×4), and Master (3×5) grids.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/crossjig">
              Play CrossJig{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('crossjig', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">17 /</span>
          </div>
          <Link
            to="/solo-games/grandwheel"
            className="game-art game-art-thumb"
            aria-label="Open Grand Wheel Studio Prize Wheel Word Game"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/grandwheel-website-thumbnail.svg"
              alt="Grand Wheel — Studio Prize Wheel Word Game website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Grand Wheel — Studio Prize Wheel</h3>
          <p>
            Spin the interactive 24-wedge studio wheel up to £2,500, flip 3D letters on the puzzle
            board, buy vowels, and collect Free Spins. Play 5-life Solo High Score mode, 2–3 player
            Pass &amp; Play, or load your own phrase in Host Custom Puzzle mode.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/grandwheel">
              Play Grand Wheel{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('grandwheel', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">18 /</span>
          </div>
          <Link
            to="/solo-games/lexicube"
            className="game-art game-art-thumb"
            aria-label="Open LexiCube Interactive 3D Word Cube Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/lexicube-website-thumbnail.svg"
              alt="LexiCube — Interactive 3D Word Cube website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>LexiCube — 3D Word Cube</h3>
          <p>
            Twist and align a tactile 3D Rubik&apos;s-style word cube across 3×3, 4×4, and 5×5
            sizes until all 6 colour-coded faces spell their target words upright. Features
            drag-to-turn slices, optimal step-by-step 3D arrow hints, undo/redo, keyboard
            shortcuts, and curated word sets.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/lexicube">
              Play LexiCube{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('lexicube', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">19 /</span>
          </div>
          <Link
            to="/solo-games/grandtier"
            className="game-art game-art-thumb"
            aria-label="Open Grand Tier XXL Radial Word Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/grandtier-website-thumbnail.svg"
              alt="Grand Tier — XXL Radial Word Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Grand Tier — Radial Word Cake</h3>
          <p>
            Solve word clues to lock radial cake segments across 5 expanding concentric tiers —
            from a 4-slice starter core all the way to a colossal 64-segment outer ring. Choose
            Easy (16), Medium (32), or Hard (64) with Loupe Zoom, sector jumper, progressive hints,
            and cloud leaderboards.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/grandtier">
              Play Grand Tier{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('grandtier', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">20 /</span>
          </div>
          <Link
            to="/solo-games/strata"
            className="game-art game-art-thumb"
            aria-label="Open Strata 3D Layered Physics Anagram Puzzle"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/strata-website-thumbnail.svg"
              alt="Strata — 3D Layered Physics Anagram Puzzle website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Strata — 3D Physics Anagrams</h3>
          <p>
            Pull ceramic letter tiles out of cascading 3D architectural stacks and snap anagrams
            into a glowing magnetic word tray across 9 physics-driven stages and 3 difficulty tiers.
            Push heavy iron weights aside, time rotating turntables and sweeper arms, explode
            layers, jostle the board, and climb the cloud leaderboard.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/strata">
              Play Strata{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('strata', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">21 /</span>
          </div>
          <Link
            to="/solo-games/feud"
            className="game-art game-art-thumb"
            aria-label="Open Feud Solo single-player 100-person survey game show"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/feudint-website-thumbnail.svg"
              alt="Feud Solo — Single-Player 100-Person Survey Game Show website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Feud Solo — 100-Person Survey</h3>
          <p>
            Play the classic TV survey game show solo across 181 surveys and 50+ categories! Flip
            3D gold board tiles with 85% fuzzy &amp; synonym matching, dodge 3 Red X strikes, earn
            +50 Clean Sweep bonuses, conquer the Top-10 Lightning Final, or test your streak in
            Endless mode.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/feud">
              Play Feud Solo{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('feud', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">22 /</span>
          </div>
          <Link
            to="/solo-games/pointless"
            className="game-art game-art-thumb"
            aria-label="Open Pointless Solo single-player 100-person obscure trivia game show"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/pointlessint-website-thumbnail.svg"
              alt="Pointless Solo — Single-Player 100-Person Obscure Trivia website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>Pointless Solo — Obscure Trivia</h3>
          <p>
            Hunt for the most obscure correct answers across 84 non-repeating 100-person trivia
            boards! Watch the enlarged full-screen Pointless Column drop from 100 to 0, rack up
            +£250 Jackpot bonuses for 0-point hits, and take 3 shots in the Grand Final or play
            3-life Endless mode.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/pointless">
              Play Pointless Solo{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('pointless', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">23 /</span>
          </div>
          <Link
            to="/solo-games/flipgrid"
            className="game-art game-art-thumb"
            aria-label="Open FlipGrid Solo single-player coordinate memory match game"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/flipgrid-website-thumbnail.svg"
              alt="FlipGrid Solo — Single-Player 4 by 4 and 6 by 6 Coordinate Memory Match website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>FlipGrid Solo — Memory Match</h3>
          <p>
            Test your recall across 4×4 and 6×6 coordinate grids in Classic, Daily Challenge, and
            timed Blitz modes! Switch between 18 jewel-toned Symbols or crisp Numbers, trigger a
            strategic 2-second Board Peek, chain streak multipliers, and chase 3-star efficiency on
            the global leaderboard.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/flipgrid">
              Play FlipGrid Solo{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('flipgrid', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>

        <article className="game-card">
          <div className="card-top">
            <span className="category-label">
              <span className="status-dot" /> NOW PLAYING
            </span>
            <span className="card-number">24 /</span>
          </div>
          <Link
            to="/solo-games/introdrop"
            className="game-art game-art-thumb"
            aria-label="Open IntroDrop Solo single-player music intro guessing game"
          >
            <img
              className="game-thumbnail"
              loading="lazy"
              decoding="async"
              src="/introdrop-website-thumbnail.svg"
              alt="IntroDrop Solo — Single-Player Music Intro Quiz website thumbnail"
              referrerPolicy="no-referrer"
            />
          </Link>
          <h3>IntroDrop Solo — Music Intro Quiz</h3>
          <p>
            Name the song from its opening beat in single-player 4-Choice or fuzzy Type-to-Guess
            mode! Drop 1s to 30s music clips, test your ear in Heardle Progressive mode, chase hot
            streaks across curated packs, and climb the solo leaderboard.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-2">
            <Link className="game-link flex-1" to="/solo-games/introdrop">
              Play IntroDrop Solo{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
            <button
              type="button"
              onClick={() => openModal('introdrop', 'leaderboards')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2B0938] text-[#F6C915] hover:opacity-90 text-xs font-bold transition-opacity cursor-pointer mt-3"
            >
              <Trophy size={13} />
              <span>Leaderboard</span>
            </button>
          </div>
        </article>
      </div>

      <GorillaShackTile />

      <SeoGuideSection variant="solo" />

      {authModalOpen && (
        <Suspense fallback={null}>
          <UnifiedAuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            user={user}
            initialGameId={activeLeaderboardGame}
            initialTab={authModalTab}
          />
        </Suspense>
      )}
    </section>
  );
}
