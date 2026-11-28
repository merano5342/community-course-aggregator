export type TimeSlot = 'morning' | 'afternoon' | 'evening';

export type CourseStatus = 'open' | 'full' | 'cancelled' | 'delayed';

/** One labelled block from the school's detail page, e.g. 課前資訊 / 課程相關費用 / 講師介紹. */
export interface CourseInfoSection {
  title: string;
  items: { label: string; value: string }[];
}

export interface Course {
  /** hash from URL query param u=xxxxx */
  id: string;
  school: string;
  name: string;
  teacher: string[];
  category: string;
  /** 0=日、1=一 … 6=六 */
  dayOfWeek: number;
  timeSlot: TimeSlot;
  /** ISO date string */
  startDate: string;
  location: string;
  /** 學分費（元），0 = 免費 */
  fee: number;
  discount?: string | null;
  status: CourseStatus;
  weeks?: number;
  isNew: boolean;
  isMixed: boolean;
  detailUrl: string;
  imageUrl?: string;
  description?: string;
  outline?: string[];
  targetAudience?: string;
  teacherBio?: string;
  notes?: string;
  quota?: number;
  enrolled?: number;
  semester?: string;
  code?: string;
  credits?: number;
  /** Street address of the location, when the school lists one */
  address?: string;
  /** The school's own status wording, e.g. 額滿 / 招生中 */
  enrollmentStatus?: string;
  /** Every section of the detail page except images (detail JSON only) */
  infoSections?: CourseInfoSection[];
}
