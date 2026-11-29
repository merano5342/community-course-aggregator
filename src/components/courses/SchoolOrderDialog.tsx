import { useRef, useState } from 'react';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { buttonVariants } from '@/components/ui/button-variants';
import { useSchoolOrderStore } from '@/stores/useSchoolOrderStore';
import { cn } from '@/lib/utils';
import { SCHOOL_INFO, applySchoolOrder, getSchoolInfo, normalizeSchoolOrder } from '@/lib/courseUtils';

interface SchoolOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Schools that have courses; only these are shown, the rest keep their stored position. */
  schools: string[];
}

function move<T>(arr: T[], from: number, to: number): T[] {
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Drag-to-reorder list. Pointer events (not HTML5 drag-and-drop) so it works the same with a
 * mouse and on touch screens; ↑/↓ on a focused row moves it for keyboard users.
 */
function SchoolOrderEditor({ schools, onDone }: { schools: string[]; onDone: () => void }) {
  const { schoolOrder, setOrder } = useSchoolOrderStore();
  const [draft, setDraft] = useState(() => applySchoolOrder(schools, normalizeSchoolOrder(schoolOrder)));
  const [dragging, setDragging] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const defaultDraft = applySchoolOrder(schools, Object.keys(SCHOOL_INFO));
  const isDefault = draft.join() === defaultDraft.join();

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !listRef.current) return;
    // Target slot = how many other rows have their midpoint above the pointer
    const rows = [...listRef.current.children] as HTMLElement[];
    const target = rows.filter((row) => {
      if (row.dataset.school === dragging) return false;
      const rect = row.getBoundingClientRect();
      return rect.top + rect.height / 2 < e.clientY;
    }).length;
    const from = draft.indexOf(dragging);
    if (target !== from) setDraft(move(draft, from, target));
  };

  const save = () => {
    // Schools without courses keep their place after the ones shown here
    const rest = normalizeSchoolOrder(schoolOrder).filter((s) => !draft.includes(s));
    setOrder([...draft, ...rest]);
    onDone();
  };

  return (
    <>
      <ol
        ref={listRef}
        className="m-0 flex list-none flex-col gap-1.5 p-0"
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
      >
        {draft.map((key, i) => {
          const info = getSchoolInfo(key);
          const isDragging = dragging === key;
          return (
            <li
              key={key}
              data-school={key}
              tabIndex={0}
              aria-label={`${info.name}，第 ${i + 1} 位。按上下鍵調整順序`}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.parentElement?.setPointerCapture(e.pointerId);
                setDragging(key);
              }}
              onKeyDown={(e) => {
                const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
                if (to < 0 || to >= draft.length) return;
                e.preventDefault();
                setDraft(move(draft, i, to));
              }}
              className={cn(
                'flex h-11 cursor-grab touch-none items-center gap-3 rounded-(--radius-md) px-3 transition-colors duration-(--dur-fast) outline-none select-none focus-visible:ring-2 focus-visible:ring-(--color-accent)',
                isDragging
                  ? 'cursor-grabbing bg-(--color-white) ring-2 ring-(--color-accent)'
                  : 'bg-(--color-surface-bg) hover:bg-(--color-surface-card)',
              )}
            >
              <span className="w-4 text-right text-(length:--text-sm) font-semibold text-(--color-text-muted) tabular-nums">
                {i + 1}
              </span>
              <span
                className="rounded-full px-2 py-0.5 text-(length:--text-xs) font-semibold"
                // School colours come from a lookup table keyed by the data
                style={{ background: info.bg, color: info.color }}
              >
                {info.short}
              </span>
              <span className="flex-1 text-(length:--text-sm) text-(--color-text-primary)">{info.name}</span>
              {/* Grip icon */}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-(--color-text-muted)" aria-hidden>
                <circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" />
              </svg>
            </li>
          );
        })}
      </ol>

      <DialogFooter className="flex-row items-center sm:justify-between">
        <button
          type="button"
          disabled={isDefault}
          onClick={() => setDraft(defaultDraft)}
          className={cn(buttonVariants({ variant: 'ghost' }), 'mr-auto cursor-pointer text-(--color-text-secondary)')}
        >
          恢復預設
        </button>
        <div className="flex gap-2">
          <DialogClose className={cn(buttonVariants({ variant: 'outline' }), 'cursor-pointer')}>取消</DialogClose>
          <button type="button" onClick={save} className={cn(buttonVariants(), 'cursor-pointer px-4')}>
            儲存
          </button>
        </div>
      </DialogFooter>
    </>
  );
}

/** Modal for the school preference order (課程列表's school chips, 依學校 sort, 我的最愛 grouping). */
export function SchoolOrderDialog({ open, onOpenChange, schools }: SchoolOrderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-(--color-white) sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-(length:--text-lg) font-semibold">學校偏好順序</DialogTitle>
          <DialogDescription>
            拖拉調整順序。會套用到篩選的學校選項、「依學校」排序，以及我的最愛的排列。
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so the draft starts from the saved order each time */}
        {open && <SchoolOrderEditor schools={schools} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
