import { Link } from 'react-router-dom';
import type { Course } from '@/types/course';
import { Badge } from '@/components/core/Badge';
import { cn } from '@/lib/utils';
import {
  getSchoolInfo, STATUS_INFO, DAY_LABELS, TIME_SLOT_LABELS, formatFee, formatDate,
  getCategoryShort, UNCATEGORIZED,
} from '@/lib/courseUtils';

/**
 * Column template shared by the header and every row, so the columns line up. Below xl the
 * 開課日期 / 報名 columns fold into the course cell's second line to leave room for the name.
 */
export const LIST_COLUMNS =
  'grid grid-cols-[minmax(0,1fr)_6.5rem_5.5rem_4.5rem] items-center gap-3 xl:grid-cols-[minmax(0,1fr)_7rem_6.5rem_6rem_5rem_4.5rem] xl:gap-4';

export function CourseListHeader() {
  return (
    <div
      className={cn(
        LIST_COLUMNS,
        'px-4 pb-2 text-(length:--text-xs) font-semibold tracking-(--tracking-wide) text-(--color-text-muted)',
      )}
    >
      <span>課程</span>
      <span>上課時間</span>
      <span className="hidden xl:block">開課日期</span>
      <span className="text-right">學分費</span>
      <span className="hidden text-right xl:block">報名</span>
      <span />
    </div>
  );
}

interface CourseListRowProps {
  course: Course;
  isFavorite: boolean;
  isInCompare: boolean;
  isCompareFull: boolean;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => boolean;
}

function IconToggle({
  active, disabled, title, onClick, children, activeClassName,
}: {
  active: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
  activeClassName: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative z-1 flex size-8 cursor-pointer items-center justify-center rounded-(--radius-sm) border-0 transition-colors duration-(--dur-fast) disabled:cursor-not-allowed disabled:opacity-45',
        active ? activeClassName : 'bg-transparent text-(--color-text-muted) hover:bg-(--color-surface-card)',
      )}
    >
      {children}
    </button>
  );
}

/**
 * One course as a dense table row (desktop list view). The course name is the link, stretched
 * over the whole row with ::after so the row is clickable while the icon buttons stay usable.
 */
export function CourseListRow({
  course, isFavorite, isInCompare, isCompareFull, onToggleFavorite, onToggleCompare,
}: CourseListRowProps) {
  const school = getSchoolInfo(course.school);
  const status = STATUS_INFO[course.status];
  const full = course.quota != null && course.enrolled != null && course.enrolled >= course.quota;
  const startText = (
    <>
      {formatDate(course.startDate, { month: 'numeric', day: 'numeric' })}
      {course.weeks ? `・${course.weeks}週` : ''}
    </>
  );
  const quotaText = course.quota != null && course.enrolled != null ? `${course.enrolled}/${course.quota}` : '—';

  return (
    <div
      className={cn(
        LIST_COLUMNS,
        'relative px-4 py-3 transition-colors duration-(--dur-fast) hover:bg-(--color-white-muted)',
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
            // School colours come from a lookup table keyed by the data
            style={{ background: school.bg, color: school.color }}
          >
            {school.short}
          </span>
          <Link
            to={`/courses/${course.id}`}
            className="truncate text-(length:--text-base) font-semibold text-(--color-text-primary) no-underline after:absolute after:inset-0 hover:text-(--color-accent)"
          >
            {course.name}
          </Link>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-(length:--text-xs) text-(--color-text-secondary)">
          {course.status !== 'open' && (
            <span className="shrink-0 whitespace-nowrap">
              <Badge variant={status.variant} dot>{status.label}</Badge>
            </span>
          )}
          <span className="truncate">
            {course.teacher.join('、') || '—'}
            {course.category !== UNCATEGORIZED && ` ・ ${getCategoryShort(course.category)}`}
            <span className="xl:hidden"> ・ {startText} 開課 ・ 報名 {quotaText}</span>
          </span>
        </div>
      </div>

      <span className="text-(length:--text-sm) font-semibold text-(--color-text-primary)">
        週{DAY_LABELS[course.dayOfWeek]}・{TIME_SLOT_LABELS[course.timeSlot]}
      </span>
      <span className="hidden text-(length:--text-sm) text-(--color-text-secondary) tabular-nums xl:block">
        {startText}
      </span>
      <span className="text-right text-(length:--text-sm) text-(--color-text-primary) tabular-nums">
        {formatFee(course.fee, course.discount)}
      </span>
      <span
        className={cn(
          'hidden text-right text-(length:--text-sm) tabular-nums xl:block',
          full ? 'text-(--color-error)' : 'text-(--color-text-secondary)',
        )}
      >
        {quotaText}
      </span>

      <div className="flex justify-end gap-0.5">
        <IconToggle
          active={isFavorite}
          title={isFavorite ? '移除收藏' : '加入最愛'}
          onClick={() => onToggleFavorite(course.id)}
          activeClassName="bg-(--color-error-subtle) text-(--color-error)"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </IconToggle>
        <IconToggle
          active={isInCompare}
          disabled={!isInCompare && isCompareFull}
          title={isInCompare ? '移除比較' : isCompareFull ? '比較清單已滿（最多3門）' : '加入比較'}
          onClick={() => onToggleCompare(course.id)}
          activeClassName="bg-(--color-accent-subtle) text-(--color-accent)"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        </IconToggle>
      </div>
    </div>
  );
}
