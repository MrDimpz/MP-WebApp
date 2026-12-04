import { Link } from 'react-router';
import { ArrowUpRight, Mail } from 'lucide-react';
import { ORGANIZATION_EMAIL } from '@/lib/seo-catalog';

export default function TermsPage() {
  return (
    <main className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
      <section className="space-y-3">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#D4A437]">
          Legal &amp; Platform Policies
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          Terms of Service &amp; Privacy Notice
        </h1>
        <p className="text-sm opacity-75">Last updated: December 2026</p>
      </section>

      <div className="space-y-6 text-sm sm:text-base leading-relaxed opacity-90">
        <section className="rounded-2xl border border-[#2B0938]/15 dark:border-[#F6C915]/20 bg-white/75 dark:bg-[#220838]/75 p-6 space-y-2.5">
          <h2 className="text-lg font-bold opacity-100">1. About The Missing Piece</h2>
          <p>
            The Missing Piece (<code>missingpiecepuzzles.fun</code>) provides free browser-based
            word, crossword, and puzzle games alongside interactive livestream game tools. By
            accessing or using the website, you agree to these Terms of Service.
          </p>
          <p>
            The Missing Piece is an independent puzzle studio and is not affiliated with, endorsed
            by, or sponsored by TikTok, ByteDance, or OBS Project.
          </p>
        </section>

        <section className="rounded-2xl border border-[#2B0938]/15 dark:border-[#F6C915]/20 bg-white/75 dark:bg-[#220838]/75 p-6 space-y-2.5">
          <h2 className="text-lg font-bold opacity-100">2. Acceptable Use &amp; Fair Play</h2>
          <p>
            You agree to use our games, co-op chat rooms, and interactive overlays respectfully.
            Abusive chat messages, automated scraping that disrupts gameplay, unauthorized access
            attempts, or leaderboard manipulation may result in account or room restrictions.
          </p>
        </section>

        <section className="rounded-2xl border border-[#2B0938]/15 dark:border-[#F6C915]/20 bg-white/75 dark:bg-[#220838]/75 p-6 space-y-2.5">
          <h2 className="text-lg font-bold opacity-100">3. Accounts, Cloud Sync &amp; Privacy</h2>
          <p>
            Solo games can be played immediately in your browser without registration. If you choose
            to sign in with Google or email and password, we store only the account profile,
            optional linked TikTok handle, avatar cosmetic items, and game progress needed to sync
            streaks, saves, and leaderboards across sessions.
          </p>
          <p>
            Essential local storage is used to preserve in-progress puzzles, accessibility
            preferences, and cookie consent choices. You may adjust your cookie preferences at any
            time from the site footer or request account data deletion by emailing{' '}
            <a
              href={`mailto:${ORGANIZATION_EMAIL}`}
              className="font-semibold underline underline-offset-4"
            >
              {ORGANIZATION_EMAIL}
            </a>
            .
          </p>
        </section>

        <section className="rounded-2xl border border-[#2B0938]/15 dark:border-[#F6C915]/20 bg-white/75 dark:bg-[#220838]/75 p-6 space-y-2.5">
          <h2 className="text-lg font-bold opacity-100">4. Intellectual Property &amp; Content Use</h2>
          <p>
            All original game designs, puzzle layouts, artwork, and software on
            missingpiecepuzzles.fun remain the property of The Missing Piece. Creators are welcome
            to broadcast live gameplay and overlays on streaming platforms with visible attribution
            to The Missing Piece. Automated crawlers must respect the directives and{' '}
            <code>Content-Signal</code> policy published in our <code>/robots.txt</code>.
          </p>
        </section>

        <section className="rounded-2xl border border-[#2B0938]/15 dark:border-[#F6C915]/20 bg-white/75 dark:bg-[#220838]/75 p-6 space-y-2.5">
          <h2 className="text-lg font-bold opacity-100">5. Contact &amp; Legal Enquiries</h2>
          <p>
            For questions about these terms, privacy requests, or copyright notices, please contact
            us directly:
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-5 text-sm font-semibold">
            <a
              href={`mailto:${ORGANIZATION_EMAIL}`}
              className="inline-flex items-center gap-2 text-[#B8860B] dark:text-[#F6C915] hover:underline underline-offset-4"
            >
              <Mail size={15} />
              <span>{ORGANIZATION_EMAIL}</span>
            </a>
            <Link to="/contact" className="hover:underline underline-offset-4">
              Contact Page
            </Link>
            <Link to="/about" className="hover:underline underline-offset-4">
              About Us
            </Link>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold hover:underline underline-offset-4"
        >
          Return to Homepage <ArrowUpRight size={15} />
        </Link>
      </div>
    </main>
  );
}
