import { PersistResult } from '../types/academic';

/**
 * Helper penyimpanan lokal HANYA untuk preferensi non-sensitif (mis. log notifikasi pengingat
 * yang sudah dikirim per UID pengguna). Kredensial, password, sesi login, dan data akademik
 * utama TIDAK disimpan di LocalStorage.
 *
 * Setiap kegagalan penyimpanan TIDAK ditelan secara diam-diam: writeCollection mengembalikan
 * error eksplisit sehingga pemanggil dapat menampilkan pesan gagal dan mencegah klaim sukses palsu.
 */
export const SENT_REMINDERS_PREFIX = 'tasku_sent_reminders_v1_';

export function getSentRemindersStorageKey(userId: string): string {
  return `${SENT_REMINDERS_PREFIX}${userId}`;
}

export class StorageWriteError extends Error {
  readonly key: string;
  constructor(key: string, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'StorageWriteError';
    this.key = key;
  }
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key?(index: number): string | null;
  readonly length?: number;
}

function getBrowserStorage(): KeyValueStorage | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  return window.localStorage;
}

export function readCollection<T>(
  key: string,
  fallback: T,
  storage: KeyValueStorage | null = getBrowserStorage(),
): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Menulis koleksi secara atomik dan mengembalikan hasil eksplisit `{ ok, error }`.
 * Tidak pernah mengklaim berhasil apabila penyimpanan melempar error (mis. QuotaExceededError).
 */
export function writeCollection<T>(
  key: string,
  data: T,
  storage: KeyValueStorage | null = getBrowserStorage(),
): PersistResult {
  if (!storage) {
    return {
      ok: false,
      error: 'Penyimpanan browser tidak tersedia di lingkungan ini.',
    };
  }
  try {
    const serialized = JSON.stringify(data);
    storage.setItem(key, serialized);
    return { ok: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Kesalahan penyimpanan lokal';
    return {
      ok: false,
      error: `Gagal menyimpan data (${key}): ${detail}`,
    };
  }
}

export function removeCollection(
  key: string,
  storage: KeyValueStorage | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Abaikan jika browser membatasi penghapusan storage
  }
}

export function clearUserSentRemindersStorage(
  userId?: string,
  storage: KeyValueStorage | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    if (userId) {
      storage.removeItem(getSentRemindersStorageKey(userId));
    }
    storage.removeItem('tasku_sent_reminders_v1');

    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      const keysToDelete: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k && k.startsWith(SENT_REMINDERS_PREFIX) && (!userId || k === getSentRemindersStorageKey(userId))) {
          keysToDelete.push(k);
        }
      }
      for (const k of keysToDelete) {
        storage.removeItem(k);
      }
    }
  } catch {
    // Abaikan jika browser membatasi akses storage
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function clearLegacyLocalWorkspaceKeys(): void {
  const storage = getBrowserStorage();
  if (!storage) return;
  const legacyKeys = [
    'tasku_users_v1',
    'tasku_session_user_id_v1',
    'tasku_tasks_v1',
    'tasku_events_v1',
    'tasku_semesters_v1',
    'tasku_notes_v1',
    'tasku_focus_v1',
    'tasku_users_v2',
    'tasku_session_user_id_v2',
    'tasku_tasks_v2',
    'tasku_events_v2',
    'tasku_semesters_v2',
    'tasku_notes_v2',
    'tasku_focus_v2',
    'tasku_session_token',
    'tasku_sent_reminders_v1',
    'tasku_reminder_settings_v1',
  ];
  for (const key of legacyKeys) {
    try {
      storage.removeItem(key);
    } catch {
      // Abaikan jika kunci lama tidak dapat diakses
    }
  }
}
