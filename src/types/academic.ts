export type NavPage =
  | 'dashboard'
  | 'tasks'
  | 'calendar'
  | 'gpa'
  | 'insights'
  | 'focus'
  | 'notes'
  | 'profile';

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface TaskAttachment {
  id: string;
  name: string;
  url: string;
}

export interface TaskItem {
  id: string;
  userId: string;
  title: string;
  description: string;
  course: string;
  deadline: string; // YYYY-MM-DDTHH:mm or YYYY-MM-DD
  priority: TaskPriority;
  status: TaskStatus;
  attachments?: TaskAttachment[];
  createdAt: string;
  updatedAt: string;
}

export type EventCategory = 'class' | 'deadline' | 'event';

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  notes: string;
  createdAt: string;
}

export type GradeLetter = 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'D' | 'E';

export const GRADE_SCALE: Record<GradeLetter, number> = {
  A: 4.0,
  'A-': 3.7,
  'B+': 3.3,
  B: 3.0,
  'B-': 2.7,
  'C+': 2.3,
  C: 2.0,
  D: 1.0,
  E: 0.0,
};

export const GRADE_LETTERS: GradeLetter[] = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'E'];

export interface CourseGrade {
  id: string;
  name: string;
  sks: number;
  gradeLetter: GradeLetter;
}

export interface Semester {
  id: string;
  userId: string;
  name: string;
  order: number;
  courses: CourseGrade[];
  createdAt?: string;
  updatedAt?: string;
}

export interface NoteItem {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSessionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  startedAt: string; // ISO string
  minutes: number;
  taskTitle?: string;
}

export interface FocusStats {
  userId: string;
  completedSessions: number;
  totalFocusMinutes: number;
  lastSessionDate: string | null;
  sessions?: FocusSessionRecord[];
  updatedAt?: string;
}

export type CloudSyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

export interface UserProfile {
  id: string; // Firebase Auth UID
  fullName: string;
  email: string;
  major: string;
  university: string;
  currentSemester: number;
  targetGpa: number;
  avatarUrl?: string;
  reminderEnabled?: boolean;
  reminderLeadMinutes?: number;
  reminderH3?: boolean;
  reminderH1?: boolean;
  reminderDue?: boolean;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface ConfirmState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'warning';
  onConfirm: () => void | PersistResult | Promise<void | PersistResult>;
}

export interface PersistResult {
  ok: boolean;
  error?: string;
}

/**
 * Menghitung IPS (Indeks Prestasi Semester) berbobot SKS.
 */
export function calculateSemesterSummary(courses: CourseGrade[]): {
  totalSks: number;
  totalPoints: number;
  ips: number;
} {
  if (courses.length === 0) {
    return { totalSks: 0, totalPoints: 0, ips: 0 };
  }
  let totalSks = 0;
  let totalPoints = 0;

  for (const course of courses) {
    const sks = Number(course.sks) || 0;
    const weight = GRADE_SCALE[course.gradeLetter] ?? 0;
    totalSks += sks;
    totalPoints += sks * weight;
  }

  return {
    totalSks,
    totalPoints,
    ips: totalSks > 0 ? totalPoints / totalSks : 0,
  };
}

/**
 * Menghitung IPK kumulatif dan progres per semester berbobot SKS.
 */
export function calculateCumulativeGpa(semesters: Semester[]): {
  totalSks: number;
  ipk: number;
  progression: Array<{
    semesterId: string;
    semesterName: string;
    ips: number;
    cumulativeIpk: number;
    sks: number;
  }>;
} {
  const sorted = [...semesters].sort((a, b) => a.order - b.order);
  let runningSks = 0;
  let runningPoints = 0;

  const progression = sorted.map((sem) => {
    const { totalSks, totalPoints, ips } = calculateSemesterSummary(sem.courses);
    runningSks += totalSks;
    runningPoints += totalPoints;
    return {
      semesterId: sem.id,
      semesterName: sem.name,
      ips: Number(ips.toFixed(2)),
      cumulativeIpk: runningSks > 0 ? Number((runningPoints / runningSks).toFixed(2)) : 0,
      sks: totalSks,
    };
  });

  return {
    totalSks: runningSks,
    ipk: runningSks > 0 ? runningPoints / runningSks : 0,
    progression,
  };
}

/**
 * Menghitung prediksi IPK berdasarkan mata kuliah/nilai rencana semester berikutnya.
 */
export function calculatePredictedGpa(
  semesters: Semester[],
  plannedCourses: Array<{ sks: number; gradeLetter: GradeLetter }>,
): {
  currentTotalSks: number;
  currentTotalPoints: number;
  currentIpk: number;
  plannedSks: number;
  plannedIps: number;
  projectedTotalSks: number;
  projectedIpk: number;
} {
  let currentTotalSks = 0;
  let currentTotalPoints = 0;
  for (const sem of semesters) {
    const sum = calculateSemesterSummary(sem.courses);
    currentTotalSks += sum.totalSks;
    currentTotalPoints += sum.totalPoints;
  }

  let plannedSks = 0;
  let plannedPoints = 0;
  for (const course of plannedCourses) {
    const sks = Math.max(0, Number(course.sks) || 0);
    const weight = GRADE_SCALE[course.gradeLetter] ?? 0;
    plannedSks += sks;
    plannedPoints += sks * weight;
  }

  const currentIpk = currentTotalSks > 0 ? currentTotalPoints / currentTotalSks : 0;
  const plannedIps = plannedSks > 0 ? plannedPoints / plannedSks : 0;
  const projectedTotalSks = currentTotalSks + plannedSks;
  const projectedIpk =
    projectedTotalSks > 0 ? (currentTotalPoints + plannedPoints) / projectedTotalSks : 0;

  return {
    currentTotalSks,
    currentTotalPoints,
    currentIpk,
    plannedSks,
    plannedIps,
    projectedTotalSks,
    projectedIpk,
  };
}

/**
 * Menghitung IPS minimal yang dibutuhkan pada semester mendatang untuk mencapai target IPK.
 */
export function calculateRequiredIpsForTarget(
  currentTotalSks: number,
  currentTotalPoints: number,
  plannedSks: number,
  targetIpk: number,
): { requiredIps: number; achievable: boolean } {
  if (plannedSks <= 0) {
    return { requiredIps: 0, achievable: false };
  }
  const neededTotalPoints = targetIpk * (currentTotalSks + plannedSks);
  const requiredPoints = neededTotalPoints - currentTotalPoints;
  const requiredIps = Math.max(0, requiredPoints / plannedSks);
  return {
    requiredIps,
    achievable: requiredIps <= 4.0,
  };
}

/**
 * Mengelompokkan sesi Focus Mode pada minggu berjalan (Senin – Minggu).
 */
export function calculateWeeklyFocusBreakdown(
  sessions: FocusSessionRecord[] = [],
  referenceDate: Date = new Date(),
): {
  totalWeekMinutes: number;
  totalWeekSessions: number;
  days: Array<{ label: string; iso: string; minutes: number; sessions: number }>;
} {
  const dayLabels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const base = new Date(referenceDate);
  base.setHours(0, 0, 0, 0);
  const mondayOffset = (base.getDay() + 6) % 7;
  const monday = new Date(base);
  monday.setDate(base.getDate() - mondayOffset);

  const days = dayLabels.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return {
      label,
      iso: formatLocalDateISO(d),
      minutes: 0,
      sessions: 0,
    };
  });

  const dayMap = new Map(days.map((d) => [d.iso, d]));
  let totalWeekMinutes = 0;
  let totalWeekSessions = 0;

  for (const s of sessions) {
    const target = dayMap.get(s.date);
    if (target) {
      const mins = Math.max(0, Number(s.minutes) || 0);
      target.minutes += mins;
      target.sessions += 1;
      totalWeekMinutes += mins;
      totalWeekSessions += 1;
    }
  }

  return { totalWeekMinutes, totalWeekSessions, days };
}

export function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseDate: Date, offsetDays: number): string {
  const next = new Date(baseDate);
  next.setDate(next.getDate() + offsetDays);
  return formatLocalDateISO(next);
}

export function formatDateIndo(isoString: string, includeTime = false): string {
  if (!isoString) return '-';
  const trimmed = isoString.trim();
  const hasTime = trimmed.includes('T') || /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed);
  const normalized = hasTime ? trimmed.replace(/\s+/, 'T') : `${trimmed}T00:00:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return isoString;

  const datePart = parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  if (!includeTime || !hasTime) return datePart;
  const timePart = parsed.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart}, ${timePart}`;
}
