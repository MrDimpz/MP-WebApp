import { useEffect, useRef } from 'react';
import { ArrowDown, Sparkles } from 'lucide-react';

export const heroImage = '/hero-image.png';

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
            poster="/hero-image.webp"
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
            <span className="status-dot" /> THE MISSING PIECE · FIND YOUR SPACE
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
            Find your space to play. Launch TikTok LIVE interactive word games
            <br className="desktop-break" /> and 12 free daily browser crosswords &amp; puzzles.
          </p>
          <a className="button button-dark" href="#games">
            Let’s find your game <ArrowDown size={18} />
          </a>
          <p className="hero-note">Play with your audience. Or make it your own.</p>
        </div>
      </div>
      <div className="hero-media">
        <span className="vertical-label">BUILT AROUND PLAY</span>
        <picture>
          <source srcSet="/hero-image.webp" type="image/webp" />
          <img
            src={heroImage}
            width={1472}
            height={640}
            decoding="async"
            alt="Gold game controller and puzzle pieces on a purple background"
            fetchPriority="high"
          />
        </picture>
        <span className="media-sticker">
          Good content
          <br />
          starts with play.
          <span aria-hidden="true">✳</span>
        </span>
        <span className="media-caption">FOR CREATORS. FOR THE FUN OF IT.</span>
      </div>
    </section>
  );
}
