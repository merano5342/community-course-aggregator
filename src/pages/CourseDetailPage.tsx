import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { Course, CourseInfoSection } from '@/types/course';
import { Badge } from '@/components/core/Badge';
import { buttonVariants } from '@/components/ui/button-variants';
import { DetailCard, InfoSectionCard, RichText } from '@/components/courses/CourseInfoSections';
import { FeeCard, IntroSection, PrepSection, TeacherSection } from '@/components/courses/CourseDetailSections';
import { useCourseDetail, useCourses } from '@/hooks/useCourses';
import { useFavoritesStore } from '@/stores/useFavoritesStore';
import { useCompareStore } from '@/stores/useCompareStore';
import { cn } from '@/lib/utils';
import {
  getSchoolInfo, STATUS_INFO, DAY_LABELS, TIME_SLOT_LABELS, DISCOUNT_MAP,
  formatFee, formatOriginalFee, formatDate, getSemesterColors, getCategoryShort, UNCATEGORIZED,
} from '@/lib/courseUtils';

const OUTLINE_TITLE = '課程大綱';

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
  // the scraper joins wrapped lines with a space; drop it between two CJK characters
  const content = rest.join('｜').replace(/([\u3000-\u9fff\uff00-\uffef]) (?=[\u3000-\u9fff\uff00-\uffef])/g, '$1');
  return { week, topic, content };
}

const ICONS = {
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  money: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  people: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 3.6-7 8-7s8 3 8 7',
  heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
  back: 'M15 18l-6-6 6-6',
  compare: 'M18 20V10M12 20V4M6 20v-6',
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

/** One row of the 課程資訊 card: icon, small label, value. */
function Fact({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 px-5 py-3">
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
      課程列表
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
  const isFull = course.quota != null && course.enrolled != null && course.enrolled >= course.quota;
  const schedule = `每週${DAY_LABELS[course.dayOfWeek]}・${TIME_SLOT_LABELS[course.timeSlot]}`;

  const sections = course.infoSections?.length ? course.infoSections : fallbackSections(course);
  const byTitle = (title: string) => sections.find((sec) => sec.title === title);
  const intro = byTitle('課程簡介');
  const prep = byTitle('課前資訊');
  const fees = byTitle('課程相關費用');
  const teacher = byTitle('講師介紹');
  const others = sections.filter((sec) => ![intro, prep, fees, teacher].includes(sec));

  const infoCard = (
    <DetailCard title="課程資訊">
      <div className="flex flex-col divide-y divide-black/5">
        <Fact icon={ICONS.calendar} label="上課時間">
          <span className="font-semibold">{schedule}</span>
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
        <Fact icon={ICONS.money} label={`學分費${course.credits ? `・${course.credits} 學分` : ''}`}>
          {formatFee(course.fee, course.discount)}
          {hasDiscount && (
            <>
              {' '}<s className="text-(length:--text-sm) text-(--color-text-muted)">{formatOriginalFee(course.fee)}</s>{' '}
              <span className="text-(length:--text-sm) text-(--color-error)">{course.discount}</span>
            </>
          )}
        </Fact>
        {course.quota != null && course.enrolled != null && (
          <Fact icon={ICONS.people} label="報名人數">
            <span className={cn('tabular-nums', isFull && 'font-semibold text-(--color-error)')}>
              {course.enrolled} / {course.quota} 人
            </span>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-(--color-surface-card)">
              <div
                className={cn('h-full rounded-full', isFull ? 'bg-(--color-error)' : 'bg-(--color-accent)')}
                // Width is the live enrolment ratio
                style={{ width: `${Math.min(100, (course.enrolled / course.quota) * 100)}%` }}
              />
            </div>
          </Fact>
        )}
      </div>
    </DetailCard>
  );

  const outlineCard = course.outline?.length ? (
          <DetailCard title={`${OUTLINE_TITLE}（${course.outline!.length} 週）`}>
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
  ) : null;

  const actions = (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        onClick={() => favorites.toggle(course.id)}
        aria-pressed={isFavorite}
        title={isFavorite ? '移除收藏' : '加入最愛'}
        className={cn(
          buttonVariants({ variant: 'secondary', size: 'lg' }),
          'h-10 cursor-pointer rounded-(--radius-md) px-3',
          isFavorite && 'bg-(--color-error-subtle) text-(--color-error) hover:bg-(--color-error-subtle)',
        )}
      >
        <Icon d={ICONS.heart} filled={isFavorite} />
        <span className="hidden sm:inline">{isFavorite ? '已收藏' : '收藏'}</span>
      </button>
      <button
        type="button"
        onClick={() => compare.toggle(course.id)}
        aria-pressed={isInCompare}
        disabled={!isInCompare && compare.isFull()}
        title={isInCompare ? '移除比較' : compare.isFull() ? '比較清單已滿（最多3門）' : '加入比較'}
        className={cn(
          buttonVariants({ variant: 'secondary', size: 'lg' }),
          'h-10 cursor-pointer rounded-(--radius-md) px-3',
          isInCompare && 'bg-(--color-accent-subtle) text-(--color-accent) hover:bg-(--color-accent-subtle)',
        )}
      >
        <Icon d={ICONS.compare} />
        <span className="hidden sm:inline">{isInCompare ? '比較中' : '比較'}</span>
      </button>
      <a
        href={cancelled ? undefined : course.detailUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={cancelled}
        className={cn(
          buttonVariants({ size: 'lg' }),
          'h-10 rounded-(--radius-md) px-3 font-semibold no-underline sm:px-4',
          cancelled && 'pointer-events-none opacity-50',
        )}
      >
        {cancelled ? '已取消' : '前往報名'}
        {!cancelled && <Icon d={ICONS.external} />}
      </a>
    </div>
  );

  // Reading priority: 簡介 > 大綱 = 講師 > 課程資訊 / 課前資訊 > 費用. Desktop puts 簡介 → 大綱 →
  // 課前資訊 → 費用 on the left and 講師 → 課程資訊 on the right; phones get one column in that
  // priority (the column wrappers become `display: contents` so `order` can interleave them).
  return (
    <div className="flex flex-col gap-3 pb-10">
      <title>{`${course.name}｜${schoolInfo.name}｜鄰學`}</title>

      {/* Back link and tags share one line; they scroll away */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-(length:--text-xs) text-(--color-text-secondary)">
        {backButton}
        <span className="h-3.5 w-px bg-black/12" aria-hidden />
        <Pill color={schoolInfo.color} bg={schoolInfo.bg}>{schoolInfo.name}</Pill>
        <Badge variant={status.variant} dot>{status.label}</Badge>
        {semesterColors && <Pill color={semesterColors.color} bg={semesterColors.bg}>{course.semester}</Pill>}
        {course.isNew && <Badge variant="accent">NEW</Badge>}
        {course.category !== UNCATEGORIZED && <span title={course.category}>{getCategoryShort(course.category)}</span>}
        {course.code && <span className="font-mono">課號 {course.code}</span>}
        {course.enrollmentStatus && course.enrollmentStatus !== status.label && (
          <span>校方：{course.enrollmentStatus}</span>
        )}
      </div>

      {/* Slim pinned bar: name, class time, actions */}
      <header className="sticky top-(--header-height) z-5 -mx-4 border-b border-black/8 bg-(--color-surface-bg) px-4 py-2.5 md:-mx-6 md:px-6">
        <div className="flex items-center gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:flex-row md:items-baseline md:gap-3">
            <h1
              className="m-0 line-clamp-2 min-w-0 text-(length:--text-lg) leading-(--leading-snug) font-bold text-(--color-text-primary) md:line-clamp-1 md:text-(length:--text-xl)"
              title={course.name}
            >
              {course.name}
            </h1>
            <span className="hidden shrink-0 text-(length:--text-lg) font-bold whitespace-nowrap text-(--color-accent) md:inline">
              {schedule}
            </span>
          </div>
          <div className="hidden md:flex">{actions}</div>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3 md:hidden">
          <span className="text-(length:--text-base) font-bold whitespace-nowrap text-(--color-accent)">{schedule}</span>
          {actions}
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4 max-lg:contents">
          {detailLoading && !detail && <CenteredMessage>載入詳細資料中…</CenteredMessage>}
          {intro && <div className="max-lg:order-1"><IntroSection section={intro} /></div>}
          {outlineCard && <div className="max-lg:order-2">{outlineCard}</div>}
          {prep && <div className="max-lg:order-5"><PrepSection section={prep} /></div>}
          {fees && <div className="max-lg:order-6"><FeeCard section={fees} /></div>}
          {others.map((sec) => (
            <div key={sec.title} className="max-lg:order-7"><InfoSectionCard section={sec} /></div>
          ))}
          {course.notes && (
            <div className="max-lg:order-8">
              <DetailCard title="注意事項">
                <p className="m-0 px-5 py-3 text-(length:--text-base) leading-(--leading-loose) whitespace-pre-line">
                  <RichText value={course.notes} />
                </p>
              </DetailCard>
            </div>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 max-lg:contents">
          {teacher && (
            <div className="max-lg:order-3">
              <TeacherSection section={teacher} fallbackName={course.teacher[0]} />
            </div>
          )}
          <div className="max-lg:order-4">{infoCard}</div>
        </aside>
      </div>
    </div>
  );
}
