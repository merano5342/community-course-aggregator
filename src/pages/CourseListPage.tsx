import { useState, useMemo } from 'react';
import { useCourses } from '@/hooks/useCourses';
import { useFilterStore } from '@/stores/useFilterStore';
import { useSchoolOrderStore } from '@/stores/useSchoolOrderStore';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useToday } from '@/hooks/useToday';
import { Input } from '@/components/core/Input';
import { CourseResults } from '@/components/courses/CourseResults';
import { FilterSidebar } from '@/components/courses/FilterSidebar';
import { SemesterTabs } from '@/components/courses/SemesterTabs';
import { SchoolOrderDialog } from '@/components/courses/SchoolOrderDialog';
import { countSidebarFilters, type FilterState } from '@/components/courses/filterState';
import { cn } from '@/lib/utils';
import { getUniqueCategories, getUniqueSchools, getUniqueSemesters, normalizeSchoolOrder, applySchoolOrder, isCourseEnded } from '@/lib/courseUtils';

export function CourseListPage() {
  const { courses, isLoading } = useCourses();
  const { filters, setFilters, reset: resetFilters, view, setView } = useFilterStore();
  const { schoolOrder } = useSchoolOrderStore();
  const isMobile = useIsMobile();
  const today = useToday();
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [showSchoolOrder, setShowSchoolOrder] = useState(false);
  // The mobile drawer sits above the dialog's layer, so close it first
  const openSchoolOrder = () => { setShowMobileFilter(false); setShowSchoolOrder(true); };

  const normalizedSchoolOrder = useMemo(() => normalizeSchoolOrder(schoolOrder), [schoolOrder]);
  const availableSchools = useMemo(
    () => applySchoolOrder(getUniqueSchools(courses), normalizedSchoolOrder),
    [courses, normalizedSchoolOrder],
  );
  const availableCategories = useMemo(() => getUniqueCategories(courses), [courses]);
  const availableSemesters = useMemo(() => getUniqueSemesters(courses), [courses]);

  // Every filter except the semester one, so the semester tabs can show live counts.
  const filteredExceptSemester = useMemo(() => {
    let result = [...courses];

    if (filters.search.trim()) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (c) => c.name.toLowerCase().includes(q) || c.teacher.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (filters.hideEnded && today) result = result.filter((c) => !isCourseEnded(c, today));
    if (filters.schools.length > 0) result = result.filter((c) => filters.schools.includes(c.school));
    if (filters.days.length > 0) result = result.filter((c) => filters.days.includes(c.dayOfWeek));
    if (filters.timeSlots.length > 0) result = result.filter((c) => filters.timeSlots.includes(c.timeSlot));
    if (filters.categories.length > 0) result = result.filter((c) => filters.categories.includes(c.category));
    if (filters.statuses.length > 0) result = result.filter((c) => filters.statuses.includes(c.status));
    if (filters.onlyNew) result = result.filter((c) => c.isNew);
    return result;
  }, [courses, filters, today]);

  const semesterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of filteredExceptSemester) if (c.semester) counts[c.semester] = (counts[c.semester] ?? 0) + 1;
    return counts;
  }, [filteredExceptSemester]);
  // Hide semesters that have nothing left (e.g. an ended summer term while 隱藏已結束 is on)
  const visibleSemesters = availableSemesters.filter((s) => (semesterCounts[s] ?? 0) > 0 || filters.semesters.includes(s));

  const filtered = useMemo(() => {
    const result = filters.semesters.length > 0
      ? filteredExceptSemester.filter((c) => c.semester != null && filters.semesters.includes(c.semester))
      : [...filteredExceptSemester];

    switch (filters.sortBy) {
      case 'fee-asc': return result.sort((a, b) => a.fee - b.fee);
      case 'fee-desc': return result.sort((a, b) => b.fee - a.fee);
      case 'school': return result.sort((a, b) => {
        const ai = normalizedSchoolOrder.indexOf(a.school);
        const bi = normalizedSchoolOrder.indexOf(b.school);
        return (ai === -1 ? 9999 : ai) - (bi === -1 ? 9999 : bi);
      });
      // Courses without a start date go last
      default: return result.sort((a, b) => (a.startDate || '9999').localeCompare(b.startDate || '9999'));
    }
  }, [filteredExceptSemester, filters.semesters, filters.sortBy, normalizedSchoolOrder]);

  const sidebarFilterCount = countSidebarFilters(filters);
  // Changing any filter or the sort restarts the batched rendering from the top
  const filterKey = JSON.stringify(filters);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', paddingBottom: 60,
      marginTop: isMobile ? 'calc(-1 * var(--space-4))' : 'calc(-1 * var(--space-6))',
    }}>
      {/* Search bar + mobile filter toggle */}
      <div style={{
        position: 'sticky', top: 'var(--header-height)', zIndex: 5,
        background: 'var(--color-surface-bg)',
        paddingTop: 'var(--space-3)', paddingBottom: 'var(--space-3)',
      }}>
        <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <div style={{ flex: 1, maxWidth: isMobile ? '100%' : 720 }}>
            <Input
              placeholder="搜尋課程名稱或老師…"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              prefix={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
              }
              suffix={
                filters.search ? (
                  <button
                    onClick={() => setFilters({ ...filters, search: '' })}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', color: 'var(--color-text-muted)' }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                ) : undefined
              }
            />
          </div>
          {isMobile && (
            <button
              onClick={() => setShowMobileFilter(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '0 14px', height: 40, flexShrink: 0,
                border: sidebarFilterCount > 0 ? '1.5px solid var(--color-accent)' : 'var(--border-medium)',
                borderRadius: 'var(--radius-md)', background: sidebarFilterCount > 0 ? 'var(--color-accent-subtle)' : 'var(--color-white)',
                cursor: 'pointer', fontSize: 'var(--text-sm)',
                color: sidebarFilterCount > 0 ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                fontWeight: 'var(--weight-medium)',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/>
              </svg>
              篩選{sidebarFilterCount > 0 ? ` (${sidebarFilterCount})` : ''}
            </button>
          )}
        </div>
        {visibleSemesters.length > 0 && (
          <div className="pt-3">
            <SemesterTabs
              semesters={visibleSemesters}
              counts={semesterCounts}
              selected={filters.semesters}
              onChange={(semesters) => setFilters({ ...filters, semesters })}
            />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-sm text-(--color-text-muted)">
            {isLoading ? '載入中…' : `共找到 ${filtered.length} 門課程`}
          </span>
          <div className="flex items-center gap-3">
            {!isMobile && (
              <div className="flex rounded-(--radius-md) bg-(--color-surface-card) p-0.5" role="group" aria-label="檢視方式">
                {([
                  ['grid', '卡片', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
                  ['list', '清單', 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
                ] as const).map(([v, label, d]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => setView(v)}
                    className={cn(
                      'flex h-7 cursor-pointer items-center gap-1 rounded-(--radius-sm) border-0 px-2.5 text-(length:--text-sm)',
                      view === v
                        ? 'bg-(--color-white) font-semibold text-(--color-text-primary)'
                        : 'bg-transparent text-(--color-text-secondary) hover:text-(--color-text-primary)',
                    )}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d={d} />
                    </svg>
                    {label}
                  </button>
                ))}
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-(--color-text-muted)">
              排序
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters({ ...filters, sortBy: e.target.value as FilterState['sortBy'] })}
                className="h-8 cursor-pointer rounded-(--radius-md) border border-black/12 bg-(--color-white) px-2 text-sm text-(--color-text-primary)"
              >
                <option value="date">開課日期（早→晚）</option>
                <option value="fee-asc">費用（低→高）</option>
                <option value="fee-desc">費用（高→低）</option>
                <option value="school">學校</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div style={{ display: 'flex', gap: 'var(--space-6)', alignItems: 'flex-start' }}>
        {/* Desktop filter sidebar */}
        {!isMobile && (
          <div style={{
            position: 'sticky',
            top: 'calc(var(--header-height) + 160px)' /* below the sticky search + semester bar */,
            alignSelf: 'flex-start',
            maxHeight: 'calc(100dvh - var(--header-height) - 160px - var(--space-4) - var(--bottom-bars-height, 0px))',
            overflowY: 'auto',
            flexShrink: 0,
          }}>
            <FilterSidebar
              filters={filters}
              onChange={setFilters}
              availableSchools={availableSchools}
              availableCategories={availableCategories}
              onEditSchoolOrder={openSchoolOrder}
            />
          </div>
        )}

        {/* Course grid */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {isLoading ? (
            <div style={{ color: 'var(--color-text-muted)', padding: 'var(--space-7) 0', textAlign: 'center' }}>
              載入中…
            </div>
          ) : filtered.length === 0 ? (
            <div style={{
              padding: 'var(--space-8) var(--space-6)', textAlign: 'center',
              background: 'var(--color-white)', borderRadius: 'var(--radius-xl)',
            }}>
              <div style={{ fontSize: 40, marginBottom: 'var(--space-3)' }}>🔍</div>
              <div style={{ fontSize: 'var(--text-lg)', fontWeight: 'var(--weight-semibold)', marginBottom: 'var(--space-2)' }}>
                找不到符合條件的課程
              </div>
              <div style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)' }}>
                試試調整篩選條件或清除搜尋關鍵字
              </div>
              <button
                onClick={() => resetFilters()}
                style={{
                  padding: '8px 20px', background: 'var(--color-accent)', color: 'white',
                  border: 'none', borderRadius: 'var(--radius-pill)', cursor: 'pointer',
                  fontSize: 'var(--text-sm)', fontWeight: 'var(--weight-semibold)',
                }}
              >
                清除全部篩選
              </button>
            </div>
          ) : (
            <CourseResults
              key={filterKey}
              filterKey={filterKey}
              courses={filtered}
              view={view}
              isMobile={isMobile}
            />
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {isMobile && showMobileFilter && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 500 }}
          onClick={() => setShowMobileFilter(false)}
        >
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)' }} />
          <div
            style={{
              position: 'absolute', left: 0, top: 0, bottom: 0, width: '85%', maxWidth: 320,
              background: 'var(--color-surface-bg)',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <FilterSidebar
              filters={filters}
              onChange={setFilters}
              availableSchools={availableSchools}
              availableCategories={availableCategories}
              onEditSchoolOrder={openSchoolOrder}
              embedded
              onClose={() => setShowMobileFilter(false)}
            />
            <div style={{ padding: 'var(--space-4)', borderTop: 'var(--border-subtle)' }}>
              <button
                onClick={() => setShowMobileFilter(false)}
                style={{
                  width: '100%', padding: '10px', background: 'var(--color-accent)',
                  color: 'white', border: 'none', borderRadius: 'var(--radius-md)',
                  fontWeight: 'var(--weight-semibold)', fontSize: 'var(--text-base)', cursor: 'pointer',
                }}
              >
                套用篩選（{filtered.length} 門）
              </button>
            </div>
          </div>
        </div>
      )}

      <SchoolOrderDialog open={showSchoolOrder} onOpenChange={setShowSchoolOrder} schools={availableSchools} />
    </div>
  );
}
