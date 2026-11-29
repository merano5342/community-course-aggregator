import type { CourseStatus, TimeSlot } from '@/types/course';

/**
 * Every array filter means "only these"; an empty array means 全部 (no restriction),
 * which is what each section's 全部 chip selects.
 */
export interface FilterState {
  search: string;
  semesters: string[];
  schools: string[];
  days: number[];
  timeSlots: TimeSlot[];
  categories: string[];
  statuses: CourseStatus[];
  onlyNew: boolean;
  /** Hide courses whose start date + weeks is already past (e.g. last summer's classes). */
  hideEnded: boolean;
  sortBy: 'date' | 'fee-asc' | 'fee-desc' | 'school';
}

export const DEFAULT_FILTERS: FilterState = {
  search: '', semesters: [], schools: [], days: [], timeSlots: [],
  categories: [], statuses: [], onlyNew: false, hideEnded: true, sortBy: 'date',
};

/** Filters the sidebar owns (not search / semester / sort), back to their defaults. */
export function resetSidebarFilters(f: FilterState): FilterState {
  return { ...DEFAULT_FILTERS, search: f.search, semesters: f.semesters, sortBy: f.sortBy };
}

/** Number of sidebar sections that currently narrow the list. */
export function countSidebarFilters(f: FilterState): number {
  return [
    f.schools.length > 0, f.days.length > 0, f.timeSlots.length > 0, f.categories.length > 0,
    f.statuses.length > 0, f.onlyNew, f.hideEnded !== DEFAULT_FILTERS.hideEnded,
  ].filter(Boolean).length;
}
