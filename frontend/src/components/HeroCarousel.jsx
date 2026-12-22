import { useCallback, useEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiPause, FiPlay } from 'react-icons/fi';
import { useReducedMotion } from 'framer-motion';
import { Button } from './ui';
import heroWomen from '../assets/home/hero.jpg';
import heroMen from '../assets/home/hero-men.jpg';
import heroCraft from '../assets/home/hero-craft.jpg';

const SLIDES = [
  {
    id: 'women',
    image: heroWomen,
    alt: 'Two models in oatmeal linen tailoring on a misty mountain path',
    eyebrow: 'Autumn / Winter 2026',
    title: 'Considered pieces for a quieter wardrobe.',
    copy: 'Natural fabrics, small batches and tailoring that outlives the season — cut and finished in the Himalayas.',
    primary: { label: 'Shop women', to: '/products?category=WOMEN' },
    secondary: { label: 'Shop men', to: '/products?category=MEN' },
    position: 'object-[62%_center] sm:object-center',
  },
  {
    id: 'men',
    image: heroMen,
    alt: 'Model in a long charcoal wool coat on a misty mountain road at dawn',
    eyebrow: 'The men’s edit',
    title: 'Tailoring that works as hard as you do.',
    copy: 'Wool overshirts, pleated trousers and shirts cut for long days and cold mornings.',
    primary: { label: 'Shop men', to: '/products?category=MEN' },
    secondary: { label: 'Explore all', to: '/products' },
    position: 'object-[62%_center] sm:object-center',
  },
  {
    id: 'craft',
    image: heroCraft,
    alt: 'Hands hand-stitching undyed linen on a wooden atelier table',
    eyebrow: 'Made in the mountains',
    title: 'Small batches, natural cloth, no waste.',
    copy: 'Every piece is cut in a limited run, in a palette designed to be worn together for years.',
    primary: { label: 'Explore the collection', to: '/products' },
    secondary: null,
    position: 'object-center',
  },
];

const AUTOPLAY_MS = 6500;

const HeroCarousel = () => {
  const trackRef = useRef(null);
  const skipScrollUntilRef = useRef(0);

  const [active, setActive] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);

  const reduceMotion = useReducedMotion();

  const goTo = useCallback(
    (index) => {
      const track = trackRef.current;
      if (!track) return;

      const next = (index + SLIDES.length) % SLIDES.length;
      skipScrollUntilRef.current = Date.now() + 700;
      track.scrollTo({
        left: next * track.clientWidth,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
      setActive(next);
    },
    [reduceMotion]
  );

  // Keep the index in sync with native swipe / trackpad scrolling.
  const handleScroll = () => {
    if (Date.now() < skipScrollUntilRef.current) return;

    const track = trackRef.current;
    if (!track) return;

    const next = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    const clamped = Math.min(Math.max(next, 0), SLIDES.length - 1);
    setActive((current) => (current === clamped ? current : clamped));
  };

  // Re-align on resize so the active slide stays fully in view.
  useEffect(() => {
    const onResize = () => {
      const track = trackRef.current;
      if (track) track.scrollTo({ left: active * track.clientWidth, behavior: 'auto' });
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [active]);

  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const autoplay = !reduceMotion && !hoverPaused && !userPaused && !pageHidden;

  useEffect(() => {
    if (!autoplay) return undefined;

    const timer = window.setTimeout(() => goTo(active + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [active, autoplay, goTo]);

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(active + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(active - 1);
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured collections"
      className="relative isolate bg-ink"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
    >
      <div
        ref={trackRef}
        tabIndex={0}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
      >
        {SLIDES.map((slide, index) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${SLIDES.length}: ${slide.title}`}
            inert={index !== active ? true : undefined}
            className="relative h-[74vh] min-h-[540px] max-h-[760px] w-full shrink-0 snap-start overflow-hidden lg:h-[660px]"
          >
            <img
              src={slide.image}
              alt={slide.alt}
              fetchPriority={index === 0 ? 'high' : 'auto'}
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover ${slide.position}`}
            />

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 hidden bg-gradient-to-r from-black/75 via-black/30 to-transparent sm:block"
            />

            <div className="absolute inset-0 flex items-end">
              <div className="shell w-full pb-28 sm:pb-32">
                <div className="max-w-2xl">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-white/70">
                    {slide.eyebrow}
                  </p>
                  <h2 className="mt-3 text-balance text-4xl font-semibold leading-[1.04] tracking-tight text-white sm:text-5xl lg:text-[56px]">
                    {slide.title}
                  </h2>
                  <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
                    {slide.copy}
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Button to={slide.primary.to} size="lg">
                      {slide.primary.label} <FiArrowRight aria-hidden="true" />
                    </Button>
                    {slide.secondary && (
                      <Button to={slide.secondary.to} size="lg" variant="glass">
                        {slide.secondary.label}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0">
        <div className="shell flex items-center justify-between gap-4 pb-6 sm:pb-8">
          <div className="pointer-events-auto flex items-center" role="group" aria-label="Choose slide">
            {SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Go to slide ${index + 1}: ${slide.title}`}
                aria-current={index === active ? 'true' : undefined}
                className="group grid h-9 place-items-center px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <span
                  className={`block h-1 rounded-full transition-all duration-300 ${
                    index === active ? 'w-9 bg-white' : 'w-5 bg-white/40 group-hover:bg-white/70'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-3">
            <span className="hidden text-[11px] font-medium tracking-[0.24em] text-white/70 sm:block">
              {String(active + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
            </span>

            <div className="flex items-center gap-2">
              {!reduceMotion && (
                <button
                  type="button"
                  onClick={() => setUserPaused((paused) => !paused)}
                  aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}
                  aria-pressed={userPaused}
                  className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  {userPaused ? <FiPlay aria-hidden="true" /> : <FiPause aria-hidden="true" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => goTo(active - 1)}
                aria-label="Previous slide"
                className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <FiArrowLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => goTo(active + 1)}
                aria-label="Next slide"
                className="grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <FiArrowRight aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroCarousel;
