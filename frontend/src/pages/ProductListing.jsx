import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiRefreshCw, FiSliders, FiX } from 'react-icons/fi';
import productService from '../api/productService';
import ProductTile from '../components/ProductTile';
import { Button, Skeleton } from '../components/ui';
import { cn } from '../lib/cn';

const PAGE_SIZE = 12;

const CATEGORIES = [
  { id: '', label: 'All pieces' },
  { id: 'WOMEN', label: 'Women' },
  { id: 'MEN', label: 'Men' },
];

const PRICE_BANDS = [
  { id: '', label: 'Any price' },
  { id: 'under-1000', label: 'Under ₹1,000', minPrice: 0, maxPrice: 999 },
  { id: '1000-2500', label: '₹1,000 – ₹2,500', minPrice: 1000, maxPrice: 2500 },
  { id: '2500-5000', label: '₹2,500 – ₹5,000', minPrice: 2500, maxPrice: 5000 },
  { id: 'above-5000', label: 'Above ₹5,000', minPrice: 5000 },
];

const SORTS = [
  { id: '', label: 'Recommended' },
  { id: 'newest', label: 'Newest first', sort: 'id,desc' },
  { id: 'price-asc', label: 'Price: low to high', sort: 'price,asc' },
  { id: 'price-desc', label: 'Price: high to low', sort: 'price,desc' },
  { id: 'rating', label: 'Top rated', sort: 'averageRating,desc' },
  { id: 'stock', label: 'In stock first', sort: 'stock,desc' },
];

const FilterGroup = ({ title, children }) => (
  <div className="border-t border-line py-5 first:border-t-0 first:pt-0">
    <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">{title}</h3>
    <div className="mt-3 space-y-1">{children}</div>
  </div>
);

const FilterOption = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={cn(
      'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition',
      active ? 'bg-ink text-canvas' : 'text-ink hover:bg-ink/[0.05]'
    )}
  >
    {children}
  </button>
);

const ProductListing = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const category = searchParams.get('category') || '';
  const search = searchParams.get('search') || '';
  const sortId = searchParams.get('sort') || '';
  const bandId = searchParams.get('price') || '';
  const page = Math.max(Number(searchParams.get('page')) || 0, 0);

  const band = useMemo(() => PRICE_BANDS.find((item) => item.id === bandId) || PRICE_BANDS[0], [bandId]);
  const sort = useMemo(() => SORTS.find((item) => item.id === sortId) || SORTS[0], [sortId]);

  const setParams = (next, { resetPage = true } = {}) => {
    const params = new URLSearchParams(searchParams);

    Object.entries(next).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });

    if (resetPage) params.delete('page');
    setSearchParams(params, { replace: true });
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const result = await productService.getProducts({
          category,
          keyword: search,
          minPrice: band.minPrice,
          maxPrice: band.maxPrice,
          sort: sort.sort,
          page,
          size: PAGE_SIZE,
        });

        if (!cancelled) setPageData(result);
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Please check your connection and try again.');
          setPageData(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [category, search, band, sort, page]);

  const products = pageData?.content || [];
  const total = pageData?.totalElements || 0;
  const totalPages = pageData?.totalPages || 0;

  const heading = search
    ? `Results for “${search}”`
    : CATEGORIES.find((item) => item.id === category)?.label || 'All pieces';

  const filterPanel = (
    <>
      <FilterGroup title="Category">
        {CATEGORIES.map((item) => (
          <FilterOption
            key={item.id || 'all'}
            active={category === item.id}
            onClick={() => setParams({ category: item.id })}
          >
            {item.label}
          </FilterOption>
        ))}
      </FilterGroup>

      <FilterGroup title="Price">
        {PRICE_BANDS.map((item) => (
          <FilterOption
            key={item.id || 'any'}
            active={bandId === item.id}
            onClick={() => setParams({ price: item.id })}
          >
            {item.label}
          </FilterOption>
        ))}
      </FilterGroup>

      {(category || bandId || search) && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4 w-full"
          onClick={() => setSearchParams({}, { replace: true })}
        >
          Clear all filters
        </Button>
      )}
    </>
  );

  return (
    <div className="shell py-10 lg:py-14">
      <header className="max-w-2xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">The collection</p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          {heading}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {loading
            ? 'Loading pieces…'
            : `${total} ${total === 1 ? 'piece' : 'pieces'} in small-batch production`}
        </p>
      </header>

      <div className="mt-8 flex flex-wrap items-center gap-3 lg:mt-10">
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-[13px] font-semibold text-ink transition hover:border-ink/40 lg:hidden"
        >
          <FiSliders aria-hidden="true" className="h-4 w-4" /> Filters
        </button>

        {search && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.06] py-1 pl-3 pr-1.5 text-[12px] font-medium text-ink">
            “{search}”
            <button
              type="button"
              onClick={() => setParams({ search: '' })}
              aria-label="Clear search"
              className="grid h-5 w-5 place-items-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
            >
              <FiX aria-hidden="true" className="h-3 w-3" />
            </button>
          </span>
        )}

        {band.id && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.06] py-1 pl-3 pr-1.5 text-[12px] font-medium text-ink">
            {band.label}
            <button
              type="button"
              onClick={() => setParams({ price: '' })}
              aria-label="Clear price filter"
              className="grid h-5 w-5 place-items-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
            >
              <FiX aria-hidden="true" className="h-3 w-3" />
            </button>
          </span>
        )}

        <label className="ml-auto inline-flex items-center gap-2 text-[12px] text-muted">
          <span className="hidden sm:inline">Sort</span>
          <select
            value={sortId}
            onChange={(event) => setParams({ sort: event.target.value })}
            className="h-10 rounded-full border border-line bg-surface px-4 text-[13px] font-medium text-ink outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
          >
            {SORTS.map((item) => (
              <option key={item.id || 'default'} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtersOpen && (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-5 lg:hidden">{filterPanel}</div>
      )}

      <div className="mt-10 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <aside className="hidden lg:block">
          <div className="sticky top-28">{filterPanel}</div>
        </aside>

        <div>
          {loading ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index}>
                  <Skeleton className="aspect-portrait w-full rounded-2xl" />
                  <Skeleton className="mt-3 h-2.5 w-16" />
                  <Skeleton className="mt-2 h-3.5 w-3/4" />
                  <Skeleton className="mt-2 h-3 w-20" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-line bg-surface p-10 text-center">
              <p className="text-sm font-medium text-ink">We couldn’t load the collection.</p>
              <p className="mt-1 text-[13px] text-muted">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setSearchParams({}, { replace: true })}
              >
                <FiRefreshCw aria-hidden="true" /> Reset filters
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-12 text-center">
              <p className="text-sm font-medium text-ink">Nothing matches these filters.</p>
              <p className="mt-1 text-[13px] text-muted">Try a wider price range or the other collection.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setSearchParams({})}>
                View everything
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6">
                {products.map((product) => (
                  <ProductTile key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav aria-label="Pagination" className="mt-12 flex items-center justify-between gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setParams({ page: String(page - 1) }, { resetPage: false })}
                  >
                    <FiChevronLeft aria-hidden="true" /> Previous
                  </Button>

                  <p className="text-[12px] tabular-nums text-muted">
                    Page {page + 1} of {totalPages}
                  </p>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages - 1}
                    onClick={() => setParams({ page: String(page + 1) }, { resetPage: false })}
                  >
                    Next <FiChevronRight aria-hidden="true" />
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductListing;
