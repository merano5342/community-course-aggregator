import type { CourseStatus, TimeSlot } from '@/types/course';
import { getSchoolInfo, DAY_LABELS, TIME_SLOT_LABELS, TIME_SLOT_ICON, STATUS_INFO } from '@/lib/courseUtils';
import { cn } from '@/lib/utils';
import { type FilterState, countSidebarFilters, resetSidebarFilters } from './filterState';

function TimeSlotIcon({ slot }: { slot: TimeSlot }) {
  const icon = TIME_SLOT_ICON[slot];
  return (
    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {icon.circle && <circle cx={icon.circle[0]} cy={icon.circle[1]} r={icon.circle[2]} />}
      <path d={icon.path} />
    </svg>
  );
}

interface FilterSidebarProps {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  availableSchools: string[];
  availableCategories: string[];
  /** Inside the mobile drawer: full width, no card frame, and a close button in the header. */
  embedded?: boolean;
  onClose?: () => void;
  /** Opens the school preference-order dialog. */
  onEditSchoolOrder?: () => void;
}

/** Pill toggle. `activeClassName` / `activeStyle` let school chips use their own colours. */
function Chip({
  active, onClick, children, activeStyle,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  activeStyle?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border-0 px-3 text-(length:--text-sm) font-medium whitespace-nowrap transition-colors duration-(--dur-fast)',
        active && !activeStyle && 'bg-(--color-accent) text-white',
        !active && 'bg-(--color-surface-card) text-(--color-text-secondary) hover:bg-(--color-surface-border)',
      )}
      style={active ? activeStyle : undefined}
    >
      {children}
    </button>
  );
}

function Check({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-2 border-0 bg-transparent py-1 text-left text-(length:--text-sm) text-(--color-text-primary)"
    >
      <span
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded-sm',
          checked ? 'bg-(--color-accent)' : 'border-[1.5px] border-(--color-surface-border)',
        )}
      >
        {checked && (
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <polyline points="2,6 5,9 10,3" />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  );
}

/**
 * One filter group: title, a 全部 chip (active when nothing is picked) and the options.
 * The title row shows how many are picked plus a per-section 清除, right next to the options.
 */
function Section({
  title, picked, onClear, children, action,
}: {
  title: string;
  picked: number;
  onClear: () => void;
  children: React.ReactNode;
  /** Extra link shown at the right of the title row. */
  action?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 border-t border-black/6 pt-4 first:border-t-0 first:pt-0">
      <div className="flex h-5 items-center justify-between">
        <h3 className="m-0 text-(length:--text-xs) font-semibold tracking-(--tracking-wider) text-(--color-text-muted)">
          {title}
          {picked > 0 && <span className="ml-1.5 font-normal text-(--color-accent)">已選 {picked}</span>}
        </h3>
        <div className="flex items-center gap-3">
          {picked > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="cursor-pointer border-0 bg-transparent p-0 text-(length:--text-xs) text-(--color-text-muted) hover:text-(--color-text-primary)"
            >
              清除
            </button>
          )}
          {action}
        </div>
      </div>
      {children}
    </section>
  );
}

function toggle<T>(arr: T[], val: T): T[] {
  return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
}

const ALL_STATUSES: CourseStatus[] = ['open', 'full', 'delayed', 'cancelled'];
const ALL_TIME_SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening'];
// Monday first, the way course timetables are read
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function FilterSidebar({
  filters: f, onChange, availableSchools, availableCategories, embedded, onClose, onEditSchoolOrder,
}: FilterSidebarProps) {
  const set = (partial: Partial<FilterState>) => onChange({ ...f, ...partial });
  const activeCount = countSidebarFilters(f);

  return (
    <div
      className={cn(
        'flex flex-col',
        embedded ? 'w-full' : 'w-60 shrink-0 rounded-(--radius-lg) border border-black/6 bg-(--color-white)',
      )}
    >
      {/* Header: title, active count and 清除全部 sit together at the top of the options */}
      <div
        className={cn(
          'sticky top-0 z-1 flex items-center justify-between gap-2 border-b border-black/6 px-4 py-3',
          embedded ? 'bg-(--color-surface-bg)' : 'rounded-t-(--radius-lg) bg-(--color-white)',
        )}
      >
        <span className="flex items-center gap-1.5 text-(length:--text-sm) font-semibold">
          篩選條件
          {activeCount > 0 && (
            <span className="flex size-[18px] items-center justify-center rounded-full bg-(--color-accent) text-[11px] text-white">
              {activeCount}
            </span>
          )}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={() => onChange(resetSidebarFilters(f))}
            className="h-7 cursor-pointer rounded-full border-0 bg-transparent px-2.5 text-(length:--text-xs) font-medium text-(--color-accent) hover:bg-(--color-accent-subtle) disabled:cursor-default disabled:text-(--color-text-muted) disabled:opacity-50 disabled:hover:bg-transparent"
          >
            清除全部
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉篩選"
              className="flex size-8 cursor-pointer items-center justify-center rounded-(--radius-md) border-0 bg-transparent text-(--color-text-muted)"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {availableSchools.length > 0 && (
          <Section
            title="學校"
            picked={f.schools.length}
            onClear={() => set({ schools: [] })}
            action={onEditSchoolOrder && (
              <button
                type="button"
                onClick={onEditSchoolOrder}
                className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-(length:--text-xs) font-medium text-(--color-accent) hover:underline"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
                </svg>
                調整順序
              </button>
            )}
          >
            <div className="flex flex-wrap gap-1">
              <Chip active={f.schools.length === 0} onClick={() => set({ schools: [] })}>全部</Chip>
              {availableSchools.map((school) => {
                const info = getSchoolInfo(school);
                return (
                  <Chip
                    key={school}
                    active={f.schools.includes(school)}
                    onClick={() => set({ schools: toggle(f.schools, school) })}
                    // School colours come from a lookup table, not the theme
                    activeStyle={{ background: info.bg, color: info.color }}
                  >
                    <span className="size-[7px] shrink-0 rounded-full" style={{ background: info.color }} />
                    {info.short}
                  </Chip>
                );
              })}
            </div>
          </Section>
        )}

        <Section title="星期" picked={f.days.length} onClear={() => set({ days: [] })}>
          <div className="flex flex-wrap gap-1">
            <Chip active={f.days.length === 0} onClick={() => set({ days: [] })}>全部</Chip>
            {WEEK_ORDER.map((d) => (
              <Chip key={d} active={f.days.includes(d)} onClick={() => set({ days: toggle(f.days, d) })}>
                {DAY_LABELS[d]}
              </Chip>
            ))}
          </div>
        </Section>

        <Section title="時段" picked={f.timeSlots.length} onClear={() => set({ timeSlots: [] })}>
          <div className="flex flex-wrap gap-1">
            <Chip active={f.timeSlots.length === 0} onClick={() => set({ timeSlots: [] })}>全部</Chip>
            {ALL_TIME_SLOTS.map((slot) => (
              <Chip
                key={slot}
                active={f.timeSlots.includes(slot)}
                onClick={() => set({ timeSlots: toggle(f.timeSlots, slot) })}
              >
                <TimeSlotIcon slot={slot} />
                {TIME_SLOT_LABELS[slot]}
              </Chip>
            ))}
          </div>
        </Section>

        <Section title="開課狀態" picked={f.statuses.length} onClear={() => set({ statuses: [] })}>
          <div className="flex flex-wrap gap-1">
            <Chip active={f.statuses.length === 0} onClick={() => set({ statuses: [] })}>全部</Chip>
            {ALL_STATUSES.map((s) => (
              <Chip key={s} active={f.statuses.includes(s)} onClick={() => set({ statuses: toggle(f.statuses, s) })}>
                {STATUS_INFO[s].label}
              </Chip>
            ))}
          </div>
        </Section>

        {availableCategories.length > 0 && (
          <Section title="課程類別" picked={f.categories.length} onClear={() => set({ categories: [] })}>
            <div className="flex max-h-60 flex-col overflow-y-auto">
              <Check checked={f.categories.length === 0} onClick={() => set({ categories: [] })}>全部類別</Check>
              {availableCategories.map((cat) => (
                <Check
                  key={cat}
                  checked={f.categories.includes(cat)}
                  onClick={() => set({ categories: toggle(f.categories, cat) })}
                >
                  {cat}
                </Check>
              ))}
            </div>
          </Section>
        )}

        <Section
          title="其他"
          picked={(f.onlyNew ? 1 : 0) + (f.hideEnded ? 0 : 1)}
          onClear={() => set({ onlyNew: false, hideEnded: true })}
        >
          <div className="flex flex-col">
            <Check checked={f.hideEnded} onClick={() => set({ hideEnded: !f.hideEnded })}>隱藏已結束的課程</Check>
            <Check checked={f.onlyNew} onClick={() => set({ onlyNew: !f.onlyNew })}>僅顯示新課程</Check>
          </div>
        </Section>
      </div>
    </div>
  );
}
