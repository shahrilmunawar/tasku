import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockDoc,
  mockCollection,
  mockQuery,
  mockWhere,
  mockSetDoc,
  mockUpdateDoc,
  mockDeleteDoc,
  mockOnSnapshot,
} = vi.hoisted(() => ({
  mockDoc: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  mockCollection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  mockQuery: vi.fn((colPath: string, filter: unknown) => ({ colPath, filter })),
  mockWhere: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  mockSetDoc: vi.fn(),
  mockUpdateDoc: vi.fn(),
  mockDeleteDoc: vi.fn(),
  mockOnSnapshot: vi.fn(),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    doc: mockDoc,
    collection: mockCollection,
    query: mockQuery,
    where: mockWhere,
    setDoc: mockSetDoc,
    updateDoc: mockUpdateDoc,
    deleteDoc: mockDeleteDoc,
    onSnapshot: mockOnSnapshot,
    serverTimestamp: () => 'SERVER_TIMESTAMP',
  };
});

vi.mock('../src/lib/firebase', () => ({
  db: {},
  auth: {
    currentUser: {
      uid: 'uid-sync-1',
      email: 'mahasiswa@kampus.ac.id',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [],
    },
  },
}));

import { FirestoreRepository, toFriendlyPersistenceError } from '../src/services/firestoreRepository';
import {
  buildServiceWorkerSyncPayload,
  classifySmartReminderTier,
  clearUserReminderState,
  evaluateTaskReminders,
  formatDeadlineShortTime,
  getDeadlineDisplayMeta,
  getDeadlineLocalDateISO,
  getNotifiedReminderMap,
  markRemindersNotified,
  parseDeadlineTimestamp,
  pruneObsoleteSentReminders,
  toDateTimeLocalInputValue,
  triggerBrowserNotification,
} from '../src/services/reminders';
import { KeyValueStorage, getSentRemindersStorageKey } from '../src/services/storage';
import { TaskItem, formatDateIndo, formatLocalDateISO } from '../src/types/academic';

function makeMemoryStorage(): KeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
    key: (index) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
}

function makeTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: 'task-1',
    userId: 'uid-a',
    title: 'Laporan Praktikum Algoritma',
    description: 'Implementasi graph traversal',
    course: 'Algoritma & Struktur Data',
    deadline: '2026-11-20T23:59',
    priority: 'High',
    status: 'To Do',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

function createFakeServiceWorkerEnv(permission: NotificationPermission = 'granted') {
  const idbStores = new Map<string, Map<string, unknown>>();
  const listeners = new Map<string, Array<(event: any) => void>>();
  const shownNotifications: Array<{ title: string; options: any; data: any; closed: boolean; close: () => void }> = [];

  const makeReq = (executor: () => unknown) => {
    const req: any = {
      result: undefined,
      error: null,
      onsuccess: null,
      onerror: null,
      onupgradeneeded: null,
    };
    queueMicrotask(() => {
      try {
        if (req.onupgradeneeded) {
          req.result = fakeDb;
          req.onupgradeneeded();
        }
        req.result = executor();
        req.onsuccess?.();
      } catch (err) {
        req.error = err;
        req.onerror?.();
      }
    });
    return req;
  };

  const fakeDb: any = {
    objectStoreNames: {
      contains: (name: string) => idbStores.has(name),
    },
    createObjectStore: (name: string) => {
      if (!idbStores.has(name)) idbStores.set(name, new Map());
    },
    transaction: (storeName: string) => {
      if (!idbStores.has(storeName)) idbStores.set(storeName, new Map());
      const map = idbStores.get(storeName)!;
      const tx: any = { oncomplete: null, onerror: null, error: null };
      const completeLater = () => {
        queueMicrotask(() => tx.oncomplete?.());
      };
      tx.objectStore = () => ({
        get: (key: string) => makeReq(() => map.get(key)),
        put: (val: unknown, key: string) => {
          map.set(key, val);
          completeLater();
        },
        delete: (key: string) => {
          map.delete(key);
          completeLater();
        },
      });
      return tx;
    },
  };

  const selfObj: any = {
    Notification: { permission },
    skipWaiting: vi.fn(),
    clients: {
      claim: vi.fn().mockResolvedValue(undefined),
      matchAll: vi.fn().mockResolvedValue([]),
    },
    registration: {
      showNotification: vi.fn(async (title: string, options: any) => {
        const entry: any = {
          title,
          options,
          data: options?.data,
          closed: false,
          close: () => {
            entry.closed = true;
          },
        };
        shownNotifications.push(entry);
      }),
      getNotifications: vi.fn(async () => shownNotifications.filter((n) => !n.closed)),
    },
    addEventListener: (type: string, cb: (event: any) => void) => {
      const arr = listeners.get(type) ?? [];
      arr.push(cb);
      listeners.set(type, arr);
    },
  };

  const swCode = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  vm.runInNewContext(swCode, {
    self: selfObj,
    indexedDB: { open: () => makeReq(() => fakeDb) },
    Date,
    Math,
    Number,
    String,
    Object,
    Array,
    Map,
    Boolean,
    Promise,
  });

  const dispatchMessage = async (data: unknown) => {
    const handlers = listeners.get('message') ?? [];
    const promises: Promise<unknown>[] = [];
    for (const h of handlers) {
      h({ data, waitUntil: (p: Promise<unknown>) => promises.push(p) });
    }
    await Promise.all(promises);
  };

  const dispatchPeriodicSync = async (tag = 'tasku-deadline-check') => {
    const handlers = listeners.get('periodicsync') ?? [];
    const promises: Promise<unknown>[] = [];
    for (const h of handlers) {
      h({ tag, waitUntil: (p: Promise<unknown>) => promises.push(p) });
    }
    await Promise.all(promises);
  };

  return {
    idbStores,
    selfObj,
    shownNotifications,
    dispatchMessage,
    dispatchPeriodicSync,
  };
}

describe('Smart Deadline & Reminder System — 12 Comprehensive Scenarios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // Tetapkan waktu simulasi deterministik: 26 Nov 2026 pukul 10:00 waktu lokal
    vi.setSystemTime(new Date(2026, 10, 26, 10, 0, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('Scenario 1: classifies and alerts H-3 task accurately using simulated timestamp', () => {
    const nowMs = Date.now();
    // 54 jam dari 26 Nov 10:00 -> 28 Nov 16:00
    const h3Task = makeTask({ id: 't-h3', deadline: '2026-11-28T16:00' });

    expect(classifySmartReminderTier(h3Task, nowMs, 60)).toBe('h3');
    const meta = getDeadlineDisplayMeta(h3Task, nowMs, 60);
    expect(meta.badgeLabel).toBe('H-3');
    expect(meta.relativeText).toContain('3 hari lagi');

    const res = evaluateTaskReminders([h3Task], nowMs, 60, {}, 'uid-a');
    expect(res.h3Tasks).toHaveLength(1);
    expect(res.alertsToFire).toHaveLength(1);
    expect(res.alertsToFire[0].tier).toBe('h3');
    expect(res.alertsToFire[0].title).toContain('Pengingat H-3');
  });

  it('Scenario 2: classifies and alerts H-1 task accurately using simulated timestamp', () => {
    const nowMs = Date.now();
    // 18 jam dari 26 Nov 10:00 -> 27 Nov 04:00
    const h1Task = makeTask({ id: 't-h1', deadline: '2026-11-27T04:00' });

    expect(classifySmartReminderTier(h1Task, nowMs, 60)).toBe('h1');
    const meta = getDeadlineDisplayMeta(h1Task, nowMs, 60);
    expect(meta.badgeLabel).toBe('H-1');
    expect(meta.relativeText).toContain('18 jam lagi');

    const res = evaluateTaskReminders([h1Task], nowMs, 60, {}, 'uid-a');
    expect(res.h1Tasks).toHaveLength(1);
    expect(res.alertsToFire).toHaveLength(1);
    expect(res.alertsToFire[0].tier).toBe('h1');
    expect(res.alertsToFire[0].title).toContain('18 jam lagi');
  });

  it('Scenario 3: classifies 30-minute remaining deadline as due-now and due today', () => {
    const nowMs = Date.now();
    // 30 menit dari 26 Nov 10:00 -> 26 Nov 10:30
    const due30m = makeTask({ id: 't-30m', deadline: '2026-11-26T10:30' });

    expect(classifySmartReminderTier(due30m, nowMs, 60)).toBe('due-now');
    const meta = getDeadlineDisplayMeta(due30m, nowMs, 60);
    expect(meta.badgeLabel).toBe('Segera Tiba');
    expect(meta.isDueToday).toBe(true);
    expect(meta.relativeText).toContain('30 menit lagi');

    const res = evaluateTaskReminders([due30m], nowMs, 60, {}, 'uid-a');
    expect(res.dueSoonTasks).toHaveLength(1);
    expect(res.dueTodayTasks).toHaveLength(1);
    expect(res.alertsToFire).toHaveLength(1);
    expect(res.alertsToFire[0].tier).toBe('due-now');
    expect(res.alertsToFire[0].title).toContain('30 menit lagi');
  });

  it('Scenario 4: classifies overdue deadline accurately and emits overdue alert', () => {
    const nowMs = Date.now();
    // 3 jam lewat -> 26 Nov 07:00
    const overdueTask = makeTask({ id: 't-over', deadline: '2026-11-26T07:00' });

    expect(classifySmartReminderTier(overdueTask, nowMs, 60)).toBe('overdue');
    const meta = getDeadlineDisplayMeta(overdueTask, nowMs, 60);
    expect(meta.isOverdue).toBe(true);
    expect(meta.badgeLabel).toBe('Terlambat');
    expect(meta.relativeText).toContain('Terlambat 3 jam');

    const res = evaluateTaskReminders([overdueTask], nowMs, 60, {}, 'uid-a');
    expect(res.overdueTasks).toHaveLength(1);
    expect(res.alertsToFire).toHaveLength(1);
    expect(res.alertsToFire[0].tier).toBe('overdue');
  });

  it('Scenario 5: Completed task receives zero reminders and closes existing SW notification', async () => {
    const nowMs = Date.now();
    const storage = makeMemoryStorage();
    const activeTask = makeTask({
      id: 't-comp',
      deadline: '2026-11-26T10:30',
      status: 'In Progress',
    });

    const sw = createFakeServiceWorkerEnv('granted');
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [activeTask], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications).toHaveLength(1);
    expect(sw.shownNotifications[0].closed).toBe(false);

    // Tandai selesai
    const completedTask: TaskItem = { ...activeTask, status: 'Completed' };
    expect(classifySmartReminderTier(completedTask, nowMs, 60)).toBe('completed');
    const meta = getDeadlineDisplayMeta(completedTask, nowMs, 60);
    expect(meta.isCompleted).toBe(true);
    expect(meta.isOverdue).toBe(false);

    const evalAfter = evaluateTaskReminders([completedTask], nowMs, 60, {}, 'uid-a');
    expect(evalAfter.overdueTasks).toHaveLength(0);
    expect(evalAfter.dueSoonTasks).toHaveLength(0);
    expect(evalAfter.alertsToFire).toHaveLength(0);

    markRemindersNotified('uid-a', ['uid-a:t-comp:due-soon:2026-11-26T10:30:60'], storage);
    const pruned = pruneObsoleteSentReminders('uid-a', [completedTask], storage);
    expect(pruned.prunedCount).toBe(1);
    expect(getNotifiedReminderMap('uid-a', storage)).toEqual({});

    // SW sync setelah Completed harus menutup notifikasi lama & tidak memicu baru
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [completedTask], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications[0].closed).toBe(true);
    expect(sw.shownNotifications).toHaveLength(1);
  });

  it('Scenario 6: editing task deadline clears old schedule block, fires fresh reminder, and closes stale SW notification', async () => {
    const nowMs = Date.now();
    const storage = makeMemoryStorage();

    // Awalnya H-1 (27 Nov 04:00)
    const originalTask = makeTask({ id: 't-edit', deadline: '2026-11-27T04:00' });
    const eval1 = evaluateTaskReminders([originalTask], nowMs, 60, {}, 'uid-a');
    expect(eval1.alertsToFire).toHaveLength(1);
    markRemindersNotified('uid-a', [eval1.alertsToFire[0].key], storage);

    const sw = createFakeServiceWorkerEnv('granted');
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [originalTask], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications).toHaveLength(1);

    // Ubah deadline menjadi 30 menit lagi (26 Nov 10:30)
    const editedTask = makeTask({ id: 't-edit', deadline: '2026-11-26T10:30' });
    const pruneRes = pruneObsoleteSentReminders('uid-a', [editedTask], storage);
    expect(pruneRes.prunedCount).toBe(1);

    const eval2 = evaluateTaskReminders(
      [editedTask],
      nowMs,
      60,
      getNotifiedReminderMap('uid-a', storage),
      'uid-a',
    );
    expect(eval2.alertsToFire).toHaveLength(1);
    expect(eval2.alertsToFire[0].tier).toBe('due-now');
    expect(eval2.alertsToFire[0].key).toContain('2026-11-26T10:30');

    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [editedTask], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications[0].closed).toBe(true);
    expect(sw.shownNotifications).toHaveLength(2);
    expect(sw.shownNotifications[1].title).toContain('Deadline Segera Tiba');
  });

  it('Scenario 7: deleting a task removes its reminder keys and closes active SW notification', async () => {
    const storage = makeMemoryStorage();
    const task = makeTask({ id: 't-del', deadline: '2026-11-26T10:20' });
    markRemindersNotified('uid-a', ['uid-a:t-del:due-soon:2026-11-26T10:20:60'], storage);

    const sw = createFakeServiceWorkerEnv('granted');
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [task], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications).toHaveLength(1);

    // Tugas dihapus -> array tasks kosong
    const pruned = pruneObsoleteSentReminders('uid-a', [], storage);
    expect(pruned.prunedCount).toBe(1);
    expect(getNotifiedReminderMap('uid-a', storage)).toEqual({});

    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications[0].closed).toBe(true);

    // Periodic sync sesudahnya tidak memicu notifikasi apa pun
    await sw.dispatchPeriodicSync();
    expect(sw.shownNotifications).toHaveLength(1);
  });

  it('Scenario 8: strictly deduplicates notifications across repeated foreground and SW evaluations', async () => {
    const nowMs = Date.now();
    const storage = makeMemoryStorage();
    const task = makeTask({ id: 't-dedup', deadline: '2026-11-27T06:00' });

    const firstEval = evaluateTaskReminders(
      [task],
      nowMs,
      60,
      getNotifiedReminderMap('uid-a', storage),
      'uid-a',
    );
    expect(firstEval.alertsToFire).toHaveLength(1);
    markRemindersNotified('uid-a', [firstEval.alertsToFire[0].key], storage);

    // Evaluasi ulang pada tick berikutnya -> tidak boleh ganda
    const secondEval = evaluateTaskReminders(
      [task],
      nowMs + 60_000,
      60,
      getNotifiedReminderMap('uid-a', storage),
      'uid-a',
    );
    expect(secondEval.alertsToFire).toHaveLength(0);

    // SW deduplication across SYNC_TASKS + CHECK_NOW + periodicsync
    const sw = createFakeServiceWorkerEnv('granted');
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [task], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    await sw.dispatchMessage({ type: 'CHECK_NOW' });
    await sw.dispatchPeriodicSync();
    expect(sw.selfObj.registration.showNotification).toHaveBeenCalledTimes(1);
  });

  it('Scenario 9: respects disabled notification settings and denied/failed permission without false success', async () => {
    const nowMs = Date.now();
    const tasks = [
      makeTask({ id: 't-over', deadline: '2026-11-26T08:00' }),
      makeTask({ id: 't-due', deadline: '2026-11-26T10:25' }),
      makeTask({ id: 't-h1', deadline: '2026-11-27T08:00' }),
      makeTask({ id: 't-h3', deadline: '2026-11-28T16:00' }),
    ];

    // Master enabled = false: tetap mengklasifikasikan untuk UI, tapi alertsToFire = []
    const disabledAll = evaluateTaskReminders(tasks, nowMs, 60, {}, 'uid-a', {
      enabled: false,
      h3: true,
      h1: true,
      due: true,
    });
    expect(disabledAll.overdueTasks).toHaveLength(1);
    expect(disabledAll.dueSoonTasks).toHaveLength(1);
    expect(disabledAll.h1Tasks).toHaveLength(1);
    expect(disabledAll.h3Tasks).toHaveLength(1);
    expect(disabledAll.alertsToFire).toHaveLength(0);

    // Toggle spesifik hanya mengizinkan H-1
    const onlyH1 = evaluateTaskReminders(tasks, nowMs, 60, {}, 'uid-a', {
      enabled: true,
      h3: false,
      h1: true,
      due: false,
    });
    expect(onlyH1.alertsToFire.map((a) => a.tier)).toEqual(['h1']);

    // Izin browser ditolak -> triggerBrowserNotification TIDAK pernah melaporkan delivered: true
    vi.stubGlobal('window', {});
    vi.stubGlobal('Notification', { permission: 'denied' });
    const deniedRes = await triggerBrowserNotification('Test', 'Body', 'tag-1');
    expect(deniedRes.delivered).toBe(false);
    expect(deniedRes.error).toContain('diblokir');

    // Izin granted namun Notification/SW melempar error -> delivered: false
    const ThrowingNotification = function () {
      throw new Error('OS notification blocked');
    } as unknown as typeof Notification;
    (ThrowingNotification as any).permission = 'granted';
    vi.stubGlobal('Notification', ThrowingNotification);
    vi.stubGlobal('navigator', {});
    const failRes = await triggerBrowserNotification('Test', 'Body', 'tag-2');
    expect(failRes.delivered).toBe(false);
    expect(failRes.error).toContain('OS notification blocked');
  });

  it('Scenario 10: logout & account switch isolate localStorage, SW IndexedDB, and active notifications', async () => {
    const storage = makeMemoryStorage();
    const taskA = makeTask({ id: 't-a', userId: 'uid-A', deadline: '2026-11-26T09:00' });
    const taskB = makeTask({ id: 't-b', userId: 'uid-B', deadline: '2026-11-26T09:00' });

    markRemindersNotified('uid-A', ['uid-A:t-a:overdue:2026-11-26T09:00'], storage);

    const sw = createFakeServiceWorkerEnv('granted');
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-A', [taskA], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications).toHaveLength(1);
    expect(sw.shownNotifications[0].data.userId).toBe('uid-A');

    // Logout akun A -> bersihkan localStorage A + SW state
    await clearUserReminderState('uid-A', storage);
    expect(storage.getItem(getSentRemindersStorageKey('uid-A'))).toBeNull();

    await sw.dispatchMessage({ type: 'CLEAR_USER_DATA' });
    const store = sw.idbStores.get('state')!;
    expect(store.has('reminder_config')).toBe(false);
    expect(store.has('notified_map')).toBe(false);
    expect(sw.shownNotifications[0].closed).toBe(true);

    // Login akun B -> hanya memproses tugas milik uid-B (termasuk jika ada tugas uid-A nyasar)
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-B', [taskA, taskB], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    const configB = store.get('reminder_config') as any;
    expect(configB.activeUserId).toBe('uid-B');
    expect(configB.tasks).toHaveLength(1);
    expect(configB.tasks[0].id).toBe('t-b');
    expect(sw.shownNotifications).toHaveLength(2);
    expect(sw.shownNotifications[1].data.userId).toBe('uid-B');
  });

  it('Scenario 11: Firestore sync supports create, edit title/deadline/priority/status, complete, delete, listener isolation, and error surfacing', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    mockUpdateDoc.mockResolvedValue(undefined);
    mockDeleteDoc.mockResolvedValue(undefined);

    await FirestoreRepository.createTask('uid-sync-1', 'task-fs-1', {
      title: 'Presentasi Sistem Operasi',
      description: 'Siapkan slide penjadwalan CPU',
      course: 'Sistem Operasi',
      deadline: '2026-11-28T14:00',
      priority: 'Medium',
      status: 'To Do',
    });
    expect(mockSetDoc).toHaveBeenCalledWith(
      'users/uid-sync-1/tasks/task-fs-1',
      expect.objectContaining({
        id: 'task-fs-1',
        userId: 'uid-sync-1',
        title: 'Presentasi Sistem Operasi',
        deadline: '2026-11-28T14:00',
        priority: 'Medium',
        status: 'To Do',
      }),
    );

    await FirestoreRepository.updateTask('uid-sync-1', 'task-fs-1', {
      title: 'Presentasi Final Sistem Operasi',
      deadline: '2026-11-27T09:00',
      priority: 'High',
      status: 'In Progress',
    });
    expect(mockUpdateDoc).toHaveBeenCalledWith('users/uid-sync-1/tasks/task-fs-1', {
      title: 'Presentasi Final Sistem Operasi',
      deadline: '2026-11-27T09:00',
      priority: 'High',
      status: 'In Progress',
      updatedAt: 'SERVER_TIMESTAMP',
    });

    await FirestoreRepository.updateTask('uid-sync-1', 'task-fs-1', { status: 'Completed' });
    expect(mockUpdateDoc).toHaveBeenLastCalledWith('users/uid-sync-1/tasks/task-fs-1', {
      status: 'Completed',
      updatedAt: 'SERVER_TIMESTAMP',
    });

    await FirestoreRepository.deleteTask('uid-sync-1', 'task-fs-1');
    expect(mockDeleteDoc).toHaveBeenCalledWith('users/uid-sync-1/tasks/task-fs-1');

    // Subscribe scoped to uid
    const onData = vi.fn();
    const onError = vi.fn();
    mockOnSnapshot.mockReturnValue(() => {});
    FirestoreRepository.subscribeTasks('uid-sync-1', onData, onError);
    expect(mockWhere).toHaveBeenCalledWith('userId', '==', 'uid-sync-1');

    // Simulasi kegagalan penyimpanan tidak ditelan diam-diam
    mockUpdateDoc.mockRejectedValueOnce(new Error('Failed to get document because the client is offline.'));
    await expect(
      FirestoreRepository.updateTask('uid-sync-1', 'task-fs-1', { title: 'Offline Edit' }),
    ).rejects.toThrow(/offline/);
    expect(
      toFriendlyPersistenceError(new Error('Failed to get document because the client is offline.')),
    ).toContain('sedang offline. Perubahan belum tersimpan.');
  });

  it('Scenario 12: parses local time, space-separated, date-only, and ISO timezone timestamps consistently across JS & SW', async () => {
    // 1. Date-only -> lokal 23:59:59.999
    const dateOnlyMs = parseDeadlineTimestamp('2026-11-26');
    const expectedEndOfDay = new Date(2026, 10, 26, 23, 59, 59, 999).getTime();
    expect(dateOnlyMs).toBe(expectedEndOfDay);

    // 2. Local datetime T-separated & space-separated identik
    const localT = parseDeadlineTimestamp('2026-11-26T14:30');
    const localSpace = parseDeadlineTimestamp('2026-11-26 14:30');
    expect(localT).toBe(localSpace);
    expect(localT).toBe(new Date(2026, 10, 26, 14, 30, 0, 0).getTime());

    // 3. ISO explicit timezone vs local time equivalence
    const utcTimestamp = parseDeadlineTimestamp('2026-11-26T07:30:00.000Z');
    const plus7Timestamp = parseDeadlineTimestamp('2026-11-26T14:30:00+07:00');
    expect(utcTimestamp).toBe(plus7Timestamp);

    // 4. Konversi input datetime-local dan tanggal lokal untuk Calendar
    expect(toDateTimeLocalInputValue('2026-11-26')).toBe('2026-11-26T23:59');
    expect(toDateTimeLocalInputValue('2026-11-26 09:05')).toBe('2026-11-26T09:05');
    const localDateFromUtc = getDeadlineLocalDateISO('2026-11-26T07:30:00.000Z');
    expect(localDateFromUtc).toBe(formatLocalDateISO(new Date(utcTimestamp)));
    expect(formatDeadlineShortTime('2026-11-26')).toBe('23:59');
    expect(formatDateIndo('2026-11-26 14:30', true)).toContain('2026');

    // 5. Invalid date string -> NaN (tidak silent roll-over ke Maret)
    expect(Number.isNaN(parseDeadlineTimestamp('2026-02-30T10:00'))).toBe(true);

    // 6. Parity test: Service Worker menangani format space-separated & date-only dengan benar pada nowMs = 26 Nov 10:00
    const sw = createFakeServiceWorkerEnv('granted');
    const spaceDueSoon = makeTask({
      id: 't-space',
      userId: 'uid-a',
      deadline: '2026-11-26 10:30',
    });
    const dateOnlyH1 = makeTask({
      id: 't-dateonly',
      userId: 'uid-a',
      deadline: '2026-11-26',
    });
    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: buildServiceWorkerSyncPayload('uid-a', [spaceDueSoon, dateOnlyH1], {
        enabled: true,
        leadMinutes: 60,
      }),
    });
    expect(sw.shownNotifications).toHaveLength(2);
    expect(sw.shownNotifications[0].options.data.tier).toBe('due-now');
    expect(sw.shownNotifications[1].options.data.tier).toBe('h1');
  });
});
