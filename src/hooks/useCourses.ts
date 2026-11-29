import { useQuery } from '@tanstack/react-query';
import type { Course, CourseInfoSection } from '@/types/course';
import { SCHOOL_INFO, UNCATEGORIZED } from '@/lib/courseUtils';
import { MOCK_COURSES } from '@/data/mockCourses';

const FROG_BASE: Record<string, string> = {
  nangang:    'https://nangang.frog.tw',
  songshan:   'https://ss.twcc.org.tw',
  wenshan:    'https://wenshan.wenshan.org.tw',
  beitou:     'https://bt.btcc.org.tw',
  wanhua:     'https://whcc.twcu.org.tw',
  xinyi:      'https://xy.twcu.org.tw',
  zhongzheng: 'https://zzcc.twcc.org.tw',
  zhongshan:  'https://zscc.twcu.org.tw',
};

/** Shape of one record in public/data/courses/{list,detail}/*.json (camelCase, from scraper/models.py). */
interface RawCourse {
  id?: string;
  uHash?: string;
  name?: string;
  teacher?: string;
  category?: string;
  semester?: string;
  area?: string;
  startDate?: string;
  dayOfWeek?: number;
  timeSlot?: string;
  isMixed?: boolean;
  status?: string;
  imageUrl?: string;
  detailUrl?: string;
  fee?: number;
  weeks?: number;
  quota?: number;
  enrolled?: number;
  location?: string;
  description?: string;
  outline?: Array<{ week: string; topic: string; content?: string }>;
  targetAudience?: string;
  teacherBio?: string;
  notes?: string;
  code?: string;
  credits?: number;
  address?: string;
  enrollmentStatus?: string;
  infoSections?: CourseInfoSection[];
}

function normalizeScrapedCourse(raw: RawCourse, school: string): Course {
  const base = FROG_BASE[school] ?? '';
  const uHash: string = raw.uHash ?? '';

  // Scraper already provides dayOfWeek and timeSlot directly
  const dayOfWeek: number = raw.dayOfWeek ?? 0;
  const timeSlot = (raw.timeSlot ?? 'evening') as Course['timeSlot'];

  // imageUrl: prepend school base URL if it's a relative path
  let imageUrl: string | undefined = raw.imageUrl ?? undefined;
  if (imageUrl && !imageUrl.startsWith('http')) {
    imageUrl = `${base}/course/${imageUrl}`;
  }

  // outline: scraper returns {week, topic, content}[] → flatten to string[]
  const outline: string[] | undefined = raw.outline?.map((t) =>
    t.content ? `${t.week}｜${t.topic}｜${t.content}` : `${t.week}｜${t.topic}`,
  );

  // location: use specific location if available, fall back to area
  const location: string = raw.location ?? raw.area ?? '';

  return {
    id: raw.id ?? `${school}_${uHash}`,
    school,
    name: raw.name ?? '',
    teacher: raw.teacher ? raw.teacher.split('、').filter(Boolean) : [],
    // strip the '(11)'-style code some schools append, so all schools share one label
    category: raw.category?.replace(/\s*[（(]\d+[)）]\s*$/, '') || UNCATEGORIZED,
    dayOfWeek,
    timeSlot,
    // some schools publish '0000-00-00' for 未定; treat it like no date so it sorts last
    startDate: raw.startDate && !raw.startDate.startsWith('0000') ? raw.startDate : '',
    location,
    fee: raw.fee ?? 0,
    status: (raw.status ?? 'open') as Course['status'],
    weeks: raw.weeks ?? undefined,
    isNew: false,
    isMixed: raw.isMixed ?? false,
    detailUrl: raw.detailUrl ?? (uHash ? `${base}/course/m_course_detail.php?u=${uHash}` : base),
    imageUrl,
    quota: raw.quota ?? undefined,
    enrolled: raw.enrolled ?? undefined,
    description: raw.description ?? undefined,
    outline,
    targetAudience: raw.targetAudience ?? undefined,
    teacherBio: raw.teacherBio ?? undefined,
    notes: raw.notes ?? undefined,
    semester: raw.semester ?? undefined,
    code: raw.code || undefined,
    credits: raw.credits ?? undefined,
    address: raw.address ?? undefined,
    enrollmentStatus: raw.enrollmentStatus ?? undefined,
    infoSections: raw.infoSections ?? undefined,
  };
}

async function fetchSchoolCourses(school: string): Promise<Course[]> {
  const url = `${import.meta.env.BASE_URL}data/courses/list/${school}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${school}: HTTP ${res.status}`);
  const raw = await res.json();
  return (raw as RawCourse[]).map((c) => normalizeScrapedCourse(c, school));
}

async function fetchAllCourses(schools: string[]): Promise<Course[]> {
  const results = await Promise.allSettled(schools.map(fetchSchoolCourses));
  return results
    .filter((r): r is PromiseFulfilledResult<Course[]> => r.status === 'fulfilled')
    .flatMap((r) => r.value);
}

export function useCourses(schools?: string[]): {
  courses: Course[];
  isLoading: boolean;
  isRealData: boolean;
  error: Error | null;
} {
  const schoolList = schools ?? Object.keys(SCHOOL_INFO);

  const query = useQuery<Course[], Error>({
    queryKey: ['courses', schoolList],
    queryFn: () => fetchAllCourses(schoolList),
    staleTime: 1000 * 60 * 60,
    retry: 1,
  });

  // Fall back to mock data in dev when no JSON files exist yet
  const courses = query.data && query.data.length > 0 ? query.data : MOCK_COURSES;

  return {
    courses,
    isLoading: query.isLoading,
    isRealData: !!query.data && query.data.length > 0,
    error: query.error,
  };
}

async function fetchFullSchoolCourses(school: string): Promise<Course[]> {
  const url = `${import.meta.env.BASE_URL}data/courses/detail/${school}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${school}: HTTP ${res.status}`);
  const raw = await res.json();
  return (raw as RawCourse[]).map((c) => normalizeScrapedCourse(c, school));
}

export function useCourseDetail(school: string, id: string): {
  course: Course | null;
  isLoading: boolean;
} {
  const query = useQuery<Course[], Error>({
    queryKey: ['courses-full', school],
    queryFn: () => fetchFullSchoolCourses(school),
    staleTime: 1000 * 60 * 60,
    retry: 1,
    enabled: !!school && !!id,
  });

  const course = query.data?.find((c) => c.id === id) ?? null;
  return { course, isLoading: query.isLoading };
}
