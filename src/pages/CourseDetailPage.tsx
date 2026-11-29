import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { Course, CourseInfoSection } from '@/types/course';
import { Badge } from '@/components/core/Badge';
import { buttonVariants } from '@/components/ui/button-variants';
import { DetailCard, InfoSectionCard, RichText } from '@/components/courses/CourseInfoSections';
import { useCourseDetail, useCourses } from '@/hooks/useCourses';
import { useFavoritesStore } from '@/stores/useFavoritesStore';
import { useCompareStore } from '@/stores/useCompareStore';
import { cn } from '@/lib/utils';
import {
  getSchoolInfo, STATUS_INFO, DAY_LABELS, TIME_SLOT_LABELS, DISCOUNT_MAP,
  formatFee, formatOriginalFee, formatDate, getSemesterColors, getCategoryShort, UNCATEGORIZED,
} from '@/lib/courseUtils';

/** Order of the main-column blocks; the outline slots in after 課前資訊. Unknown sections go last. */
const SECTION_ORDER = ['課程簡介', '課前資訊', '課程大綱', '課程相關費用', '講師介紹'];
const OUTLINE_TITLE = '課程大綱';

function sectionId(title: string) {
  return `section-${SECTION_ORDER.indexOf(title) === -1 ? encodeURIComponent(title) : SECTION_ORDER.indexOf(title)}`;
}

/** Older records have no infoSections; build the same blocks from the flat fields. */
function fallbackSections(c: Course): CourseInfoSection[] {
  const sections: CourseInfoSection[] = [];
  const intro = [
    c.description && { label: '課程介紹', value: c.description },
    c.targetAudience && { label: '適合對象', value: c.targetAudience },
  ].filter((x): x is { label: string; value: string } => !!x);
  if (intro.length) sections.push({ title: '課程簡介', items: intro });
  if (c.teacherBio) sections.push({ title: '講師介紹', items: [{ label: '講師', value: c.teacherBio }] });
  return sections;
}

/** "第1週｜主題｜內容" (see useCourses) → parts */
function parseOutline(line: string) {
  const [week = '', topic = '', ...rest] = line.split('｜');
  return { week, topic, content: rest.join('｜') };
}

const ICONS = {
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 3.6-7 8-7s8 3 8 7',
  heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
  back: 'M15 18l-6-6 6-6',
};

function Icon({ d, filled = false, className }: { d: string; filled?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-4 shrink-0', className)}
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

function Fact({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-3">
      <Icon d={icon} className="mt-0.5 text-(--color-text-muted)" />
      <div className="min-w-0 flex-1">
        <div className="text-(length:--text-xs) text-(--color-text-muted)">{label}</div>
        <div className="text-(length:--text-base) leading-(--leading-normal) text-(--color-text-primary)">{children}</div>
      </div>
    </div>
  );
}

function Pill({ children, color, bg }: { children: React.ReactNode; color: string; bg: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-[3px] text-(length:--text-xs) font-semibold"
      // School / semester colours come from lookup tables keyed by the data
      style={{ color, background: bg }}
    >
      {children}
    </span>
  );
}

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center text-(--color-text-muted)">{children}</div>
  );
}

export function CourseDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const school = id.slice(0, id.indexOf('_'));
  const { courses, isLoading: listLoading } = useCourses();
  const { course: detail, isLoading: detailLoading } = useCourseDetail(school, id);
  const favorites = useFavoritesStore();
  const compare = useCompareStore();

  const listCourse = courses.find((c) => c.id === id);
  const course: Course | null = listCourse || detail ? ({ ...listCourse, ...detail } as Course) : null;

  // In-app history exists → go back (keeps list filters and scroll); direct visit → course list
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/courses'));
  const backButton = (
    <button
      type="button"
      onClick={goBack}
      className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-(length:--text-sm) text-(--color-text-secondary) hover:text-(--color-text-primary)"
    >
      <Icon d={ICONS.back} />
      返回課程列表
    </button>
  );

  if (!course) {
    return (
      <div className="flex flex-col gap-4">
        {backButton}
        {listLoading || detailLoading ? (
          <CenteredMessage>載入中…</CenteredMessage>
        ) : (
          <CenteredMessage>
            <div className="text-(length:--text-lg) font-semibold text-(--color-text-primary)">找不到這門課程</div>
            <div>課程可能已下架，或網址有誤。</div>
            <Link to="/courses" className={buttonVariants({ size: 'lg' })}>瀏覽所有課程</Link>
          </CenteredMessage>
        )}
      </div>
    );
  }

  const schoolInfo = getSchoolInfo(course.school);
  const status = STATUS_INFO[course.status];
  const semesterColors = course.semester ? getSemesterColors(course.semester) : null;
  const hasDiscount = !!course.discount && !!DISCOUNT_MAP[course.discount];
  const isFavorite = favorites.has(course.id);
  const isInCompare = compare.has(course.id);
  const cancelled = course.status === 'cancelled';

  // Main column: the school's sections in a fixed order, with the outline slotted in
  const sections = course.infoSections?.length ? course.infoSections : fallbackSections(course);
  const rank = (title: string) => {
    const i = SECTION_ORDER.indexOf(title);
    return i === -1 ? SECTION_ORDER.length : i;
  };
  const blocks: { title: string; section?: CourseInfoSection }[] = [
    ...sections.map((section) => ({ title: section.title, section })),
    ...(course.outline?.length ? [{ title: OUTLINE_TITLE }] : []),
  ].sort((a, b) => rank(a.title) - rank(b.title));

  const quotaPct = course.quota ? Math.min(100, ((course.enrolled ?? 0) / course.quota) * 100) : 0;

  const summary = (
    <div className="flex flex-col gap-4 rounded-(--radius-lg) border border-black/6 bg-(--color-white) p-5">
      <div>
        <div className="text-(length:--text-xs) text-(--color-text-muted)">
          學分費{course.credits ? `・${course.credits} 學分` : ''}
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-heading text-(length:--text-2xl) font-bold text-(--color-text-primary)">
            {formatFee(course.fee, course.discount)}
          </span>
          {hasDiscount && (
            <>
              <s className="text-(length:--text-sm) text-(--color-text-muted)">{formatOriginalFee(course.fee)}</s>
              <span className="text-(length:--text-sm) font-semibold text-(--color-error)">{course.discount}</span>
            </>
          )}
        </div>
        <div className="mt-1 text-(length:--text-xs) text-(--color-text-muted)">雜費、材料費等其他費用見「課程相關費用」</div>
      </div>

      {course.quota != null && course.enrolled != null && (
        <div>
          <div className="mb-1.5 flex justify-between text-(length:--text-sm)">
            <span className="text-(--color-text-secondary)">報名人數</span>
            <span className="font-semibold tabular-nums">{course.enrolled} / {course.quota} 人</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-(--color-surface-card)">
            <div
              className={cn('h-full rounded-full', course.enrolled >= course.quota ? 'bg-(--color-error)' : 'bg-(--color-accent)')}
              // Width is the live enrolment ratio
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col divide-y divide-black/5 border-t border-black/6">
        <Fact icon={ICONS.calendar} label="上課時間">
          每週{DAY_LABELS[course.dayOfWeek]}・{TIME_SLOT_LABELS[course.timeSlot]}
        </Fact>
        <Fact icon={ICONS.clock} label="開課日期">
          {formatDate(course.startDate, { year: 'numeric', month: 'long', day: 'numeric' })}
          {course.weeks ? `・共 ${course.weeks} 週` : ''}
        </Fact>
        <Fact icon={ICONS.pin} label="上課地點">
          {course.location || '—'}
          {course.address && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(course.address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-(length:--text-sm) text-(--color-text-secondary) underline-offset-2 hover:underline"
            >
              {course.address}
            </a>
          )}
        </Fact>
        <Fact icon={ICONS.user} label="授課老師">
          {course.teacher.length > 0 ? course.teacher.join('、') : '—'}
        </Fact>
      </div>

      <div className="flex flex-col gap-2">
        <a
          href={cancelled ? undefined : course.detailUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={cancelled}
          className={cn(
            buttonVariants({ size: 'lg' }),
            'h-11 w-full rounded-(--radius-md) text-(length:--text-base) font-semibold no-underline',
            cancelled && 'pointer-events-none opacity-50',
          )}
        >
          {cancelled ? '課程已取消' : '前往學校網站報名'}
          {!cancelled && <Icon d={ICONS.external} />}
        </a>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => favorites.toggle(course.id)}
            aria-pressed={isFavorite}
            className={cn(
              buttonVariants({ variant: isFavorite ? 'default' : 'secondary', size: 'lg' }),
              'h-10 cursor-pointer rounded-(--radius-md)',
              isFavorite && 'bg-(--color-accent-subtle) text-(--color-accent) hover:bg-(--color-accent-subtle)',
            )}
          >
            <Icon d={ICONS.heart} filled={isFavorite} />
            {isFavorite ? '已加入最愛' : '加入最愛'}
          </button>
          <button
            type="button"
            onClick={() => compare.toggle(course.id)}
            aria-pressed={isInCompare}
            disabled={!isInCompare && compare.isFull()}
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'lg' }),
              'h-10 cursor-pointer rounded-(--radius-md)',
              isInCompare && 'bg-(--color-accent-subtle) text-(--color-accent) hover:bg-(--color-accent-subtle)',
            )}
          >
            {isInCompare ? '比較中' : compare.isFull() ? '比較已滿' : '加入比較'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-5 pb-10">
      <title>{`${course.name}｜${schoolInfo.name}｜鄰學`}</title>
      {backButton}

      {/* Title block */}
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Pill color={schoolInfo.color} bg={schoolInfo.bg}>{schoolInfo.name}</Pill>
          <Badge variant={status.variant} dot>{status.label}</Badge>
          {semesterColors && <Pill color={semesterColors.color} bg={semesterColors.bg}>{course.semester}</Pill>}
          {course.isNew && <Badge variant="accent">NEW</Badge>}
        </div>
        <h1 className="m-0 text-(length:--text-2xl) leading-(--leading-snug) font-bold text-(--color-text-primary)">
          {course.name}
        </h1>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-(length:--text-sm) text-(--color-text-secondary)">
          {course.category !== UNCATEGORIZED && <span title={course.category}>{getCategoryShort(course.category)}</span>}
          {course.code && <span className="font-mono">課號 {course.code}</span>}
          {course.enrollmentStatus && course.enrollmentStatus !== status.label && (
            <span>校方狀態：{course.enrollmentStatus}</span>
          )}
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Summary + actions: first on phones, sticky right column on desktop */}
        <aside className="lg:sticky lg:top-[calc(var(--header-height)+var(--space-4))] lg:order-2">
          {summary}
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:order-1">
          {/* Jump links to each block */}
          {blocks.length > 1 && (
            <nav className="flex flex-wrap gap-1.5" aria-label="本頁內容">
              {blocks.map((b) => (
                <button
                  key={b.title}
                  type="button"
                  onClick={() => document.getElementById(sectionId(b.title))?.scrollIntoView({ behavior: 'smooth' })}
                  className="h-7 cursor-pointer rounded-full border-0 bg-(--color-surface-card) px-3 text-(length:--text-sm) text-(--color-text-secondary) hover:bg-(--color-surface-border) hover:text-(--color-text-primary)"
                >
                  {b.title}
                </button>
              ))}
            </nav>
          )}

          {detailLoading && !detail && <CenteredMessage>載入詳細資料中…</CenteredMessage>}

          {blocks.map((b) =>
            b.section ? (
              <InfoSectionCard key={b.title} section={b.section} id={sectionId(b.title)} />
            ) : (
              <DetailCard key={b.title} title={`${OUTLINE_TITLE}（${course.outline!.length} 週）`} id={sectionId(b.title)}>
                <ol className="m-0 list-none divide-y divide-black/5 p-0">
                  {course.outline!.map((line, i) => {
                    const { week, topic, content } = parseOutline(line);
                    return (
                      <li key={i} className="flex gap-4 px-5 py-3">
                        <span className="w-14 shrink-0 pt-0.5 text-(length:--text-sm) font-semibold whitespace-nowrap text-(--color-accent) tabular-nums">
                          {week || `第${i + 1}週`}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-(length:--text-base) font-medium text-(--color-text-primary)">{topic}</div>
                          {content && (
                            <div className="mt-0.5 text-(length:--text-sm) leading-(--leading-normal) text-(--color-text-secondary)">
                              {content}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </DetailCard>
            ),
          )}

          {course.notes && (
            <DetailCard title="注意事項">
              <p className="m-0 px-5 py-3 text-(length:--text-base) leading-(--leading-loose) whitespace-pre-line">
                <RichText value={course.notes} />
              </p>
            </DetailCard>
          )}
        </div>
      </div>
    </div>
  );
}
