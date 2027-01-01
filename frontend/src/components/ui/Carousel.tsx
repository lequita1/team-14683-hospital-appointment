'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';

export interface CarouselProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  getKey: (item: T, index: number) => string;
  title: string;
  emptyState?: ReactNode;
}

export function Carousel<T>({
  items,
  renderItem,
  getKey,
  title,
  emptyState,
}: CarouselProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft < maxScroll - 4);
    if (el.clientWidth > 0 && items.length > 0) {
      const approxWidth = el.scrollWidth / items.length;
      const idx = approxWidth > 0 ? Math.round(el.scrollLeft / approxWidth) : 0;
      setActivePage(Math.min(items.length - 1, Math.max(0, idx)));
    }
  }, [items.length]);

  useEffect(() => {
    syncScrollState();
    const el = trackRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => syncScrollState());
    observer.observe(el);
    return () => observer.disconnect();
  }, [syncScrollState]);

  function scrollByDirection(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.8));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  }

  function scrollToIndex(index: number) {
    const el = trackRef.current;
    if (!el || items.length === 0) return;
    const cardWidth = el.scrollWidth / items.length;
    el.scrollTo({ left: cardWidth * index, behavior: 'smooth' });
  }

  if (items.length === 0) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-[#17324d]">{title}</h3>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => scrollByDirection(-1)}
            disabled={!canScrollPrev}
            aria-label={`Previous ${title}`}
          >
            &larr;
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => scrollByDirection(1)}
            disabled={!canScrollNext}
            aria-label={`Next ${title}`}
          >
            &rarr;
          </Button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={syncScrollState}
        tabIndex={0}
        aria-roledescription="carousel"
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 scroll-smooth focus-visible:outline-3 focus-visible:outline-[#0e7fa3]"
      >
        {items.map((item, idx) => (
          <div
            key={getKey(item, idx)}
            className="w-[86%] shrink-0 snap-start sm:w-[48%] lg:w-[32%]"
          >
            {renderItem(item, idx)}
          </div>
        ))}
      </div>

      {items.length > 1 && (
        <div
          className="flex flex-wrap items-center justify-center gap-2 pt-1"
          aria-label={`${title} pagination`}
        >
          {items.map((item, idx) => (
            <button
              key={getKey(item, idx)}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`Go to item ${idx + 1} of ${items.length}`}
              aria-current={idx === activePage ? 'true' : undefined}
              className={`h-2 rounded-full transition-all duration-200 ${
                idx === activePage
                  ? 'w-6 bg-[#18a8d2]'
                  : 'w-2 bg-[#cbdbe6] hover:bg-[#718497]'
              }`}
            />
          ))}
          <span className="ml-2 text-xs font-semibold text-[#718497]">
            {activePage + 1} / {items.length}
          </span>
        </div>
      )}
    </section>
  );
}
