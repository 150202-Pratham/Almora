import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowRight,
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiPackage,
  FiRefreshCw,
  FiScissors,
  FiShield,
  FiTruck,
} from 'react-icons/fi';
import productService from '../api/productService';
import HeroCarousel from '../components/HeroCarousel';
import ProductTile from '../components/ProductTile';
import { Button, Reveal, Skeleton } from '../components/ui';
import womenImage from '../assets/home/women.jpg';
import menImage from '../assets/home/men.jpg';
import craftImage from '../assets/home/editorial-craft.jpg';
import lookWomen from '../assets/home/look-women.jpg';
import lookMen from '../assets/home/look-men.jpg';

const CATEGORY_TILES = [
  {
    label: 'Women',
    eyebrow: 'The women’s edit',
    to: '/products?category=WOMEN',
    image: womenImage,
    alt: 'Model wearing a long oatmeal linen dress in warm neutral tones',
  },
  {
    label: 'Men',
    eyebrow: 'The men’s edit',
    to: '/products?category=MEN',
    image: menImage,
    alt: 'Model wearing a charcoal wool overshirt with pleated trousers',
  },
];

const OFFERS = [
  { icon: FiTruck, title: 'Free shipping over ₹999', copy: 'On every order' },
  { icon: FiShield, title: 'Secure card payments', copy: 'Processed by Stripe' },
  { icon: FiScissors, title: 'Small-batch making', copy: 'Limited runs, no overstock' },
  { icon: FiPackage, title: 'Track every order', copy: 'Status updates in your account' },
];

const TICKER = [
  'Small-batch making',
  'Natural fibres',
  'Cut in the Himalayas',
  'Free shipping over ₹999',
];

const STANDARDS = [
  {
    title: 'Natural fibres only',
    copy: 'Linen, cotton and merino, chosen for how they soften with wear rather than how they photograph.',
  },
  {
    title: 'Limited runs',
    copy: 'Each style is cut in a small batch, so nothing is overproduced and nothing ends up as deadstock.',
  },
  {
    title: 'Built to be repaired',
    copy: 'Reinforced seams and generous hems, so a piece can be let out, patched or passed on.',
  },
];

const LOOKBOOK = [
  {
    image: lookWomen,
    alt: 'Woman walking in a long sand wool coat and ivory knit on a stone street',
    eyebrow: 'The women’s edit',
    title: 'The long coat',
    to: '/products?category=WOMEN',
  },
  {
    image: lookMen,
    alt: 'Man in a heavy oatmeal knit sweater and charcoal trousers against a plaster wall',
    eyebrow: 'The men’s edit',
    title: 'Knitwear, layered',
    to: '/products?category=MEN',
  },
];

const SectionHeading = ({ eyebrow, title, copy, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-5">
    <div className="max-w-xl">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h2>
      {copy && <p className="mt-2 text-sm leading-relaxed text-muted">{copy}</p>}
    </div>
    {action}
  </div>
);

const ViewAllLink = ({ to = '/products', children = 'All pieces' }) => (
  <Link
    to={to}
    className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink transition-colors hover:text-accent"
  >
    {children}
    <FiArrowUpRight
      aria-hidden="true"
      className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
    />
  </Link>
);

/* Horizontal scroll-snap rail with paging buttons. */
const ProductRail = ({ items, loading, error, onRetry }) => {
  const railRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;

    const max = rail.scrollWidth - rail.clientWidth;
    setEdges({
      start: rail.scrollLeft <= 4,
      end: max <= 4 || rail.scrollLeft >= max - 4,
    });
  }, []);

  useEffect(() => {
    updateEdges();
    const frame = requestAnimationFrame(updateEdges);
    const settle = window.setTimeout(updateEdges, 250);
    window.addEventListener('resize', updateEdges);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener('resize', updateEdges);
    };
  }, [items, updateEdges]);

  const page = (direction) => {
    const rail = railRef.current;
    if (!rail) return;

    const card = rail.querySelector('[data-rail-card]');
    const step = card ? card.getBoundingClientRect().width + 16 : rail.clientWidth * 0.8;
    rail.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="no-scrollbar -mx-5 mt-8 flex gap-4 overflow-hidden px-5 sm:mx-0 sm:px-0">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="w-[78%] shrink-0 sm:w-[46%] lg:w-[23.5%]">
            <Skeleton className="aspect-portrait w-full rounded-2xl" />
            <Skeleton className="mt-3 h-2.5 w-16" />
            <Skeleton className="mt-2 h-3.5 w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-8 rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-sm font-medium text-ink">We couldn’t load the latest pieces.</p>
        <p className="mt-1 text-[13px] text-muted">{error}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <FiRefreshCw aria-hidden="true" /> Try again
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
        <p className="text-sm font-medium text-ink">Nothing new in the studio right now.</p>
        <p className="mt-1 text-[13px] text-muted">Fresh pieces are added in small runs — browse the collection in the meantime.</p>
      </div>
    );
  }

  return (
    <div>
      <div
        ref={railRef}
        onScroll={updateEdges}
        className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory scroll-pl-5 gap-4 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:mx-0 sm:scroll-pl-0 sm:px-0"
      >
        {items.map((product) => (
          <div
            key={product.id}
            data-rail-card
            className="w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-[23.5%]"
          >
            <ProductTile product={product} />
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted">Swipe to explore</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => page(-1)}
            disabled={edges.start}
            aria-label="Previous pieces"
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
          >
            <FiChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => page(1)}
            disabled={edges.end}
            aria-label="More pieces"
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
          >
            <FiChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

const Home = () => {
  const [trending, setTrending] = useState([]);
  const [newIn, setNewIn] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [trendingPage, newestPage] = await Promise.all([
        // averageRating is a persisted column, so the backend can sort by it.
        productService.getProducts({ sort: 'averageRating,desc', page: 0, size: 8 }),
        productService.getProducts({ sort: 'id,desc', page: 0, size: 10 }),
      ]);

      setTrending(trendingPage.content);
      setNewIn(newestPage.content);
    } catch (err) {
      setError(err?.message || 'Please check your connection and try again.');
      setTrending([]);
      setNewIn([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  return (
    <div>
      <HeroCarousel />

      {/* Offers strip */}
      <section aria-label="Store services" className="border-b border-line bg-surface">
        <div className="shell grid grid-cols-2 gap-x-6 gap-y-5 py-6 sm:grid-cols-4">
          {OFFERS.map(({ icon: Icon, title, copy }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-ink">{title}</p>
                <p className="text-[11px] text-muted">{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Category tiles */}
      <section className="shell py-16 lg:py-24">
        <SectionHeading
          eyebrow="Shop by category"
          title="Two edits, one wardrobe"
          copy="Tailoring and easy layers for every day, in a palette that works together."
          action={<ViewAllLink />}
        />

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:gap-6">
          {CATEGORY_TILES.map((tile, index) => (
            <Reveal key={tile.label} delay={index * 0.06}>
              <Link
                to={tile.to}
                className="group relative block overflow-hidden rounded-2xl bg-surface-alt"
              >
                <div className="h-[340px] sm:h-[440px] lg:h-[520px]">
                  <img
                    src={tile.image}
                    alt={tile.alt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"
                />

                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/70">
                      {tile.eyebrow}
                    </p>
                    <h3 className="mt-1 text-2xl font-semibold text-white">{tile.label}</h3>
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition duration-300 group-hover:bg-white group-hover:text-ink">
                    <FiArrowRight aria-hidden="true" className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* New arrivals rail */}
      <section className="shell pb-16 lg:pb-24">
        <SectionHeading
          eyebrow="Just landed"
          title="New this week"
          copy="The latest pieces to leave the studio, cut in small numbers."
          action={<ViewAllLink>Browse the collection</ViewAllLink>}
        />
        <ProductRail
          items={newIn}
          loading={loading}
          error={error}
          onRetry={loadHome}
        />
      </section>

      {/* Brand ticker */}
      <section aria-label="Studio notes" className="overflow-hidden border-y border-line bg-surface py-3.5">
        <div className="flex w-max animate-ticker">
          {[0, 1].map((copy) => (
            <ul key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1 ? 'true' : undefined}>
              {TICKER.map((item) => (
                <li
                  key={`${copy}-${item}`}
                  className="flex items-center gap-6 px-6 text-[10px] font-semibold uppercase tracking-[0.24em] text-muted"
                >
                  {item}
                  <span aria-hidden="true" className="h-1 w-1 rounded-full bg-accent" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      {/* The Almora standard */}
      <section className="shell py-16 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <Reveal>
              <div className="relative">
                <div className="aspect-editorial overflow-hidden rounded-3xl bg-surface-alt">
                  <img
                    src={craftImage}
                    alt="Folded undyed linen and wool on an oak atelier table with thread and scissors"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="absolute -bottom-5 left-5 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lift sm:left-auto sm:-right-5">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-muted">Cut in</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-ink">Almora, India</p>
                </div>
              </div>
            </Reveal>
          </div>

          <div className="lg:col-span-7">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
              The Almora standard
            </p>
            <h2 className="mt-2 max-w-lg text-3xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-4xl">
              Fewer pieces. Better made.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted sm:text-[15px]">
              Almora started with a simple frustration: clothes that fall apart long before the season
              does. So we cut small, choose cloth for its hand and weight, and keep the range tight
              enough that everything works together.
            </p>

            <dl className="mt-8 divide-y divide-line border-y border-line">
              {STANDARDS.map((standard, index) => (
                <div key={standard.title} className="grid gap-1.5 py-5 sm:grid-cols-[auto_1fr] sm:gap-6">
                  <dt className="text-[11px] font-semibold tabular-nums text-accent sm:pt-0.5">
                    {String(index + 1).padStart(2, '0')}
                  </dt>
                  <dd>
                    <p className="text-[13px] font-semibold text-ink sm:text-sm">{standard.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{standard.copy}</p>
                  </dd>
                </div>
              ))}
            </dl>

            <Button to="/products" className="mt-8" size="lg">
              See the collection <FiArrowRight aria-hidden="true" />
            </Button>
          </div>
        </div>
      </section>

      {/* Lookbook */}
      <section className="border-y border-line bg-surface py-16 lg:py-24">
        <div className="shell">
          <SectionHeading
            eyebrow="The AW26 lookbook"
            title="Three ways into the season"
            copy="Shot on location in the hills, in the same palette you’ll find in the collection."
          />

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {LOOKBOOK.map((look, index) => (
              <Reveal key={look.title} delay={index * 0.06}>
                <Link
                  to={look.to}
                  className="group relative block h-[380px] overflow-hidden rounded-2xl bg-surface-alt sm:h-[440px] lg:h-[520px]"
                >
                  <img
                    src={look.image}
                    alt={look.alt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/70">
                      {look.eyebrow}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-3">
                      <h3 className="text-xl font-semibold text-white">{look.title}</h3>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition duration-300 group-hover:bg-white group-hover:text-ink">
                        <FiArrowRight aria-hidden="true" className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}

            <Reveal delay={0.12}>
              <div className="flex h-[380px] flex-col justify-between rounded-2xl bg-ink p-6 sm:h-[440px] lg:h-[520px] lg:p-8">
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-canvas/60">
                  Studio note
                </p>
                <blockquote className="text-2xl font-semibold leading-[1.15] tracking-tight text-canvas sm:text-[26px] lg:text-[30px]">
                  “The best wardrobe is the one you stop thinking about.”
                </blockquote>
                <div>
                  <p className="text-[12px] text-canvas/60">Almora studio, 2026</p>
                  <Link
                    to="/products"
                    className="group mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-canvas transition-colors hover:text-accent"
                  >
                    Shop the collection
                    <FiArrowRight
                      aria-hidden="true"
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Trending */}
      <section className="bg-surface-alt/50 py-16 lg:py-24">
        <div className="shell">
          <SectionHeading
            eyebrow="Trending now"
            title="Top rated pieces"
            copy="Ranked by customer reviews across both collections."
            action={<ViewAllLink>View all pieces</ViewAllLink>}
          />

          <div className="mt-8">
            {loading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index}>
                    <Skeleton className="aspect-portrait w-full rounded-2xl" />
                    <Skeleton className="mt-3 h-2.5 w-16" />
                    <Skeleton className="mt-2 h-3.5 w-3/4" />
                    <Skeleton className="mt-2 h-3 w-20" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-line bg-surface p-8 text-center">
                <p className="text-sm font-medium text-ink">We couldn’t load trending pieces.</p>
                <p className="mt-1 text-[13px] text-muted">{error}</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={loadHome}>
                  <FiRefreshCw aria-hidden="true" /> Try again
                </Button>
              </div>
            ) : trending.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
                <p className="text-sm font-medium text-ink">Nothing in this edit yet.</p>
                <p className="mt-1 text-[13px] text-muted">
                  New pieces are added in small runs — check the full collection in the meantime.
                </p>
                <Button to="/products" variant="outline" size="sm" className="mt-4">
                  Browse all pieces
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
                {trending.map((product, index) => (
                  <Reveal key={product.id} delay={Math.min(index * 0.04, 0.28)}>
                    <ProductTile product={product} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="shell py-16 lg:py-24">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-ink px-6 py-12 sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/25 blur-3xl"
            />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl">
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-canvas/60">
                  Personal styling
                </p>
                <h2 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-canvas sm:text-3xl">
                  Not sure where to start?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-canvas/70">
                  Tell us the occasion, the fit you like or the budget you have in mind, and we’ll point
                  you to the pieces that make sense.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Button to="/contact-us" size="lg">
                  Talk to us <FiArrowRight aria-hidden="true" />
                </Button>
                <Link
                  to="/products"
                  className="text-[13px] font-semibold text-canvas/70 underline decoration-canvas/30 underline-offset-4 transition-colors hover:text-canvas"
                >
                  Browse all pieces
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};

export default Home;
