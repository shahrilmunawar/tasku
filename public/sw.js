/* eslint-disable no-restricted-globals */
const DB_NAME = 'tasku-reminders-db';
const DB_VERSION = 1;
const STORE_STATE = 'state';
const CONFIG_KEY = 'reminder_config';
const NOTIFIED_KEY = 'notified_map';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;
const HAS_TIMEZONE_REGEX = /(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))$/i;

function openReminderDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readState(key, fallback) {
  try {
    const db = await openReminderDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const store = tx.objectStore(STORE_STATE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback);
      req.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

async function writeState(key, value) {
  const db = await openReminderDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STATE, 'readwrite');
    const store = tx.objectStore(STORE_STATE);
    store.put(value, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteState(key) {
  try {
    const db = await openReminderDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      const store = tx.objectStore(STORE_STATE);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

async function closeActiveTaskuNotifications() {
  try {
    if (self.registration && typeof self.registration.getNotifications === 'function') {
      const notifications = await self.registration.getNotifications();
      for (const n of notifications) {
        n.close();
      }
    }
  } catch {
    // Abaikan jika browser tidak mendukung enumerasi notifikasi
  }
}

async function closeObsoleteNotifications(activeUserId, activeTasks) {
  try {
    if (!self.registration || typeof self.registration.getNotifications !== 'function') {
      return;
    }
    const activeByTaskId = new Map();
    for (const task of activeTasks) {
      if (task && task.userId === activeUserId && task.status !== 'Completed') {
        activeByTaskId.set(task.id, task.deadline);
      }
    }
    const notifications = await self.registration.getNotifications();
    for (const n of notifications) {
      const data = (n && (n.data || (n.options && n.options.data))) || null;
      if (!data || !data.taskId) continue;
      if (data.userId !== activeUserId) {
        n.close();
        continue;
      }
      const currentDeadline = activeByTaskId.get(data.taskId);
      if (!currentDeadline || (data.deadline && data.deadline !== currentDeadline)) {
        n.close();
      }
    }
  } catch {
    // Abaikan jika browser membatasi enumerasi notifikasi
  }
}

async function clearAllReminderData() {
  await deleteState(CONFIG_KEY);
  await deleteState(NOTIFIED_KEY);
  await closeActiveTaskuNotifications();
}

function parseDeadline(deadline) {
  if (!deadline || typeof deadline !== 'string') return NaN;
  const trimmed = deadline.trim();
  if (!trimmed) return NaN;

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const dt = new Date(year, month - 1, day, 23, 59, 59, 999);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
      return NaN;
    }
    return dt.getTime();
  }

  if (HAS_TIMEZONE_REGEX.test(trimmed)) {
    return Date.parse(trimmed.replace(/\s+/, 'T'));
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
    if (hour > 23 || minute > 59 || second > 59) return NaN;

    const dt = new Date(year, month - 1, day, hour, minute, second, ms);
    if (
      dt.getFullYear() !== year ||
      dt.getMonth() !== month - 1 ||
      dt.getDate() !== day ||
      dt.getHours() !== hour ||
      dt.getMinutes() !== minute
    ) {
      return NaN;
    }
    return dt.getTime();
  }

  return Date.parse(trimmed);
}

function pruneNotifiedMapForActiveTasks(notifiedMap, activeUserId, tasks) {
  if (!notifiedMap || typeof notifiedMap !== 'object') return { next: {}, pruned: false };

  const activeDeadlinesByTaskId = new Map();
  for (const task of tasks) {
    if (task && task.userId === activeUserId && task.status !== 'Completed') {
      activeDeadlinesByTaskId.set(task.id, task.deadline);
    }
  }

  const next = {};
  let pruned = false;
  const prefix = `${activeUserId}:`;

  for (const entry of Object.entries(notifiedMap)) {
    const key = entry[0];
    const timestamp = entry[1];
    if (!key.startsWith(prefix)) {
      pruned = true;
      continue;
    }
    const rest = key.slice(prefix.length);
    const firstColon = rest.indexOf(':');
    if (firstColon === -1) {
      pruned = true;
      continue;
    }
    const taskId = rest.slice(0, firstColon);
    const activeDeadline = activeDeadlinesByTaskId.get(taskId);
    if (!activeDeadline) {
      pruned = true;
      continue;
    }
    const tierAndDeadline = rest.slice(firstColon + 1);
    const secondColon = tierAndDeadline.indexOf(':');
    if (secondColon === -1) {
      pruned = true;
      continue;
    }
    const tier = tierAndDeadline.slice(0, secondColon);
    const tail = tierAndDeadline.slice(secondColon + 1);
    const matchesCurrentDeadline =
      tier === 'due-soon' ? tail.startsWith(`${activeDeadline}:`) : tail === activeDeadline;

    if (matchesCurrentDeadline) {
      next[key] = timestamp;
    } else {
      pruned = true;
    }
  }

  return { next, pruned };
}

async function tryShowNotification(title, options) {
  if (typeof self.Notification !== 'undefined' && self.Notification.permission !== 'granted') {
    return false;
  }
  if (!self.registration || typeof self.registration.showNotification !== 'function') {
    return false;
  }
  try {
    await self.registration.showNotification(title, options);
    return true;
  } catch {
    return false;
  }
}

async function evaluateAndNotifyFromIndexedDb() {
  const config = await readState(CONFIG_KEY, {
    activeUserId: null,
    tasks: [],
    enabled: false,
    leadMinutes: 60,
  });

  if (
    !config ||
    typeof config.activeUserId !== 'string' ||
    !config.activeUserId ||
    !config.enabled ||
    !Array.isArray(config.tasks)
  ) {
    return;
  }

  const activeUserId = config.activeUserId;
  const rawNotifiedMap = await readState(NOTIFIED_KEY, {});
  const { next: notifiedMap, pruned } = pruneNotifiedMapForActiveTasks(
    rawNotifiedMap,
    activeUserId,
    config.tasks,
  );

  const nowMs = Date.now();
  const leadMinutes = Math.max(5, Number(config.leadMinutes || 60));
  const leadMs = leadMinutes * 60 * 1000;
  const allowH3 = config.h3 !== false;
  const allowH1 = config.h1 !== false;
  const allowDue = config.due !== false;
  let changed = pruned;

  for (const task of config.tasks) {
    // Pastikan notifikasi HANYA dipicu untuk tugas milik akun yang sedang aktif dan belum Completed
    if (!task || task.userId !== activeUserId || task.status === 'Completed') continue;

    const deadlineMs = parseDeadline(task.deadline);
    if (Number.isNaN(deadlineMs)) continue;

    const diffMs = deadlineMs - nowMs;

    if (diffMs < 0) {
      if (allowDue) {
        const key = `${activeUserId}:${task.id}:overdue:${task.deadline}`;
        if (!notifiedMap[key]) {
          const delivered = await tryShowNotification(`Deadline Terlewat: ${task.title}`, {
            body: `${task.course} · Tugas sudah melewati batas waktu.`,
            tag: key,
            data: { userId: activeUserId, taskId: task.id, deadline: task.deadline, tier: 'overdue' },
          });
          if (delivered) {
            notifiedMap[key] = new Date(nowMs).toISOString();
            changed = true;
          }
        }
      }
    } else if (diffMs <= leadMs) {
      if (allowDue) {
        const key = `${activeUserId}:${task.id}:due-soon:${task.deadline}:${leadMinutes}`;
        if (!notifiedMap[key]) {
          const mins = Math.round(diffMs / 60000);
          const timeText = mins < 1 ? 'sekarang (< 1 menit)' : `dalam ${mins} menit`;
          const delivered = await tryShowNotification(`Deadline Segera Tiba: ${task.title}`, {
            body: `${task.course} · Jatuh tempo ${timeText}.`,
            tag: key,
            data: { userId: activeUserId, taskId: task.id, deadline: task.deadline, tier: 'due-now' },
          });
          if (delivered) {
            notifiedMap[key] = new Date(nowMs).toISOString();
            changed = true;
          }
        }
      }
    } else if (diffMs <= 24 * 60 * 60 * 1000) {
      if (allowH1) {
        const key = `${activeUserId}:${task.id}:h1:${task.deadline}`;
        if (!notifiedMap[key]) {
          const hours = Math.max(1, Math.round(diffMs / 3600000));
          const delivered = await tryShowNotification(`Pengingat H-1: ${task.title}`, {
            body: `${task.course} · Jatuh tempo dalam ${hours} jam.`,
            tag: key,
            data: { userId: activeUserId, taskId: task.id, deadline: task.deadline, tier: 'h1' },
          });
          if (delivered) {
            notifiedMap[key] = new Date(nowMs).toISOString();
            changed = true;
          }
        }
      }
    } else if (diffMs <= 72 * 60 * 60 * 1000) {
      if (allowH3) {
        const key = `${activeUserId}:${task.id}:h3:${task.deadline}`;
        if (!notifiedMap[key]) {
          const days = Math.max(2, Math.ceil(diffMs / 86400000));
          const delivered = await tryShowNotification(`Pengingat H-${days}: ${task.title}`, {
            body: `${task.course} · Deadline tinggal ${days} hari lagi.`,
            tag: key,
            data: { userId: activeUserId, taskId: task.id, deadline: task.deadline, tier: 'h3' },
          });
          if (delivered) {
            notifiedMap[key] = new Date(nowMs).toISOString();
            changed = true;
          }
        }
      }
    }
  }

  if (changed) {
    await writeState(NOTIFIED_KEY, notifiedMap);
  }
}

async function handleSyncTasks(payload) {
  if (!payload || typeof payload.activeUserId !== 'string' || !payload.activeUserId) {
    await clearAllReminderData();
    return;
  }

  const activeUserId = payload.activeUserId;
  const prevConfig = await readState(CONFIG_KEY, null);
  if (prevConfig && prevConfig.activeUserId && prevConfig.activeUserId !== activeUserId) {
    await deleteState(NOTIFIED_KEY);
    await closeActiveTaskuNotifications();
  }

  const sanitizedTasks = Array.isArray(payload.tasks)
    ? payload.tasks
        .filter((t) => t && t.userId === activeUserId)
        .map((t) => ({
          id: t.id,
          userId: t.userId,
          title: t.title,
          course: t.course,
          deadline: t.deadline,
          priority: t.priority,
          status: t.status,
        }))
    : [];

  await closeObsoleteNotifications(activeUserId, sanitizedTasks);

  const prevNotifiedMap = await readState(NOTIFIED_KEY, {});
  const { next: prunedMap, pruned } = pruneNotifiedMapForActiveTasks(
    prevNotifiedMap,
    activeUserId,
    sanitizedTasks,
  );
  if (pruned) {
    await writeState(NOTIFIED_KEY, prunedMap);
  }

  await writeState(CONFIG_KEY, {
    activeUserId,
    tasks: sanitizedTasks,
    enabled: Boolean(payload.enabled),
    leadMinutes: Math.max(5, Number(payload.leadMinutes || 60)),
    h3: payload.h3 !== false,
    h1: payload.h1 !== false,
    due: payload.due !== false,
    updatedAt: new Date().toISOString(),
  });

  await evaluateAndNotifyFromIndexedDb();
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'CLEAR_USER_DATA') {
    event.waitUntil(clearAllReminderData());
  } else if (data.type === 'SYNC_TASKS') {
    event.waitUntil(handleSyncTasks(data.payload));
  } else if (data.type === 'CHECK_NOW') {
    event.waitUntil(evaluateAndNotifyFromIndexedDb());
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'tasku-deadline-check') {
    event.waitUntil(evaluateAndNotifyFromIndexedDb());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'tasku-deadline-check') {
    event.waitUntil(evaluateAndNotifyFromIndexedDb());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
      return undefined;
    }),
  );
});
