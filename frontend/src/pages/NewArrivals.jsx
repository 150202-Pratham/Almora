import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiRefreshCw } from 'react-icons/fi';
import productService from '../api/productService';
import ProductTile from '../components/ProductTile';
import { Button, Skeleton } from '../components/ui';

const PAGE_SIZE = 8;

const NewArrivals = () => {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const loadPage = useCallback(async (nextPage) => {
    if (nextPage === 0) setLoading(true);
    else setLoadingMore(true);
    setError(null);

    try {
      const result = await productService.getProducts({
        sort: 'id,desc',
        page: nextPage,
        size: PAGE_SIZE,
      });

      setProducts((current) => (nextPage === 0 ? result.content : [...current, ...result.content]));
      setPage(result.page);
      setTotalPages(result.totalPages);
    } catch (err) {
      setError(err?.message || 'New arrivals could not be loaded.');
      if (nextPage === 0) setProducts([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadPage(0);
  }, [loadPage]);

  return (
    <div className="shell py-10 lg:py-14">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-xl">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">Just landed</p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
            New arrivals
          </h1>
          <p className="mt-2 text-sm text-muted">
            The newest pieces to leave the studio, cut in small numbers.
          </p>
        </div>

        <Link
          to="/products"
          className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink transition-colors hover:text-accent"
        >
          All pieces
          <FiArrowUpRight
            aria-hidden="true"
            className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </Link>
      </header>

      <div className="mt-8">
        {loading ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index}>
                <Skeleton className="aspect-portrait w-full rounded-2xl" />
                <Skeleton className="mt-3 h-2.5 w-16" />
                <Skeleton className="mt-2 h-3.5 w-3/4" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center">
            <p className="text-sm font-medium text-ink">We couldn’t load new arrivals.</p>
            <p className="mt-1 text-[13px] text-muted">{error}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => loadPage(0)}>
              <FiRefreshCw aria-hidden="true" /> Try again
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-12 text-center">
            <p className="text-sm font-medium text-ink">Nothing new in the studio right now.</p>
            <p className="mt-1 text-[13px] text-muted">Fresh pieces are added in small runs.</p>
            <Button to="/products" variant="outline" size="sm" className="mt-4">
              Browse the collection
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {products.map((product) => (
                <ProductTile key={product.id} product={product} />
              ))}
            </div>

            {page < totalPages - 1 && (
              <div className="mt-10 text-center">
                <Button variant="outline" onClick={() => loadPage(page + 1)} loading={loadingMore}>
                  Load more pieces
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default NewArrivals;
