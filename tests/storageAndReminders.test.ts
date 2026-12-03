import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import {
  buildServiceWorkerSyncPayload,
  classifySmartReminderTier,
  classifyTaskDeadline,
  clearUserReminderState,
  evaluateTaskReminders,
  getNotifiedReminderMap,
  markRemindersNotified,
} from '../src/services/reminders';
import {
  KeyValueStorage,
  getSentRemindersStorageKey,
  readCollection,
  writeCollection,
} from '../src/services/storage';
import { TaskItem } from '../src/types/academic';

function makeMemoryStorage(throwOnSet = false): KeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      if (throwOnSet) {
        throw new Error('QuotaExceededError: Storage limit reached');
      }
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

function createFakeServiceWorkerEnv() {
  const idbStores = new Map<string, Map<string, unknown>>();
  const listeners = new Map<string, Array<(event: any) => void>>();
  const shownNotifications: Array<{ title: string; options: any; close: () => void }> = [];

  const makeReq = (executor: () => unknown) => {
    const req: any = { result: undefined, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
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
          closed: false,
          close: () => {
            entry.closed = true;
          },
        };
        shownNotifications.push(entry);
      }),
      getNotifications: vi.fn(async () => shownNotifications.filter((n: any) => !n.closed)),
    },
    addEventListener: (type: string, cb: (event: any) => void) => {
      const arr = listeners.get(type) ?? [];
      arr.push(cb);
      listeners.set(type, arr);
    },
  };

  const indexedDBMock = {
    open: () => makeReq(() => fakeDb),
  };

  const swCode = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  vm.runInNewContext(swCode, {
    self: selfObj,
    indexedDB: indexedDBMock,
    Date,
    Math,
    Number,
    Array,
    Promise,
  });

  const dispatchMessage = async (data: unknown) => {
    const handlers = listeners.get('message') ?? [];
    const promises: Promise<unknown>[] = [];
    for (const h of handlers) {
      h({
        data,
        waitUntil: (p: Promise<unknown>) => promises.push(p),
      });
    }
    await Promise.all(promises);
  };

  return {
    idbStores,
    selfObj,
    shownNotifications,
    dispatchMessage,
  };
}

describe('Storage Failure Handling, Deadline Reminders & SW Privacy', () => {
  it('writeCollection returns explicit error instead of swallowing failure silently', () => {
    const failingStorage = makeMemoryStorage(true);
    const failRes = writeCollection('test_key', { hello: 'world' }, failingStorage);

    expect(failRes.ok).toBe(false);
    expect(failRes.error).toContain('QuotaExceededError');

    const okStorage = makeMemoryStorage(false);
    const okRes = writeCollection('test_key', [{ id: '1' }], okStorage);
    expect(okRes).toEqual({ ok: true });
    expect(readCollection('test_key', [], okStorage)).toEqual([{ id: '1' }]);
  });

  it('writeCollection reports failure when storage is unavailable', () => {
    const res = writeCollection('test_key', { a: 1 }, null);
    expect(res.ok).toBe(false);
    expect(res.error).toContain('tidak tersedia');
  });

  it('classifies overdue, due-soon, upcoming, and completed deadlines properly', () => {
    const now = new Date('2026-11-12T12:00:00').getTime();

    const baseTask: Omit<TaskItem, 'id' | 'deadline' | 'status'> = {
      userId: 'u1',
      title: 'Tugas',
      description: '',
      course: 'Basis Data',
      priority: 'High',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    };

    expect(
      classifyTaskDeadline({ ...baseTask, id: 't1', deadline: '2026-11-12T10:00', status: 'To Do' }, now, 60),
    ).toBe('overdue');
    expect(
      classifyTaskDeadline(
        { ...baseTask, id: 't2', deadline: '2026-11-12T12:45', status: 'In Progress' },
        now,
        60,
      ),
    ).toBe('due-soon');
    expect(
      classifyTaskDeadline({ ...baseTask, id: 't3', deadline: '2026-11-13T18:00', status: 'To Do' }, now, 60),
    ).toBe('upcoming');
    expect(
      classifyTaskDeadline(
        { ...baseTask, id: 't4', deadline: '2026-11-10T10:00', status: 'Completed' },
        now,
        60,
      ),
    ).toBe('completed');
  });

  it('scopes reminder evaluation, deduplication, and SW sync payloads strictly by activeUserId', async () => {
    const now = new Date('2026-11-12T12:00:00').getTime();
    const storage = makeMemoryStorage();

    const tasks: TaskItem[] = [
      {
        id: 't-over',
        userId: 'user-A',
        title: 'Makalah RPL',
        description: '',
        course: 'RPL',
        deadline: '2026-11-12T09:00',
        priority: 'High',
        status: 'To Do',
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 't-other-user',
        userId: 'user-B',
        title: 'Tugas Akun Lain',
        description: '',
        course: 'AI',
        deadline: '2026-11-12T08:00',
        priority: 'High',
        status: 'To Do',
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
    ];

    const evalA = evaluateTaskReminders(tasks, now, 60, getNotifiedReminderMap('user-A', storage), 'user-A');
    expect(evalA.overdueTasks).toHaveLength(1);
    expect(evalA.alertsToFire).toHaveLength(1);
    expect(evalA.alertsToFire[0].taskId).toBe('t-over');

    markRemindersNotified('user-A', [evalA.alertsToFire[0].key], storage);
    expect(storage.getItem(getSentRemindersStorageKey('user-A'))).not.toBeNull();

    const swPayload = buildServiceWorkerSyncPayload('user-A', tasks, { enabled: true, leadMinutes: 60 });
    expect(swPayload.activeUserId).toBe('user-A');
    expect(swPayload.tasks).toHaveLength(1);
    expect(swPayload.tasks[0].userId).toBe('user-A');

    await clearUserReminderState('user-A', storage);
    expect(storage.getItem(getSentRemindersStorageKey('user-A'))).toBeNull();
  });

  it('Service Worker isolates notifications to activeUserId and wipes IndexedDB + notifications on CLEAR_USER_DATA', async () => {
    const sw = createFakeServiceWorkerEnv();

    await sw.dispatchMessage({
      type: 'SYNC_TASKS',
      payload: {
        activeUserId: 'uid-alpha',
        enabled: true,
        leadMinutes: 60,
        tasks: [
          {
            id: 'task-alpha',
            userId: 'uid-alpha',
            title: 'Tugas Alpha Terlewat',
            course: 'Basis Data',
            deadline: '2020-01-01T10:00',
            priority: 'High',
            status: 'To Do',
          },
          {
            id: 'task-beta-leaked',
            userId: 'uid-beta',
            title: 'Tugas Beta Jangan Bocor',
            course: 'Jarkom',
            deadline: '2020-01-01T10:00',
            priority: 'High',
            status: 'To Do',
          },
        ],
      },
    });

    const stateStore = sw.idbStores.get('state')!;
    const savedConfig = stateStore.get('reminder_config') as any;
    expect(savedConfig.activeUserId).toBe('uid-alpha');
    expect(savedConfig.tasks).toHaveLength(1);
    expect(savedConfig.tasks[0].id).toBe('task-alpha');

    // Only uid-alpha notification should fire
    expect(sw.selfObj.registration.showNotification).toHaveBeenCalledTimes(1);
    expect(sw.shownNotifications[0].title).toContain('Tugas Alpha Terlewat');
    expect(sw.shownNotifications[0].options.data.userId).toBe('uid-alpha');

    // Logout clears IndexedDB config & notified_map and closes notifications
    await sw.dispatchMessage({ type: 'CLEAR_USER_DATA' });
    expect(stateStore.has('reminder_config')).toBe(false);
    expect(stateStore.has('notified_map')).toBe(false);
    expect((sw.shownNotifications[0] as any).closed).toBe(true);
  });

  it('classifies Smart Reminder tiers (H-3, H-1, due-now, overdue) and fires tier-respecting alerts', () => {
    const now = new Date('2026-11-12T12:00:00').getTime();
    const mkTask = (id: string, deadline: string): TaskItem => ({
      id,
      userId: 'u1',
      title: `Task ${id}`,
      description: '',
      course: 'AI',
      deadline,
      priority: 'High',
      status: 'To Do',
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    });

    const tDueNow = mkTask('due', '2026-11-12T12:30'); // 30m
    const tH1 = mkTask('h1', '2026-11-13T08:00'); // 20h
    const tH3 = mkTask('h3', '2026-11-14T18:00'); // 54h
    const tLater = mkTask('later', '2026-11-20T12:00'); // 8d

    expect(classifySmartReminderTier(tDueNow, now, 60)).toBe('due-now');
    expect(classifySmartReminderTier(tH1, now, 60)).toBe('h1');
    expect(classifySmartReminderTier(tH3, now, 60)).toBe('h3');
    expect(classifySmartReminderTier(tLater, now, 60)).toBe('upcoming');

    const evalAll = evaluateTaskReminders([tDueNow, tH1, tH3, tLater], now, 60, {}, 'u1', {
      h3: true,
      h1: true,
      due: true,
    });
    expect(evalAll.dueSoonTasks).toHaveLength(1);
    expect(evalAll.h1Tasks).toHaveLength(1);
    expect(evalAll.h3Tasks).toHaveLength(1);
    expect(evalAll.alertsToFire.map((a) => a.tier)).toEqual(['due-now', 'h1', 'h3']);

    // Respect disabled H-3 toggle
    const evalNoH3 = evaluateTaskReminders([tH1, tH3], now, 60, {}, 'u1', {
      h3: false,
      h1: true,
      due: true,
    });
    expect(evalNoH3.alertsToFire.map((a) => a.tier)).toEqual(['h1']);
  });
});
