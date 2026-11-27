import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FILTERS, type FilterState } from '@/components/courses/filterState';

interface FilterStore {
  filters: FilterState;
  setFilters: (f: FilterState) => void;
  reset: () => void;
}

export const useFilterStore = create<FilterStore>()(
  persist(
    (set) => ({
      filters: DEFAULT_FILTERS,
      setFilters: (filters) => set({ filters }),
      reset: () => set({ filters: DEFAULT_FILTERS }),
    }),
    {
      name: 'cca_filters',
      // v1 replaced `excludeSpring` with `hideEnded`; fill in any fields missing from older saves.
      version: 1,
      migrate: (persisted) => {
        const old = (persisted as { filters?: Partial<FilterState> & { excludeSpring?: boolean } } | undefined)?.filters ?? {};
        const { excludeSpring: _dropped, ...rest } = old;
        void _dropped;
        return { filters: { ...DEFAULT_FILTERS, ...rest } } as FilterStore;
      },
    }
  )
);
