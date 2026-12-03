import { PersistResult, TaskItem, formatLocalDateISO } from '../types/academic';
import {
  KeyValueStorage,
  clearUserSentRemindersStorage,
  getSentRemindersStorageKey,
  readCollection,
  writeCollection,
} from './storage';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type DeadlineClassification = 'completed' | 'overdue' | 'due-soon' | 'upcoming';
export type SmartReminderTier = 'completed' | 'overdue' | 'due-now' | 'h1' | 'h3' | 'upcoming';

export interface SmartReminderOptions {
  enabled?: boolean;
  h3?: boolean;
  h1?: boolean;
  due?: boolean;
}

export interface ReminderAlert {
  key: string; // `${userId}:${taskId}:${tier}...`
  taskId: string;
  tier: 'overdue' | 'due-soon' | 'due-now' | 'h1' | 'h3';
  title: string;
  body: string;
  deadlineMs: number;
}

export interface ReminderEvaluationResult {
  overdueTasks: TaskItem[];
  dueSoonTasks: TaskItem[];
  h1Tasks: TaskItem[];
  h3Tasks: TaskItem[];
  upcomingTasks: TaskItem[];
  dueTodayTasks: TaskItem[];
  alertsToFire: ReminderAlert[];
}

export interface DeadlineDisplayMeta {
  tier: SmartReminderTier;
  badgeLabel: string;
  relativeText: string;
  textColorClass: string;
  badgeClass: string;
  dotClass: string;
  surfaceClass: string;
  isOverdue: boolean;
  isCompleted: boolean;
  isDueToday: boolean;
}

export interface ServiceWorkerReminderStatus {
  supported: boolean;
  registered: boolean;
  periodicSyncSupported: boolean;
  periodicSyncRegistered: boolean;
}

export interface ServiceWorkerSyncPayload {
  activeUserId: string;
  tasks: Array<{
    id: string;
    userId: string;
    title: string;
    course: string;
    deadline: string;
    priority: TaskItem['priority'];
    status: TaskItem['status'];
  }>;
  enabled: boolean;
  leadMinutes: number;
  h3?: boolean;
  h1?: boolean;
  due?: boolean;
}

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;
const HAS_TIMEZONE_REGEX = /(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))$/i;

/**
 * Mengurai string deadline menjadi timestamp milidetik secara deterministik:
 * - `YYYY-MM-DD` -> akhir hari waktu lokal (23:59:59.999)
 * - `YYYY-MM-DDTHH:mm(:ss)` atau `YYYY-MM-DD HH:mm(:ss)` -> waktu lokal
 * - ISO dengan zona waktu eksplisit (`Z` atau `+HH:MM` / `-HH:MM`) -> UTC/offset standar
 */
export function parseDeadlineTimestamp(deadline: string): number {
  if (!deadline || typeof deadline !== 'string') return Number.NaN;
  const trimmed = deadline.trim();
  if (!trimmed) return Number.NaN;

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const dt = new Date(year, month - 1, day, 23, 59, 59, 999);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
      return Number.NaN;
    }
    return dt.getTime();
  }

  if (HAS_TIMEZONE_REGEX.test(trimmed)) {
    const isoWithT = trimmed.replace(/\s+/, 'T');
    return Date.parse(isoWithT);
  }

  const localDtMatch = LOCAL_DATETIME_REGEX.exec(trimmed);
  if (localDtMatch) {
    const year = Number(localDtMatch[1]);
    const month = Number(localDtMatch[2]);
    const day = Number(localDtMatch[3]);
    const hour = Number(localDtMatch[4]);
    const minute = Number(localDtMatch[5]);
    const second = localDtMatch[6] ? Number(localDtMatch[6]) : 0;
    const ms = localDtMatch[7] ? Number(localDtMatch[7].padEnd(3, '0')) : 0;

    if (hour > 23 || minute > 59 || second > 59) {
      return Number.NaN;
    }

    const dt = new Date(year, month - 1, day, hour, minute, second, ms);
    if (
      dt.getFullYear() !== year ||
      dt.getMonth() !== month - 1 ||
      dt.getDate() !== day ||
      dt.getHours() !== hour ||
      dt.getMinutes() !== minute
    ) {
      return Number.NaN;
    }
    return dt.getTime();
  }

  return Date.parse(trimmed);
}

/**
 * Mengonversi string deadline apa pun (date-only, space, ISO UTC) ke format
 * input `<input type="datetime-local">` (`YYYY-MM-DDTHH:mm`) dalam waktu lokal.
 */
export function toDateTimeLocalInputValue(deadline: string): string {
  const ts = parseDeadlineTimestamp(deadline);
  if (Number.isNaN(ts)) return '';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatLocalDateISO(d)}T${hh}:${mm}`;
}

/**
 * Mengambil tanggal kalender lokal (`YYYY-MM-DD`) dari deadline tugas.
 */
export function getDeadlineLocalDateISO(deadline: string): string {
  const ts = parseDeadlineTimestamp(deadline);
  if (Number.isNaN(ts)) return deadline.slice(0, 10);
  return formatLocalDateISO(new Date(ts));
}

/**
 * Mengambil jam lokal (`HH:mm`) dari deadline tugas untuk tampilan ringkas.
 */
export function formatDeadlineShortTime(deadline: string): string {
  const ts = parseDeadlineTimestamp(deadline);
  if (Number.isNaN(ts)) {
    return deadline.includes('T') ? deadline.slice(11, 16) : '23:59';
  }
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Mengklasifikasikan status tenggat tugas terhadap waktu sekarang & ambang pengingat dasar.
 */
export function classifyTaskDeadline(
  task: TaskItem,
  nowMs: number,
  leadMinutes = 60,
): DeadlineClassification {
  if (task.status === 'Completed') return 'completed';
  const deadlineMs = parseDeadlineTimestamp(task.deadline);
  if (Number.isNaN(deadlineMs)) return 'upcoming';

  if (deadlineMs < nowMs) {
    return 'overdue';
  }
  const leadMs = Math.max(5, leadMinutes) * 60 * 1000;
  if (deadlineMs - nowMs <= leadMs) {
    return 'due-soon';
  }
  return 'upcoming';
}

/**
 * Mengklasifikasikan tingkat pengingat Smart Deadline (Completed, Terlambat, Saat Tiba, H-1, H-3, Upcoming).
 */
export function classifySmartReminderTier(
  task: TaskItem,
  nowMs: number,
  leadMinutes = 60,
): SmartReminderTier {
  if (task.status === 'Completed') return 'completed';
  const deadlineMs = parseDeadlineTimestamp(task.deadline);
  if (Number.isNaN(deadlineMs)) return 'upcoming';

  const diffMs = deadlineMs - nowMs;
  if (diffMs < 0) return 'overdue';

  const leadMs = Math.max(5, leadMinutes) * 60 * 1000;
  if (diffMs <= leadMs) return 'due-now';
  if (diffMs <= 24 * 60 * 60 * 1000) return 'h1';
  if (diffMs <= 72 * 60 * 60 * 1000) return 'h3';
  return 'upcoming';
}

/**
 * Menghasilkan metadata tampilan tenggat yang konsisten untuk Dashboard, My Tasks, dan Kalender.
 */
export function getDeadlineDisplayMeta(
  task: TaskItem,
  nowMs: number,
  leadMinutes = 60,
): DeadlineDisplayMeta {
  const tier = classifySmartReminderTier(task, nowMs, leadMinutes);
  const deadlineMs = parseDeadlineTimestamp(task.deadline);
  const todayIso = formatLocalDateISO(new Date(nowMs));
  const deadlineDateIso = getDeadlineLocalDateISO(task.deadline);
  const isDueToday = tier !== 'completed' && tier !== 'overdue' && deadlineDateIso === todayIso;

  if (tier === 'completed') {
    return {
      tier,
      badgeLabel: 'Selesai',
      relativeText: 'Sudah selesai',
      textColorClass: 'text-teal-fg',
      badgeClass: 'bg-teal-tint text-teal-fg border-teal-border',
      dotClass: 'bg-teal-dot',
      surfaceClass: 'bg-teal-tint text-teal-fg',
      isOverdue: false,
      isCompleted: true,
      isDueToday: false,
    };
  }

  if (tier === 'overdue') {
    const overdueMs = Math.max(0, nowMs - deadlineMs);
    const overdueMins = Math.round(overdueMs / 60_000);
    const overdueHours = Math.round(overdueMs / 3_600_000);
    const overdueDays = Math.floor(overdueMs / 86_400_000);
    const relativeText =
      overdueMins < 1
        ? 'Baru saja lewat'
        : overdueMins < 60
          ? `Terlambat ${overdueMins} menit`
          : overdueHours < 24
            ? `Terlambat ${overdueHours} jam`
            : `Terlambat ${overdueDays} hari`;

    return {
      tier,
      badgeLabel: 'Terlambat',
      relativeText,
      textColorClass: 'text-danger-fg',
      badgeClass: 'bg-danger-tint text-danger-fg border-danger-border',
      dotClass: 'bg-danger-dot',
      surfaceClass: 'bg-danger-tint text-danger-fg',
      isOverdue: true,
      isCompleted: false,
      isDueToday: false,
    };
  }

  if (tier === 'due-now') {
    const diffMs = Math.max(0, deadlineMs - nowMs);
    const minsLeft = Math.round(diffMs / 60_000);
    const relativeText =
      minsLeft < 1
        ? 'Jatuh tempo sekarang'
        : minsLeft < 60
          ? `${minsLeft} menit lagi`
          : `${Math.round(minsLeft / 60)} jam lagi`;

    return {
      tier,
      badgeLabel: 'Segera Tiba',
      relativeText: isDueToday ? `Hari ini · ${relativeText}` : relativeText,
      textColorClass: 'text-coral-fg',
      badgeClass: 'bg-coral-tint text-coral-fg border-coral-border',
      dotClass: 'bg-coral-dot',
      surfaceClass: 'bg-coral-tint text-coral-fg',
      isOverdue: false,
      isCompleted: false,
      isDueToday,
    };
  }

  if (tier === 'h1') {
    const hoursLeft = Math.max(1, Math.round((deadlineMs - nowMs) / 3_600_000));
    const relativeText = isDueToday ? `Hari ini · ${hoursLeft} jam lagi` : `${hoursLeft} jam lagi`;

    return {
      tier,
      badgeLabel: 'H-1',
      relativeText,
      textColorClass: 'text-amber-fg',
      badgeClass: 'bg-amber-tint text-amber-fg border-amber-border',
      dotClass: 'bg-amber-dot',
      surfaceClass: 'bg-amber-tint text-amber-fg',
      isOverdue: false,
      isCompleted: false,
      isDueToday,
    };
  }

  if (tier === 'h3') {
    const daysLeft = Math.max(2, Math.ceil((deadlineMs - nowMs) / 86_400_000));
    return {
      tier,
      badgeLabel: `H-${daysLeft}`,
      relativeText: `${daysLeft} hari lagi`,
      textColorClass: 'text-sky-fg',
      badgeClass: 'bg-sky-tint text-sky-fg border-sky-border',
      dotClass: 'bg-sky-dot',
      surfaceClass: 'bg-sky-tint text-sky-fg',
      isOverdue: false,
      isCompleted: false,
      isDueToday,
    };
  }

  const diffDays = Number.isNaN(deadlineMs)
    ? 0
    : Math.max(1, Math.ceil((deadlineMs - nowMs) / 86_400_000));
  return {
    tier,
    badgeLabel: 'Terjadwal',
    relativeText: Number.isNaN(deadlineMs) ? 'Terjadwal' : `${diffDays} hari lagi`,
    textColorClass: 'text-muted',
    badgeClass: 'bg-surface-subtle text-ink border-line',
    dotClass: 'bg-muted',
    surfaceClass: 'bg-surface-subtle text-ink',
    isOverdue: false,
    isCompleted: false,
    isDueToday,
  };
}

/**
 * Membuat kunci deduplikasi unik untuk kombinasi akun, tugas, tingkat pengingat, dan deadline.
 */
export function buildReminderAlertKey(
  scopePrefix: string,
  taskId: string,
  tier: 'overdue' | 'due-soon' | 'h1' | 'h3',
  deadline: string,
  leadMinutes?: number,
): string {
  if (tier === 'due-soon') {
    return `${scopePrefix}:${taskId}:due-soon:${deadline}:${leadMinutes ?? 60}`;
  }
  return `${scopePrefix}:${taskId}:${tier}:${deadline}`;
}

/**
 * Mengevaluasi seluruh tugas milik akun aktif untuk menentukan tugas terlambat,
 * jatuh tempo hari ini, pengingat H-3, H-1, saat deadline tiba, serta daftar notifikasi.
 */
export function evaluateTaskReminders(
  tasks: TaskItem[],
  nowMs: number,
  leadMinutes: number,
  alreadyNotifiedKeys: Record<string, string>,
  activeUserId?: string,
  smartOptions: SmartReminderOptions = { enabled: true, h3: true, h1: true, due: true },
): ReminderEvaluationResult {
  const overdueTasks: TaskItem[] = [];
  const dueSoonTasks: TaskItem[] = [];
  const h1Tasks: TaskItem[] = [];
  const h3Tasks: TaskItem[] = [];
  const upcomingTasks: TaskItem[] = [];
  const dueTodayTasks: TaskItem[] = [];
  const alertsToFire: ReminderAlert[] = [];

  const notificationsEnabled = smartOptions.enabled !== false;
  const allowH3 = smartOptions.h3 !== false;
  const allowH1 = smartOptions.h1 !== false;
  const allowDue = smartOptions.due !== false;
  const todayIso = formatLocalDateISO(new Date(nowMs));

  for (const task of tasks) {
    if (activeUserId && task.userId !== activeUserId) continue;

    const smartTier = classifySmartReminderTier(task, nowMs, leadMinutes);
    if (smartTier === 'completed') continue;

    const deadlineMs = parseDeadlineTimestamp(task.deadline);
    if (smartTier !== 'overdue' && getDeadlineLocalDateISO(task.deadline) === todayIso) {
      dueTodayTasks.push(task);
    }

    const scopePrefix = activeUserId || task.userId || 'anon';

    if (smartTier === 'overdue') {
      overdueTasks.push(task);
      if (notificationsEnabled && allowDue) {
        const key = buildReminderAlertKey(scopePrefix, task.id, 'overdue', task.deadline);
        if (!alreadyNotifiedKeys[key]) {
          const overdueHours = Math.max(1, Math.round((nowMs - deadlineMs) / (1000 * 60 * 60)));
          alertsToFire.push({
            key,
            taskId: task.id,
            tier: 'overdue',
            title: `Terlambat Melewati Deadline: ${task.title}`,
            body: `${task.course} · Sudah melewati batas waktu sekitar ${overdueHours} jam. Segera selesaikan atau jadwalkan ulang.`,
            deadlineMs,
          });
        }
      }
    } else if (smartTier === 'due-now') {
      dueSoonTasks.push(task);
      if (notificationsEnabled && allowDue) {
        const key = buildReminderAlertKey(
          scopePrefix,
          task.id,
          'due-soon',
          task.deadline,
          leadMinutes,
        );
        if (!alreadyNotifiedKeys[key]) {
          const diffMs = Math.max(0, deadlineMs - nowMs);
          const minsLeft = Math.round(diffMs / 60_000);
          const timeLabel =
            minsLeft < 1
              ? 'sekarang (< 1 menit)'
              : minsLeft >= 60
                ? `${Math.round(minsLeft / 60)} jam lagi`
                : `${minsLeft} menit lagi`;
          alertsToFire.push({
            key,
            taskId: task.id,
            tier: 'due-now',
            title: `Deadline Segera Tiba (${timeLabel}): ${task.title}`,
            body: `${task.course} · Prioritas ${task.priority}. Pastikan tugas sudah siap dikumpulkan.`,
            deadlineMs,
          });
        }
      }
    } else if (smartTier === 'h1') {
      h1Tasks.push(task);
      if (notificationsEnabled && allowH1) {
        const key = buildReminderAlertKey(scopePrefix, task.id, 'h1', task.deadline);
        if (!alreadyNotifiedKeys[key]) {
          const hoursLeft = Math.max(1, Math.round((deadlineMs - nowMs) / (1000 * 60 * 60)));
          alertsToFire.push({
            key,
            taskId: task.id,
            tier: 'h1',
            title: `Pengingat H-1 (${hoursLeft} jam lagi): ${task.title}`,
            body: `${task.course} · Tugas masih berstatus ${task.status}. Selesaikan sebelum jatuh tempo.`,
            deadlineMs,
          });
        }
      }
    } else if (smartTier === 'h3') {
      h3Tasks.push(task);
      if (notificationsEnabled && allowH3) {
        const key = buildReminderAlertKey(scopePrefix, task.id, 'h3', task.deadline);
        if (!alreadyNotifiedKeys[key]) {
          const daysLeft = Math.max(2, Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24)));
          alertsToFire.push({
            key,
            taskId: task.id,
            tier: 'h3',
            title: `Pengingat H-${daysLeft}: ${task.title}`,
            body: `${task.course} · Deadline tinggal ${daysLeft} hari lagi. Mulai cicil pengerjaan sekarang.`,
            deadlineMs,
          });
        }
      }
    } else {
      upcomingTasks.push(task);
    }
  }

  const sortByDeadline = (a: TaskItem, b: TaskItem) =>
    parseDeadlineTimestamp(a.deadline) - parseDeadlineTimestamp(b.deadline);

  overdueTasks.sort(sortByDeadline);
  dueSoonTasks.sort(sortByDeadline);
  h1Tasks.sort(sortByDeadline);
  h3Tasks.sort(sortByDeadline);
  upcomingTasks.sort(sortByDeadline);
  dueTodayTasks.sort(sortByDeadline);

  return {
    overdueTasks,
    dueSoonTasks,
    h1Tasks,
    h3Tasks,
    upcomingTasks,
    dueTodayTasks,
    alertsToFire,
  };
}

export function buildServiceWorkerSyncPayload(
  activeUserId: string,
  tasks: TaskItem[],
  options: { enabled: boolean; leadMinutes: number; h3?: boolean; h1?: boolean; due?: boolean },
): ServiceWorkerSyncPayload {
  return {
    activeUserId,
    tasks: tasks
      .filter((t) => t.userId === activeUserId)
      .map((t) => ({
        id: t.id,
        userId: t.userId,
        title: t.title,
        course: t.course,
        deadline: t.deadline,
        priority: t.priority,
        status: t.status,
      })),
    enabled: options.enabled,
    leadMinutes: options.leadMinutes,
    h3: options.h3 !== false,
    h1: options.h1 !== false,
    due: options.due !== false,
  };
}

export function getNotificationPermissionStatus(): NotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  const perm = await Notification.requestPermission();
  return perm;
}

export function getNotifiedReminderMap(
  userId?: string,
  storage?: KeyValueStorage | null,
): Record<string, string> {
  if (!userId) return {};
  return readCollection<Record<string, string>>(getSentRemindersStorageKey(userId), {}, storage);
}

export function markRemindersNotified(
  userId: string,
  keys: string[],
  storage?: KeyValueStorage | null,
): PersistResult {
  if (!userId) {
    return { ok: false, error: 'ID pengguna aktif tidak ditemukan.' };
  }
  if (keys.length === 0) return { ok: true };
  const current = getNotifiedReminderMap(userId, storage);
  const next = { ...current };
  const nowIso = new Date().toISOString();
  for (const key of keys) {
    next[key] = nowIso;
  }
  return writeCollection(getSentRemindersStorageKey(userId), next, storage);
}

/**
 * Menghapus riwayat pengingat yang sudah usang (tugas dihapus, ditandai Completed,
 * atau deadline-nya diubah) sehingga tidak menumpuk dan perubahan deadline kembali aktif.
 */
export function pruneObsoleteSentReminders(
  userId: string,
  tasks: TaskItem[],
  storage?: KeyValueStorage | null,
): { prunedCount: number; ok: boolean; error?: string } {
  if (!userId) return { prunedCount: 0, ok: true };
  const current = getNotifiedReminderMap(userId, storage);
  const entries = Object.entries(current);
  if (entries.length === 0) return { prunedCount: 0, ok: true };

  const activeDeadlinesByTaskId = new Map<string, string>();
  for (const task of tasks) {
    if (task.userId === userId && task.status !== 'Completed') {
      activeDeadlinesByTaskId.set(task.id, task.deadline);
    }
  }

  const next: Record<string, string> = {};
  let prunedCount = 0;

  for (const [key, timestamp] of entries) {
    const prefix = `${userId}:`;
    if (!key.startsWith(prefix)) {
      prunedCount += 1;
      continue;
    }
    const rest = key.slice(prefix.length);
    const firstColon = rest.indexOf(':');
    if (firstColon === -1) {
      prunedCount += 1;
      continue;
    }
    const taskId = rest.slice(0, firstColon);
    const activeDeadline = activeDeadlinesByTaskId.get(taskId);
    if (!activeDeadline) {
      prunedCount += 1;
      continue;
    }
    const tierAndDeadline = rest.slice(firstColon + 1);
    const secondColon = tierAndDeadline.indexOf(':');
    if (secondColon === -1) {
      prunedCount += 1;
      continue;
    }
    const tier = tierAndDeadline.slice(0, secondColon);
    const tail = tierAndDeadline.slice(secondColon + 1);
    const matchesCurrentDeadline =
      tier === 'due-soon'
        ? tail.startsWith(`${activeDeadline}:`)
        : tail === activeDeadline;

    if (matchesCurrentDeadline) {
      next[key] = timestamp;
    } else {
      prunedCount += 1;
    }
  }

  if (prunedCount === 0) return { prunedCount: 0, ok: true };
  const writeRes = writeCollection(getSentRemindersStorageKey(userId), next, storage);
  return { prunedCount, ok: writeRes.ok, error: writeRes.error };
}

export async function registerReminderServiceWorker(): Promise<ServiceWorkerReminderStatus> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return {
      supported: false,
      registered: false,
      periodicSyncSupported: false,
      periodicSyncRegistered: false,
    };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    const regWithPeriodic = registration as ServiceWorkerRegistration & {
      periodicSync?: {
        register: (tag: string, options: { minInterval: number }) => Promise<void>;
      };
    };

    const periodicSyncSupported = Boolean(regWithPeriodic.periodicSync);
    let periodicSyncRegistered = false;

    if (regWithPeriodic.periodicSync) {
      try {
        await regWithPeriodic.periodicSync.register('tasku-deadline-check', {
          minInterval: 15 * 60 * 1000,
        });
        periodicSyncRegistered = true;
      } catch {
        periodicSyncRegistered = false;
      }
    }

    return {
      supported: true,
      registered: true,
      periodicSyncSupported,
      periodicSyncRegistered,
    };
  } catch {
    return {
      supported: true,
      registered: false,
      periodicSyncSupported: false,
      periodicSyncRegistered: false,
    };
  }
}

export async function clearServiceWorkerReminderData(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registration =
      (await navigator.serviceWorker.getRegistration('/')) ??
      (await navigator.serviceWorker.ready.catch(() => undefined));
    const worker = registration?.active ?? navigator.serviceWorker.controller;
    if (worker) {
      worker.postMessage({ type: 'CLEAR_USER_DATA' });
    }
    if (registration && typeof registration.getNotifications === 'function') {
      const activeNotifs = await registration.getNotifications();
      for (const notif of activeNotifs) {
        notif.close();
      }
    }
  } catch {
    // Abaikan jika SW belum terpasang atau tidak tersedia
  }
}

export async function clearUserReminderState(
  userId?: string,
  storage?: KeyValueStorage | null,
): Promise<void> {
  clearUserSentRemindersStorage(userId, storage);
  await clearServiceWorkerReminderData();
}

export async function syncTasksToServiceWorker(
  userId: string,
  tasks: TaskItem[],
  options: { enabled: boolean; leadMinutes: number; h3?: boolean; h1?: boolean; due?: boolean },
): Promise<void> {
  if (!userId) {
    await clearServiceWorkerReminderData();
    return;
  }
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const worker = registration.active ?? navigator.serviceWorker.controller;
    if (!worker) return;
    worker.postMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload(userId, tasks, options),
    });
  } catch {
    // Abaikan jika SW belum siap
  }
}

export async function triggerBrowserNotification(
  title: string,
  body: string,
  tag: string,
): Promise<{ delivered: boolean; error?: string }> {
  const perm = getNotificationPermissionStatus();
  if (perm !== 'granted') {
    return {
      delivered: false,
      error:
        perm === 'denied'
          ? 'Izin notifikasi diblokir oleh browser. Aktifkan melalui pengaturan situs browser.'
          : 'Izin notifikasi belum diberikan.',
    };
  }

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration('/');
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          tag,
          renotify: false,
          icon: '/favicon.svg',
        } as NotificationOptions);
        return { delivered: true };
      }
    }

    new Notification(title, { body, tag });
    return { delivered: true };
  } catch (error) {
    return {
      delivered: false,
      error: error instanceof Error ? error.message : 'Gagal menampilkan notifikasi browser.',
    };
  }
}
