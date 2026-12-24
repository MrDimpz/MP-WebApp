import { useEffect, useRef } from 'react';
import { ArrowDown, Sparkles } from 'lucide-react';
import christmasHeroBanner from '@/assets/images/christmas_hero_banner_1798149232340.jpg';

export const heroImage = christmasHeroBanner;

export function Hero() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Pause hero background video when scrolled off-screen, tab hidden, or reduced motion preferred
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      video.pause();
      return;
    }

    let inView = true;
    const syncPlayback = () => {
      if (inView && !document.hidden) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = Boolean(entries[0]?.isIntersecting);
              syncPlayback();
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(video);

    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, []);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <div className="hero-bg" aria-hidden="true">
          <video
            ref={videoRef}
            className="hero-bg-video"
            src="/hero-video.mp4"
            poster={heroImage}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
          />
          <span className="hero-bg-grain" />
        </div>
        <div className="hero-copy-inner">
          <p className="eyebrow">
            <span className="status-dot" /> THE MISSING PIECE · CHRISTMAS EDITION
          </p>
          <h1 id="hero-title">
            Your content.
            <br />A little more{' '}
            <span className="play-word">
              play.
              <Sparkles aria-hidden="true" />
            </span>
          </h1>
          <p className="hero-description">
            Celebrate the season with TikTok LIVE interactive games
            <br className="desktop-break" /> and free daily browser crosswords &amp; puzzles.
          </p>
          <a className="button button-dark" href="#games">
            Let’s find your game <ArrowDown size={18} />
          </a>
          <p className="hero-note">Play with your audience. Or make it your own.</p>
        </div>
      </div>
      <div className="hero-media">
        <span className="vertical-label">HOLIDAY PLAY</span>
        <img
          src={heroImage}
          width={1472}
          height={640}
          decoding="async"
          referrerPolicy="no-referrer"
          alt="Gold retro game controller and wooden puzzle pieces on evergreen velvet with pine branches, holly berries, and warm Christmas lights"
          fetchPriority="high"
        />
        <span className="media-sticker">
          Holiday cheer
          <br />
          starts with play.
          <span aria-hidden="true">❄</span>
        </span>
        <span className="media-caption">SEASON’S GREETINGS · FOR CREATORS &amp; PLAYERS</span>
      </div>
    </section>
  );
}
