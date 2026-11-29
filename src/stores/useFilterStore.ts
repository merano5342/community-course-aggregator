import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FILTERS, type FilterState } from '@/components/courses/filterState';

export type CourseView = 'grid' | 'list';

interface FilterStore {
  filters: FilterState;
  /** Card grid or compact list on desktop (phones always use the compact list). */
  view: CourseView;
  setFilters: (f: FilterState) => void;
  setView: (v: CourseView) => void;
  reset: () => void;
}

export const useFilterStore = create<FilterStore>()(
  persist(
    (set) => ({
      filters: DEFAULT_FILTERS,
      view: 'grid',
      setFilters: (filters) => set({ filters }),
      setView: (view) => set({ view }),
      reset: () => set({ filters: DEFAULT_FILTERS }),
    }),
    {
      name: 'cca_filters',
      // v1 replaced `excludeSpring` with `hideEnded`.
      // v2 made 全部時段 the default (was 晚上 only), so drop the old implicit evening-only default.
      // Fields missing from older saves are filled from DEFAULT_FILTERS.
      version: 2,
      migrate: (persisted, version) => {
        const old = (persisted as { filters?: Partial<FilterState> & { excludeSpring?: boolean } } | undefined)?.filters ?? {};
        const { excludeSpring: _dropped, ...rest } = old;
        void _dropped;
        if (version < 2 && rest.timeSlots?.length === 1 && rest.timeSlots[0] === 'evening') rest.timeSlots = [];
        return { filters: { ...DEFAULT_FILTERS, ...rest } } as FilterStore;
      },
    }
  )
);
