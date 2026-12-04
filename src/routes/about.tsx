import { Link } from 'react-router';
import { ArrowUpRight, Globe, Mail, MapPin, ShieldCheck, Sparkles, Tv } from 'lucide-react';
import {
  ORGANIZATION_EMAIL,
  ORGANIZATION_LOCATION_LABEL,
  TIKTOK_OFFICIAL_URL,
} from '@/lib/seo-catalog';

export default function AboutPage() {
  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      <section className="space-y-4">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#D4A437]">
          About The Missing Piece
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          Independent Word, Crossword &amp; Livestream Puzzle Studio
        </h1>
        <p className="text-base sm:text-lg opacity-85 leading-relaxed max-w-3xl">
          The Missing Piece (missingpiecepuzzles.fun) builds free browser-based solo and
          collaborative word puzzles alongside real-time TikTok LIVE interactive games for
          livestream creators and their communities.
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#F6C915]/25 bg-white/75 dark:bg-[#220838]/80 p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#D4A437]">
            <Tv size={16} />
            <span>TikTok LIVE Interactive Games</span>
          </div>
          <h2 className="text-xl font-bold">Built for Live Creators &amp; Chat Audiences</h2>
          <p className="text-sm opacity-80 leading-relaxed">
            Our interactive collection powers real-time word ladders, crowd Wordle, drawing &amp;
            guessing, survey game shows, and physics elimination arenas. Every title ships with
            transparent <code>/overlay</code> browser sources for TikTok LIVE Studio and OBS Studio,
            direct TikTok LIVE chat support, and TikFinity &amp; BetterTok webhook compatibility.
          </p>
          <Link
            to="/interactive-games"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B8860B] dark:text-[#F6C915] hover:underline underline-offset-4 pt-1"
          >
            Explore Interactive Games <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="rounded-2xl border border-[#F6C915]/25 bg-white/75 dark:bg-[#220838]/80 p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#D4A437]">
            <Sparkles size={16} />
            <span>Solo &amp; Co-Op Puzzles</span>
          </div>
          <h2 className="text-xl font-bold">Daily Brainteasers &amp; Giant Crosswords</h2>
          <p className="text-sm opacity-80 leading-relaxed">
            Play 20+ free browser puzzles including our 200x200 MP Colossal Crossword Atlas,
            real-time 30-player Colossal Co-Op, Strata 3D physics anagrams, daily word grids,
            rebus archives, and visual spot-the-difference challenges—with cloud sync and public
            leaderboards.
          </p>
          <Link
            to="/solo-games"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B8860B] dark:text-[#F6C915] hover:underline underline-offset-4 pt-1"
          >
            Browse Solo Games <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-[#2B0938]/15 dark:border-[#F6C915]/20 bg-white/70 dark:bg-[#1a062b]/80 p-6 sm:p-8 space-y-5">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#D4A437]">
          <Globe size={16} />
          <span>Multi-Language Play &amp; Studio Information</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm leading-relaxed opacity-90">
          <div className="space-y-2">
            <h2 className="text-base font-bold opacity-100">7 Dictionary Languages</h2>
            <p>
              Core word games support live dictionary switching across English, Spanish, French,
              German, Italian, Portuguese, and Filipino / Tagalog so international communities can
              play together effortlessly.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-bold opacity-100">Independent Platform</h2>
            <p>
              The Missing Piece is independently designed and operated in the United Kingdom. We
              are independent of TikTok and partner with community storefronts such as{' '}
              <a
                href="https://thegorillashack.co.uk/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 font-semibold"
              >
                The Gorilla Shack
              </a>
              .
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-current/10 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm">
          <span className="inline-flex items-center gap-2">
            <MapPin size={15} className="text-[#D4A437]" />
            <span>{ORGANIZATION_LOCATION_LABEL}</span>
          </span>
          <a
            href={`mailto:${ORGANIZATION_EMAIL}`}
            className="inline-flex items-center gap-2 font-semibold hover:underline underline-offset-4"
          >
            <Mail size={15} className="text-[#D4A437]" />
            <span>{ORGANIZATION_EMAIL}</span>
          </a>
          <a
            href={TIKTOK_OFFICIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold hover:underline underline-offset-4"
          >
            <span>@MissingPiecePuzzles on TikTok</span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
          <Link to="/contact" className="hover:underline underline-offset-4">
            Contact Us
          </Link>
          <Link to="/terms" className="inline-flex items-center gap-1.5 hover:underline underline-offset-4">
            <ShieldCheck size={15} />
            <span>Terms of Service &amp; Privacy</span>
          </Link>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F6C915] text-[#1D0830] font-bold text-sm hover:brightness-105 transition-all"
        >
          Back to Home <ArrowUpRight size={15} />
        </Link>
      </section>
    </main>
  );
}
