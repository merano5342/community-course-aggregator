import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Course } from '@/types/course';
import type { CourseView } from '@/stores/useFilterStore';
import { useFavoritesStore } from '@/stores/useFavoritesStore';
import { useCompareStore } from '@/stores/useCompareStore';
import { CourseCard } from '@/components/courses/CourseCard';
import { CourseListHeader, CourseListRow } from '@/components/courses/CourseListRow';

/** Courses rendered per batch; the next batch mounts when the end of the list nears the viewport. */
const BATCH = 60;

/**
 * How many courses each history entry had rendered, so Back to the list re-renders enough
 * rows for Layout to restore the scroll offset. Only reused while the filters are unchanged.
 */
const renderedCounts = new Map<string, { filterKey: string; count: number }>();

interface CourseResultsProps {
  courses: Course[];
  view: CourseView;
  isMobile: boolean;
  /** Serialized filters; the parent also uses it as this component's `key` to restart batching. */
  filterKey: string;
}

/**
 * The course grid / list. ~1,900 courses is too many DOM nodes to mount at once, so it renders
 * in batches as you scroll (no pager to click through).
 */
export function CourseResults({ courses, view, isMobile, filterKey }: CourseResultsProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const favorites = useFavoritesStore();
  const compare = useCompareStore();
  const [count, setCount] = useState(() => {
    const saved = renderedCounts.get(location.key);
    return saved && saved.filterKey === filterKey ? saved.count : BATCH;
  });
  const sentinelRef = useRef<HTMLDivElement>(null);
  const hasMore = count < courses.length;

  // Remember the count for this history entry (external store, not React state)
  useEffect(() => {
    renderedCounts.set(location.key, { filterKey, count });
  }, [location.key, filterKey, count]);

  // Load the next batch when the sentinel nears the viewport. Re-subscribing after every batch
  // makes the observer fire again if the sentinel is still in range.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setCount((c) => c + BATCH);
      },
      { rootMargin: '1200px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [count, hasMore]);

  const visible = courses.slice(0, count);
  const isFull = compare.isFull();

  return (
    <>
      {view === 'list' && !isMobile ? (
        <div className="overflow-hidden rounded-(--radius-lg) border border-black/6 bg-(--color-white) pt-3">
          <CourseListHeader />
          <div className="divide-y divide-black/5 border-t border-black/6">
            {visible.map((course) => (
              <CourseListRow
                key={course.id}
                course={course}
                isFavorite={favorites.has(course.id)}
                isInCompare={compare.has(course.id)}
                isCompareFull={isFull}
                onToggleFavorite={favorites.toggle}
                onToggleCompare={compare.toggle}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className={isMobile ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-(--card-gap)'}>
          {visible.map((course, i) => (
            <CourseCard
              key={course.id}
              course={course}
              isFavorite={favorites.has(course.id)}
              isInCompare={compare.has(course.id)}
              isCompareFull={isFull}
              onViewDetail={(c) => navigate(`/courses/${c.id}`)}
              onToggleFavorite={favorites.toggle}
              onToggleCompare={compare.toggle}
              compact={isMobile}
              index={i % BATCH}
            />
          ))}
        </div>
      )}

      {hasMore && (
        <div ref={sentinelRef} className="py-6 text-center text-(length:--text-sm) text-(--color-text-muted)">
          載入更多課程…（已顯示 {visible.length} / {courses.length}）
        </div>
      )}
    </>
  );
}
