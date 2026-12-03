import {
  Timestamp,
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import {
  CalendarEvent,
  CourseGrade,
  FocusSessionRecord,
  FocusStats,
  GRADE_LETTERS,
  GradeLetter,
  NoteItem,
  Semester,
  TaskAttachment,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserProfile,
} from '../types/academic';
import { getSafeExternalHref, validateSafeAttachmentUrl } from '../utils/urlValidation';
import { createInitialSeedForUser } from './seed';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  code: string;
  error: string;
  operationType: OperationType;
  path: string | null;
  authenticated: boolean;
  emailVerified?: boolean | null;
}

function extractFirestoreErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCode = String((error as { code?: unknown }).code ?? '').trim();
    if (rawCode) return rawCode;
  }
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
    return 'permission-denied';
  }
  if (msg.includes('offline') || msg.includes('unavailable')) {
    return 'unavailable';
  }
  if (msg.includes('quota') || msg.includes('resource-exhausted')) {
    return 'resource-exhausted';
  }
  return 'unknown';
}

function redactFirestorePath(path: string | null): string | null {
  if (!path) return null;
  return path.replace(/^users\/[^/]+/, 'users/[redacted]');
}

function sanitizeErrorMessage(raw: string): string {
  return raw
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .slice(0, 240);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = auth.currentUser;
  const code = extractFirestoreErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error);
  const safePath = redactFirestorePath(path);
  const safeMessage = sanitizeErrorMessage(rawMessage);
  const authenticated = Boolean(currentUser);
  const emailVerified = currentUser ? Boolean(currentUser.emailVerified) : null;

  console.error(
    'Firestore Error:',
    JSON.stringify({
      code,
      operationType,
      path: safePath,
      authenticated,
      emailVerified,
    }),
  );

  const errInfo: FirestoreErrorInfo = {
    code,
    error: safeMessage,
    operationType,
    path: safePath,
    authenticated,
    emailVerified,
  };
  throw new Error(JSON.stringify(errInfo));
}

export function toFriendlyPersistenceError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error) extracted = parsed.error;
  } catch {
    // Gunakan pesan asli jika bukan JSON
  }

  const lower = extracted.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      return 'Email akun Anda belum terverifikasi. Verifikasi email terlebih dahulu untuk menyimpan data ke cloud.';
    }
    return 'Akses penyimpanan ditolak oleh aturan keamanan server. Pastikan Anda sudah masuk dengan akun yang valid.';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return 'Koneksi ke server database gagal atau sedang offline. Perubahan belum tersimpan.';
  }
  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    return 'Kuota harian database tercapai. Silakan coba lagi nanti.';
  }
  return 'Gagal menyimpan perubahan ke database cloud. Silakan coba kembali.';
}

function toIsoString(value: unknown, fallback = new Date().toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallback;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function sanitizeAttachments(
  items?: TaskAttachment[],
  options: { strict?: boolean } = {},
): TaskAttachment[] {
  if (!Array.isArray(items)) return [];
  const bounded = items.slice(0, 10);
  const result: TaskAttachment[] = [];

  for (let idx = 0; idx < bounded.length; idx += 1) {
    const item = bounded[idx];
    if (!item || typeof item.url !== 'string' || !item.url.trim()) {
      if (options.strict) {
        throw new Error('Lampiran tugas memiliki URL kosong atau tidak valid.');
      }
      continue;
    }

    const urlCheck = validateSafeAttachmentUrl(item.url, { allowImplicitHttps: false });
    if (!urlCheck.ok) {
      if (options.strict) {
        throw new Error(`Tautan lampiran ditolak: ${urlCheck.error}`);
      }
      continue;
    }

    const safeName = clampString(item.name || urlCheck.url.replace(/^https?:\/\//, ''), 120);
    result.push({
      id: sanitizeId(item.id || `att-${idx + 1}`).slice(0, 64) || `att-${idx + 1}`,
      name: safeName.length >= 1 ? safeName : 'Lampiran',
      url: urlCheck.url,
    });
  }

  return result;
}

const VALID_GRADE_SET = new Set<string>(GRADE_LETTERS);

function sanitizeCourses(
  items?: CourseGrade[],
  options: { strict?: boolean } = {},
): CourseGrade[] {
  if (!Array.isArray(items)) return [];
  const bounded = items.slice(0, 40);
  const result: CourseGrade[] = [];

  for (let idx = 0; idx < bounded.length; idx += 1) {
    const item = bounded[idx];
    if (!item || typeof item.name !== 'string') {
      if (options.strict) throw new Error('Data mata kuliah tidak valid.');
      continue;
    }
    const cleanName = clampString(item.name, 120);
    const parsedSks = Math.round(Number(item.sks));
    const grade = String(item.gradeLetter) as GradeLetter;

    if (!cleanName || !Number.isFinite(parsedSks) || parsedSks < 1 || parsedSks > 12 || !VALID_GRADE_SET.has(grade)) {
      if (options.strict) {
        throw new Error('Detail mata kuliah (nama, SKS 1–12, atau nilai huruf) tidak valid.');
      }
      continue;
    }

    result.push({
      id: sanitizeId(item.id || `crs-${idx + 1}`).slice(0, 64) || `crs-${idx + 1}`,
      name: cleanName,
      sks: parsedSks,
      gradeLetter: grade,
    });
  }

  return result;
}

function sanitizeFocusSessions(items?: FocusSessionRecord[]): FocusSessionRecord[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (item) =>
        item &&
        typeof item.date === 'string' &&
        item.date.trim().length >= 8 &&
        Number.isFinite(Number(item.minutes)) &&
        Number(item.minutes) > 0,
    )
    .slice(0, 200)
    .map((item, idx) => ({
      id: sanitizeId(item.id || `fs-${idx + 1}`).slice(0, 64) || `fs-${idx + 1}`,
      date: clampString(item.date, 20),
      startedAt: clampString(item.startedAt || new Date().toISOString(), 64),
      minutes: Math.min(240, Math.max(1, Math.round(Number(item.minutes)))),
      ...(item.taskTitle ? { taskTitle: clampString(item.taskTitle, 200) } : {}),
    }));
}

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export const FirestoreRepository = {
  // === USER PROFILE ===
  async getOrCreateUserProfile(firebaseUser: FirebaseUser): Promise<UserProfile> {
    const uid = firebaseUser.uid;
    const path = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        return {
          id: uid,
          fullName: String(data.fullName ?? firebaseUser.displayName ?? 'Mahasiswa TASKU'),
          email: String(data.email ?? firebaseUser.email ?? ''),
          major: String(data.major ?? 'Mahasiswa Aktif'),
          university: String(data.university ?? 'Universitas Indonesia'),
          currentSemester: Number(data.currentSemester ?? 1),
          targetGpa: Number(data.targetGpa ?? 3.75),
          avatarUrl: getSafeExternalHref(data.avatarUrl) ?? undefined,
          reminderEnabled: data.reminderEnabled !== false,
          reminderLeadMinutes: Number(data.reminderLeadMinutes ?? 60),
          reminderH3: data.reminderH3 !== false,
          reminderH1: data.reminderH1 !== false,
          reminderDue: data.reminderDue !== false,
          emailVerified: firebaseUser.emailVerified,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      }

      const fullName = clampString(
        firebaseUser.displayName ||
          (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Mahasiswa TASKU'),
        120,
      );
      const safeFullName = fullName.length >= 2 ? fullName : 'Mahasiswa TASKU';
      const email = clampString(firebaseUser.email || `${uid}@tasku.local`, 200);
      const safeAvatarUrl = getSafeExternalHref(firebaseUser.photoURL);

      const payload: Record<string, unknown> = {
        uid,
        fullName: safeFullName,
        email,
        major: 'Mahasiswa Aktif',
        university: 'Universitas Indonesia',
        currentSemester: 1,
        targetGpa: 3.75,
        reminderEnabled: true,
        reminderLeadMinutes: 60,
        reminderH3: true,
        reminderH1: true,
        reminderDue: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (safeAvatarUrl) {
        payload.avatarUrl = safeAvatarUrl;
      }

      if (firebaseUser.emailVerified) {
        await setDoc(userRef, payload);
      }

      const nowIso = new Date().toISOString();
      return {
        id: uid,
        fullName: safeFullName,
        email,
        major: 'Mahasiswa Aktif',
        university: 'Universitas Indonesia',
        currentSemester: 1,
        targetGpa: 3.75,
        avatarUrl: safeAvatarUrl ?? undefined,
        reminderEnabled: true,
        reminderLeadMinutes: 60,
        reminderH3: true,
        reminderH1: true,
        reminderDue: true,
        emailVerified: firebaseUser.emailVerified,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateUserProfile(
    uid: string,
    patch: Partial<
      Pick<
        UserProfile,
        | 'fullName'
        | 'major'
        | 'university'
        | 'currentSemester'
        | 'targetGpa'
        | 'avatarUrl'
        | 'reminderEnabled'
        | 'reminderLeadMinutes'
        | 'reminderH3'
        | 'reminderH1'
        | 'reminderDue'
      >
    >,
  ): Promise<void> {
    const path = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    const cleanPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.fullName !== undefined) {
      const name = clampString(patch.fullName, 120);
      cleanPatch.fullName = name.length >= 2 ? name : 'Mahasiswa TASKU';
    }
    if (patch.major !== undefined) {
      cleanPatch.major = clampString(patch.major || 'Mahasiswa Aktif', 120);
    }
    if (patch.university !== undefined) {
      cleanPatch.university = clampString(patch.university || 'Universitas', 150);
    }
    if (patch.currentSemester !== undefined) {
      if (!Number.isFinite(patch.currentSemester)) {
        throw new Error('Semester aktif harus berupa angka yang valid.');
      }
      cleanPatch.currentSemester = Math.min(14, Math.max(1, Math.round(patch.currentSemester)));
    }
    if (patch.targetGpa !== undefined) {
      const parsedGpa = Number(patch.targetGpa);
      if (!Number.isFinite(parsedGpa)) {
        throw new Error('Target IPK harus berupa angka yang valid.');
      }
      cleanPatch.targetGpa = Math.min(4, Math.max(0, Number(parsedGpa.toFixed(2))));
    }
    if (patch.avatarUrl !== undefined) {
      if (!patch.avatarUrl) {
        cleanPatch.avatarUrl = null;
      } else {
        const avatarCheck = validateSafeAttachmentUrl(patch.avatarUrl, {
          allowImplicitHttps: false,
        });
        if (!avatarCheck.ok) {
          throw new Error(`URL foto profil tidak valid: ${avatarCheck.error}`);
        }
        cleanPatch.avatarUrl = avatarCheck.url;
      }
    }
    if (patch.reminderEnabled !== undefined) {
      cleanPatch.reminderEnabled = Boolean(patch.reminderEnabled);
    }
    if (patch.reminderLeadMinutes !== undefined) {
      cleanPatch.reminderLeadMinutes = Math.min(
        10080,
        Math.max(5, Math.round(patch.reminderLeadMinutes)),
      );
    }
    if (patch.reminderH3 !== undefined) {
      cleanPatch.reminderH3 = Boolean(patch.reminderH3);
    }
    if (patch.reminderH1 !== undefined) {
      cleanPatch.reminderH1 = Boolean(patch.reminderH1);
    }
    if (patch.reminderDue !== undefined) {
      cleanPatch.reminderDue = Boolean(patch.reminderDue);
    }

    try {
      await updateDoc(userRef, cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // === TASKS ===
  subscribeTasks(
    uid: string,
    onData: (items: TaskItem[]) => void,
    onError: (err: unknown) => void,
    onSyncMeta?: (meta: SnapshotSyncMeta) => void,
  ): Unsubscribe {
    const path = `users/${uid}/tasks`;
    const q = query(collection(db, 'users', uid, 'tasks'), where('userId', '==', uid));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        onSyncMeta?.({
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        });
        const items: TaskItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId),
            title: String(data.title ?? ''),
            description: String(data.description ?? ''),
            course: String(data.course ?? ''),
            deadline: String(data.deadline ?? ''),
            priority: (data.priority as TaskPriority) ?? 'Medium',
            status: (data.status as TaskStatus) ?? 'To Do',
            attachments: sanitizeAttachments(data.attachments as TaskAttachment[] | undefined),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onData(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },

  async createTask(
    uid: string,
    taskId: string,
    input: {
      title: string;
      description: string;
      course: string;
      deadline: string;
      priority: TaskPriority;
      status: TaskStatus;
      attachments?: TaskAttachment[];
    },
  ): Promise<void> {
    const safeId = sanitizeId(taskId);
    const path = `users/${uid}/tasks/${safeId}`;
    const attachments = sanitizeAttachments(input.attachments, { strict: true });
    const payload: Record<string, unknown> = {
      id: safeId,
      userId: uid,
      title: clampString(input.title, 200),
      description: clampString(input.description, 2000),
      course: clampString(input.course, 120),
      deadline: clampString(input.deadline, 64),
      priority: input.priority,
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (attachments.length > 0) {
      payload.attachments = attachments;
    }
    try {
      await setDoc(doc(db, 'users', uid, 'tasks', safeId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateTask(uid: string, taskId: string, patch: Partial<TaskItem>): Promise<void> {
    const safeId = sanitizeId(taskId);
    const path = `users/${uid}/tasks/${safeId}`;
    const cleanPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.title !== undefined) cleanPatch.title = clampString(patch.title, 200);
    if (patch.description !== undefined) cleanPatch.description = clampString(patch.description, 2000);
    if (patch.course !== undefined) cleanPatch.course = clampString(patch.course, 120);
    if (patch.deadline !== undefined) cleanPatch.deadline = clampString(patch.deadline, 64);
    if (patch.priority !== undefined) cleanPatch.priority = patch.priority;
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.attachments !== undefined) {
      cleanPatch.attachments = sanitizeAttachments(patch.attachments, { strict: true });
    }

    try {
      await updateDoc(doc(db, 'users', uid, 'tasks', safeId), cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteTask(uid: string, taskId: string): Promise<void> {
    const safeId = sanitizeId(taskId);
    const path = `users/${uid}/tasks/${safeId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'tasks', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // === CALENDAR EVENTS ===
  subscribeEvents(
    uid: string,
    onData: (items: CalendarEvent[]) => void,
    onError: (err: unknown) => void,
    onSyncMeta?: (meta: SnapshotSyncMeta) => void,
  ): Unsubscribe {
    const path = `users/${uid}/events`;
    const q = query(collection(db, 'users', uid, 'events'), where('userId', '==', uid));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        onSyncMeta?.({
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        });
        const items: CalendarEvent[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId),
            title: String(data.title ?? ''),
            category: data.category ?? 'class',
            date: String(data.date ?? ''),
            startTime: String(data.startTime ?? '08:00'),
            endTime: String(data.endTime ?? '09:00'),
            location: String(data.location ?? ''),
            notes: String(data.notes ?? ''),
            createdAt: toIsoString(data.createdAt),
          };
        });
        onData(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },

  async createEvent(
    uid: string,
    eventId: string,
    input: Omit<CalendarEvent, 'id' | 'userId' | 'createdAt'>,
  ): Promise<void> {
    const safeId = sanitizeId(eventId);
    const path = `users/${uid}/events/${safeId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'events', safeId), {
        id: safeId,
        userId: uid,
        title: clampString(input.title, 200),
        category: input.category,
        date: clampString(input.date, 20),
        startTime: clampString(input.startTime || '08:00', 10),
        endTime: clampString(input.endTime || '09:00', 10),
        location: clampString(input.location ?? '', 200),
        notes: clampString(input.notes ?? '', 1000),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateEvent(uid: string, eventId: string, patch: Partial<CalendarEvent>): Promise<void> {
    const safeId = sanitizeId(eventId);
    const path = `users/${uid}/events/${safeId}`;
    const cleanPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) cleanPatch.title = clampString(patch.title, 200);
    if (patch.category !== undefined) cleanPatch.category = patch.category;
    if (patch.date !== undefined) cleanPatch.date = clampString(patch.date, 20);
    if (patch.startTime !== undefined) cleanPatch.startTime = clampString(patch.startTime, 10);
    if (patch.endTime !== undefined) cleanPatch.endTime = clampString(patch.endTime, 10);
    if (patch.location !== undefined) cleanPatch.location = clampString(patch.location, 200);
    if (patch.notes !== undefined) cleanPatch.notes = clampString(patch.notes, 1000);

    try {
      await updateDoc(doc(db, 'users', uid, 'events', safeId), cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteEvent(uid: string, eventId: string): Promise<void> {
    const safeId = sanitizeId(eventId);
    const path = `users/${uid}/events/${safeId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'events', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // === SEMESTERS / GPA ===
  subscribeSemesters(
    uid: string,
    onData: (items: Semester[]) => void,
    onError: (err: unknown) => void,
    onSyncMeta?: (meta: SnapshotSyncMeta) => void,
  ): Unsubscribe {
    const path = `users/${uid}/semesters`;
    const q = query(collection(db, 'users', uid, 'semesters'), where('userId', '==', uid));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        onSyncMeta?.({
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        });
        const items: Semester[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId),
            name: String(data.name ?? ''),
            order: Number(data.order ?? 1),
            courses: sanitizeCourses(data.courses as CourseGrade[] | undefined),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        items.sort((a, b) => a.order - b.order);
        onData(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },

  async createSemester(uid: string, semester: Semester): Promise<void> {
    const safeId = sanitizeId(semester.id);
    const path = `users/${uid}/semesters/${safeId}`;
    const courses = sanitizeCourses(semester.courses, { strict: true });
    try {
      await setDoc(doc(db, 'users', uid, 'semesters', safeId), {
        id: safeId,
        userId: uid,
        name: clampString(semester.name, 80),
        order: Math.min(30, Math.max(1, Math.round(semester.order))),
        courses,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateSemesterCourses(
    uid: string,
    semesterId: string,
    courses: CourseGrade[],
  ): Promise<void> {
    const safeId = sanitizeId(semesterId);
    const path = `users/${uid}/semesters/${safeId}`;
    const cleanCourses = sanitizeCourses(courses, { strict: true });
    try {
      await updateDoc(doc(db, 'users', uid, 'semesters', safeId), {
        courses: cleanCourses,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteSemester(uid: string, semesterId: string): Promise<void> {
    const safeId = sanitizeId(semesterId);
    const path = `users/${uid}/semesters/${safeId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'semesters', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // === NOTES ===
  subscribeNotes(
    uid: string,
    onData: (items: NoteItem[]) => void,
    onError: (err: unknown) => void,
    onSyncMeta?: (meta: SnapshotSyncMeta) => void,
  ): Unsubscribe {
    const path = `users/${uid}/notes`;
    const q = query(collection(db, 'users', uid, 'notes'), where('userId', '==', uid));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        onSyncMeta?.({
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        });
        const items: NoteItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId),
            title: String(data.title ?? ''),
            content: String(data.content ?? ''),
            category: String(data.category ?? 'Umum'),
            isPinned: Boolean(data.isPinned),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        items.sort((a, b) => {
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
            return a.isPinned ? -1 : 1;
          }
          return b.updatedAt.localeCompare(a.updatedAt);
        });
        onData(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },

  async createNote(
    uid: string,
    noteId: string,
    input: { title: string; content: string; category: string; isPinned?: boolean },
  ): Promise<void> {
    const safeId = sanitizeId(noteId);
    const path = `users/${uid}/notes/${safeId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'notes', safeId), {
        id: safeId,
        userId: uid,
        title: clampString(input.title, 200),
        content: clampString(input.content, 20000),
        category: clampString(input.category || 'Umum', 80),
        isPinned: Boolean(input.isPinned),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateNote(
    uid: string,
    noteId: string,
    patch: Partial<{ title: string; content: string; category: string; isPinned: boolean }>,
  ): Promise<void> {
    const safeId = sanitizeId(noteId);
    const path = `users/${uid}/notes/${safeId}`;
    const cleanPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.title !== undefined) cleanPatch.title = clampString(patch.title, 200);
    if (patch.content !== undefined) cleanPatch.content = clampString(patch.content, 20000);
    if (patch.category !== undefined) {
      cleanPatch.category = clampString(patch.category || 'Umum', 80);
    }
    if (patch.isPinned !== undefined) cleanPatch.isPinned = Boolean(patch.isPinned);

    try {
      await updateDoc(doc(db, 'users', uid, 'notes', safeId), cleanPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteNote(uid: string, noteId: string): Promise<void> {
    const safeId = sanitizeId(noteId);
    const path = `users/${uid}/notes/${safeId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // === FOCUS STATS ===
  subscribeFocusStats(
    uid: string,
    onData: (stats: FocusStats) => void,
    onError: (err: unknown) => void,
    onSyncMeta?: (meta: SnapshotSyncMeta) => void,
  ): Unsubscribe {
    const path = `users/${uid}/focusStats`;
    const q = query(collection(db, 'users', uid, 'focusStats'), where('userId', '==', uid));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        onSyncMeta?.({
          fromCache: snapshot.metadata.fromCache,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
        });
        const docSnap = snapshot.docs.find((d) => d.id === 'summary');
        if (!docSnap) {
          onData({
            userId: uid,
            completedSessions: 0,
            totalFocusMinutes: 0,
            lastSessionDate: null,
            sessions: [],
          });
          return;
        }
        const data = docSnap.data();
        onData({
          userId: uid,
          completedSessions: Number(data.completedSessions ?? 0),
          totalFocusMinutes: Number(data.totalFocusMinutes ?? 0),
          lastSessionDate:
            typeof data.lastSessionDate === 'string' ? data.lastSessionDate : null,
          sessions: sanitizeFocusSessions(data.sessions as FocusSessionRecord[] | undefined),
          updatedAt: toIsoString(data.updatedAt),
        });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },

  async saveFocusStats(stats: FocusStats): Promise<void> {
    const uid = stats.userId;
    const path = `users/${uid}/focusStats/summary`;
    const payload: Record<string, unknown> = {
      userId: uid,
      completedSessions: Math.max(0, Math.round(stats.completedSessions)),
      totalFocusMinutes: Math.max(0, Math.round(stats.totalFocusMinutes)),
      lastSessionDate: stats.lastSessionDate,
      updatedAt: serverTimestamp(),
    };
    if (stats.sessions !== undefined) {
      payload.sessions = sanitizeFocusSessions(stats.sessions);
    }
    try {
      await setDoc(doc(db, 'users', uid, 'focusStats', 'summary'), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // === WORKSPACE BULK OPERATIONS (OPTIONAL DEMO SEED / CLEAR) ===
  async clearUserWorkspace(uid: string): Promise<void> {
    const subcollections = ['tasks', 'events', 'semesters', 'notes', 'focusStats'] as const;
    try {
      const batch = writeBatch(db);
      for (const sub of subcollections) {
        const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
        const snap = await getDocs(q);
        for (const d of snap.docs) {
          batch.delete(d.ref);
        }
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/*`);
    }
  },

  async seedSampleWorkspace(uid: string): Promise<void> {
    const seed = createInitialSeedForUser(uid);
    try {
      await this.clearUserWorkspace(uid);
      const batch = writeBatch(db);

      for (const t of seed.tasks) {
        const ref = doc(db, 'users', uid, 'tasks', sanitizeId(t.id));
        const taskDoc: Record<string, unknown> = {
          id: sanitizeId(t.id),
          userId: uid,
          title: clampString(t.title, 200),
          description: clampString(t.description, 2000),
          course: clampString(t.course, 120),
          deadline: clampString(t.deadline, 64),
          priority: t.priority,
          status: t.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (t.attachments && t.attachments.length > 0) {
          taskDoc.attachments = sanitizeAttachments(t.attachments, { strict: true });
        }
        batch.set(ref, taskDoc);
      }

      for (const e of seed.events) {
        const ref = doc(db, 'users', uid, 'events', sanitizeId(e.id));
        batch.set(ref, {
          ...e,
          id: sanitizeId(e.id),
          userId: uid,
          createdAt: serverTimestamp(),
        });
      }

      for (const s of seed.semesters) {
        const ref = doc(db, 'users', uid, 'semesters', sanitizeId(s.id));
        batch.set(ref, {
          id: sanitizeId(s.id),
          userId: uid,
          name: clampString(s.name, 80),
          order: s.order,
          courses: sanitizeCourses(s.courses, { strict: true }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const n of seed.notes) {
        const ref = doc(db, 'users', uid, 'notes', sanitizeId(n.id));
        batch.set(ref, {
          ...n,
          id: sanitizeId(n.id),
          userId: uid,
          isPinned: Boolean(n.isPinned),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'users', uid, 'focusStats', 'summary'), {
        userId: uid,
        completedSessions: seed.focusStats.completedSessions,
        totalFocusMinutes: seed.focusStats.totalFocusMinutes,
        lastSessionDate: seed.focusStats.lastSessionDate,
        sessions: sanitizeFocusSessions(seed.focusStats.sessions),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/seed`);
    }
  },
};
