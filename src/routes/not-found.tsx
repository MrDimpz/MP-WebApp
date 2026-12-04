import { Link, useLocation } from 'react-router';
import { ArrowUpRight, Compass, Home } from 'lucide-react';

export default function NotFoundPage() {
  const location = useLocation();

  return (
    <main className="max-w-2xl mx-auto px-5 sm:px-8 py-20 text-center space-y-6">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#F6C915]/15 border border-[#F6C915]/40 text-[#F6C915] mx-auto">
        <Compass size={28} />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#D4A437]">
          Error 404
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
          Missing Piece Not Found
        </h1>
        <p className="text-sm sm:text-base opacity-80 max-w-md mx-auto leading-relaxed">
          We couldn&apos;t find a page at{' '}
          <code className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-xs break-all">
            {location.pathname}
          </code>
          . It may have moved or never existed.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F6C915] text-[#1D0830] font-bold text-sm hover:brightness-105 transition-all shadow-md"
        >
          <Home size={16} />
          <span>Back to Home</span>
        </Link>
        <Link
          to="/solo-games"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-current/25 font-semibold text-sm hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <span>Solo Games</span>
          <ArrowUpRight size={15} />
        </Link>
        <Link
          to="/interactive-games"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-current/25 font-semibold text-sm hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <span>TikTok Interactive</span>
          <ArrowUpRight size={15} />
        </Link>
      </div>
    </main>
  );
}
