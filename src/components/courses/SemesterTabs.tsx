import { cn } from '@/lib/utils';
import { getSemesterColors } from '@/lib/courseUtils';

interface SemesterTabsProps {
  /** Semesters to offer, newest first. */
  semesters: string[];
  /** Course count per semester (after every other filter), for the chip labels. */
  counts: Record<string, number>;
  selected: string[];
  onChange: (semesters: string[]) => void;
}

const chip =
  'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-(--dur-fast)';

/** One row of pill buttons: 全部學期 + one per semester. Single-select; 全部 clears it. */
export function SemesterTabs({ semesters, counts, selected, onChange }: SemesterTabsProps) {
  const total = semesters.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const isAll = selected.length === 0;

  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5" role="group" aria-label="學期">
      <button
        type="button"
        aria-pressed={isAll}
        onClick={() => onChange([])}
        className={cn(
          chip,
          isAll
            ? 'bg-(--color-accent) text-white'
            : 'bg-(--color-surface-card) text-(--color-text-secondary) hover:bg-(--color-surface-border)',
        )}
      >
        全部學期
        <span className="text-xs tabular-nums opacity-70">{total}</span>
      </button>
      {semesters.map((sem) => {
        const active = selected.includes(sem);
        const colors = getSemesterColors(sem);
        return (
          <button
            key={sem}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? [] : [sem])}
            className={cn(
              chip,
              !active && 'bg-(--color-surface-card) text-(--color-text-secondary) hover:bg-(--color-surface-border)',
            )}
            // Semester colors come from a lookup keyed by the scraped label.
            style={active ? { background: colors.bg, color: colors.color } : undefined}
          >
            <span className="size-2 rounded-full" style={{ background: colors.color }} />
            {sem}
            <span className="text-xs tabular-nums opacity-70">{counts[sem] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}
