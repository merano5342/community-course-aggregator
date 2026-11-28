import type { Course, CourseStatus, TimeSlot } from '@/types/course';
import type { BadgeProps } from '@/components/core/Badge';

export const SCHOOL_INFO: Record<string, { name: string; short: string; color: string; bg: string }> = {
  // 共同 CMS（m_course_list.php + select#q_semester）
  nangang:     { name: '南港社大', short: '南港', color: '#3e8a84', bg: '#c8e0de' },
  wenshan:     { name: '文山社大', short: '文山', color: '#5a9a6b', bg: '#cce5d4' },
  songshan:    { name: '松山社大', short: '松山', color: '#9b7040', bg: '#edd9c0' },
  beitou:      { name: '北投社大', short: '北投', color: '#c47a5a', bg: '#f5ddd0' },
  wanhua:      { name: '萬華社大', short: '萬華', color: '#8a6a7e', bg: '#e8d8e4' },
  xinyi:       { name: '信義社大', short: '信義', color: '#6a7a9a', bg: '#d8dcea' },
  zhongzheng:  { name: '中正社大', short: '中正', color: '#7a9060', bg: '#dce8cc' },
  zhongshan:   { name: '中山社大', short: '中山', color: '#6090a0', bg: '#c8dce8' },
  // 不同系統（需獨立 parser）
  datong:      { name: '大同社大', short: '大同', color: '#a06870', bg: '#eadada' },
  daan:        { name: '大安社大', short: '大安', color: '#608050', bg: '#d0e4c8' },
  shilin:      { name: '士林社大', short: '士林', color: '#7b6ea6', bg: '#dddaf0' },
  neihu:       { name: '內湖社大', short: '內湖', color: '#7068a0', bg: '#d8d8ee' },
};

export const DAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  morning: '上午',
  afternoon: '下午',
  evening: '晚上',
};

export const TIME_SLOT_ICON: Record<TimeSlot, { circle?: [number, number, number]; path: string }> = {
  morning: {
    path: 'M7 17A5 5 0 0 1 17 17M3 17h18M12 4v3M5.64 6.5l2.12 2.12M18.36 6.5l-2.12 2.12',
  },
  afternoon: {
    circle: [12, 12, 4],
    path: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
  },
  evening: {
    path: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
  },
};

export const STATUS_INFO: Record<CourseStatus, { label: string; variant: BadgeProps['variant'] }> = {
  open:      { label: '開放報名', variant: 'success' },
  full:      { label: '名額已滿', variant: 'error' },
  cancelled: { label: '已取消',   variant: 'neutral' },
  delayed:   { label: '延後開課', variant: 'warning' },
};

export const DISCOUNT_MAP: Record<string, number> = {
  '九折': 0.9, '八折': 0.8, '七折': 0.7,
  '六折': 0.6, '五折': 0.5, '四折': 0.4,
};

export function getSchoolInfo(school: string) {
  return SCHOOL_INFO[school] ?? { name: school, short: school, color: '#6e6c69', bg: '#e6e4e1' };
}

export function formatFee(fee: number, discount?: string | null): string {
  if (fee === 0) return '免費';
  const base = `NT$\u202F${fee.toLocaleString()}`;
  if (!discount || !DISCOUNT_MAP[discount]) return base;
  const discounted = Math.round(fee * DISCOUNT_MAP[discount]);
  return `NT$\u202F${discounted.toLocaleString()}`;
}

export function formatOriginalFee(fee: number): string {
  return `NT$\u202F${fee.toLocaleString()}`;
}

export function formatDaySlot(dayOfWeek: number, timeSlot: TimeSlot): string {
  return `每週${DAY_LABELS[dayOfWeek]} ${TIME_SLOT_LABELS[timeSlot]}`;
}

export function getUniqueValues<K extends keyof Course>(courses: Course[], key: K): Course[K][] {
  const seen = new Set<string>();
  const result: Course[K][] = [];
  for (const c of courses) {
    const v = c[key];
    const str = String(v);
    if (!seen.has(str)) { seen.add(str); result.push(v); }
  }
  return result;
}

export const UNCATEGORIZED = '未分類';

/** Official 教育部 categories in their standard order (學術 → 社團 → 生活藝能); 未分類 last. */
export function getUniqueCategories(courses: Course[]): string[] {
  return [...new Set(courses.map((c) => c.category))].sort((a, b) => {
    if (a === UNCATEGORIZED) return 1;
    if (b === UNCATEGORIZED) return -1;
    return a.localeCompare(b, 'zh-Hant');
  });
}

/** '生活藝能－運動舞蹈類' → '運動舞蹈類' for compact tags; the group prefix is dropped. */
export function getCategoryShort(category: string): string {
  return category.split('－').pop() ?? category;
}

export function getUniqueSchools(courses: Course[]): string[] {
  return [...new Set(courses.map((c) => c.school))];
}

/**
 * Formats an ISO date (YYYY-MM-DD) for display. Returns `fallback` when the scraper
 * had no date (empty string) or the value isn't parseable, instead of "Invalid Date".
 */
export function formatDate(
  dateStr: string | undefined,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'numeric', day: 'numeric' },
  fallback = '未定',
): string {
  if (!dateStr) return fallback;
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? fallback : d.toLocaleDateString('zh-TW', options);
}

/** Terms within one academic year (民國年), in calendar order. */
const TERM_ORDER = ['春', '暑', '秋', '冬'] as const;
type Term = (typeof TERM_ORDER)[number];

export const SEMESTER_COLORS: Record<Term | 'other', { color: string; bg: string }> = {
  春: { color: '#407840', bg: '#d4e8cc' },
  暑: { color: '#9a6020', bg: '#fde8c4' },
  秋: { color: '#8a4830', bg: '#f0d8c8' },
  冬: { color: '#4a6a8a', bg: '#d4e0ec' },
  other: { color: '#6e6c69', bg: '#e6e4e1' },
};

/** "115-秋季班" → { year: 115, term: '秋' } */
export function parseSemester(label: string): { year: number; term: Term | null } {
  const year = Number(label.match(/^(\d+)/)?.[1] ?? 0);
  const term = TERM_ORDER.find((t) => label.includes(t)) ?? null;
  return { year, term };
}

export function getSemesterColors(label: string) {
  return SEMESTER_COLORS[parseSemester(label).term ?? 'other'];
}

function semesterSortKey(label: string): number {
  const { year, term } = parseSemester(label);
  return year * 10 + (term ? TERM_ORDER.indexOf(term) : 9);
}

/** Unique semesters, newest first (e.g. 116-春季班, 115-冬季班, 115-秋季班, 115-暑期班). */
export function getUniqueSemesters(courses: Course[]): string[] {
  const set = new Set<string>();
  for (const c of courses) if (c.semester) set.add(c.semester);
  return [...set].sort((a, b) => semesterSortKey(b) - semesterSortKey(a));
}

/** Latest month (YYYY-MM) a term can still be running, for courses with no start date. */
const TERM_LAST_MONTH: Record<Term, (year: number) => string> = {
  春: (y) => `${y}-07`,
  暑: (y) => `${y}-09`,
  秋: (y) => `${y + 1}-02`,
  冬: (y) => `${y + 1}-04`,
};

/**
 * True when the course has certainly finished: start date + weeks is before `today` (YYYY-MM-DD).
 * Without a start date, falls back to the semester label (民國年 + term); otherwise not ended.
 */
export function isCourseEnded(course: Course, today: string): boolean {
  const start = new Date(course.startDate);
  if (!course.startDate || Number.isNaN(start.getTime())) {
    const { year, term } = parseSemester(course.semester ?? '');
    if (!year || !term) return false;
    return TERM_LAST_MONTH[term](year + 1911) < today.slice(0, 7);
  }
  const end = new Date(start);
  end.setDate(end.getDate() + (course.weeks ?? 18) * 7);
  return end.toISOString().slice(0, 10) < today;
}

/** Returns a merged school order: stored keys first (filtered to known schools), then any new schools appended. */
export function normalizeSchoolOrder(stored: string[]): string[] {
  const all = Object.keys(SCHOOL_INFO);
  return [
    ...stored.filter((s) => all.includes(s)),
    ...all.filter((s) => !stored.includes(s)),
  ];
}

/** Sorts an array of school keys by the given order (unknown schools go to the end). */
export function applySchoolOrder(schools: string[], order: string[]): string[] {
  return [...schools].sort((a, b) => {
    const ai = order.indexOf(a);
    const bi = order.indexOf(b);
    return (ai === -1 ? 9999 : ai) - (bi === -1 ? 9999 : bi);
  });
}

/** Returns set of course IDs that have a time conflict (same dayOfWeek + timeSlot as another). */
export function detectConflicts(courses: Course[]): Set<string> {
  const slotMap = new Map<string, string[]>();
  for (const c of courses) {
    const key = `${c.dayOfWeek}_${c.timeSlot}`;
    const group = slotMap.get(key) ?? [];
    group.push(c.id);
    slotMap.set(key, group);
  }
  const conflicting = new Set<string>();
  for (const ids of slotMap.values()) {
    if (ids.length > 1) ids.forEach((id) => conflicting.add(id));
  }
  return conflicting;
}
