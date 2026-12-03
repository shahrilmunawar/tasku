import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, testFirestoreConnection } from '../lib/firebase';
import {
  AuthActionResult,
  registerWithEmail,
  resendVerificationEmail as resendEmailVerificationApi,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
} from '../services/authService';
import {
  FirestoreRepository,
  toFriendlyPersistenceError,
} from '../services/firestoreRepository';
import {
  NotificationPermissionState,
  ReminderEvaluationResult,
  ServiceWorkerReminderStatus,
  clearUserReminderState,
  evaluateTaskReminders,
  getNotificationPermissionStatus,
  getNotifiedReminderMap,
  markRemindersNotified,
  pruneObsoleteSentReminders,
  registerReminderServiceWorker,
  requestNotificationPermission,
  syncTasksToServiceWorker,
  triggerBrowserNotification,
} from '../services/reminders';
import { clearLegacyLocalWorkspaceKeys, generateId } from '../services/storage';
import {
  CalendarEvent,
  CloudSyncStatus,
  ConfirmState,
  CourseGrade,
  FocusSessionRecord,
  FocusStats,
  NavPage,
  NoteItem,
  PersistResult,
  Semester,
  TaskAttachment,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ToastMessage,
  UserProfile,
  formatLocalDateISO,
} from '../types/academic';

interface AppContextValue {
  user: UserProfile | null;
  authReady: boolean;
  workspaceLoading: boolean;
  storageError: string | null;
  clearStorageError: () => void;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;

  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  taskFilterPreset: 'All' | TaskStatus;
  setTaskFilterPreset: (status: 'All' | TaskStatus) => void;
  openTasksWithFilter: (status: 'All' | TaskStatus) => void;
  isQuickTaskOpen: boolean;
  setIsQuickTaskOpen: (open: boolean) => void;

  // Auth
  loginWithGoogle: () => Promise<AuthActionResult>;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  register: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
  ) => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<AuthActionResult>;
  refreshVerificationStatus: () => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<PersistResult>;
  resetDemoData: () => Promise<PersistResult>;
  clearAllData: () => Promise<PersistResult>;

  // Tasks
  tasks: TaskItem[];
  addTask: (input: {
    title: string;
    description: string;
    course: string;
    deadline: string;
    priority: TaskPriority;
    status: TaskStatus;
    attachments?: TaskAttachment[];
  }) => Promise<PersistResult>;
  updateTask: (id: string, patch: Partial<TaskItem>) => Promise<PersistResult>;
  deleteTask: (id: string) => Promise<PersistResult>;

  // Calendar Events
  events: CalendarEvent[];
  addEvent: (input: Omit<CalendarEvent, 'id' | 'userId' | 'createdAt'>) => Promise<PersistResult>;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => Promise<PersistResult>;
  deleteEvent: (id: string) => Promise<PersistResult>;

  // GPA Semesters
  semesters: Semester[];
  addSemester: (name: string) => Promise<{ ok: boolean; error?: string; semester?: Semester }>;
  deleteSemester: (semesterId: string) => Promise<PersistResult>;
  addCourseToSemester: (
    semesterId: string,
    course: Omit<CourseGrade, 'id'>,
  ) => Promise<PersistResult>;
  updateCourseInSemester: (
    semesterId: string,
    courseId: string,
    patch: Partial<Omit<CourseGrade, 'id'>>,
  ) => Promise<PersistResult>;
  deleteCourseFromSemester: (semesterId: string, courseId: string) => Promise<PersistResult>;

  // Notes
  notes: NoteItem[];
  addNote: (input: {
    title: string;
    content: string;
    category: string;
    isPinned?: boolean;
  }) => Promise<PersistResult>;
  updateNote: (
    id: string,
    patch: Partial<{ title: string; content: string; category: string; isPinned: boolean }>,
  ) => Promise<PersistResult>;
  deleteNote: (id: string) => Promise<PersistResult>;

  // Focus Mode
  focusStats: FocusStats;
  recordCompletedFocusSession: (minutes: number, taskTitle?: string) => Promise<PersistResult>;

  // Reminders & Notifications
  nowMs: number;
  notificationPermission: NotificationPermissionState;
  swReminderStatus: ServiceWorkerReminderStatus;
  reminderEvaluation: ReminderEvaluationResult;
  requestRemindersPermission: () => Promise<NotificationPermissionState>;
  sendTestReminderNotification: () => Promise<void>;
  updateReminderPreferences: (
    enabled: boolean,
    leadMinutes: number,
    smartTiers?: { h3: boolean; h1: boolean; due: boolean },
  ) => Promise<PersistResult>;

  // Feedback & Confirmation
  toasts: ToastMessage[];
  showToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  confirmState: ConfirmState;
  requestConfirm: (config: Omit<ConfirmState, 'isOpen'>) => void;
  closeConfirm: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_CONFIRM: ConfirmState = {
  isOpen: false,
  title: '',
  message: '',
  confirmLabel: 'Hapus',
  tone: 'danger',
  onConfirm: () => {},
};

const EMPTY_FOCUS_STATS: FocusStats = {
  userId: '',
  completedSessions: 0,
  totalFocusMinutes: 0,
  lastSessionDate: null,
  sessions: [],
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [activeWrites, setActiveWrites] = useState(0);
  const [snapshotPending, setSnapshotPending] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [taskFilterPreset, setTaskFilterPreset] = useState<'All' | TaskStatus>('All');
  const [isQuickTaskOpen, setIsQuickTaskOpen] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [focusStats, setFocusStats] = useState<FocusStats>(EMPTY_FOCUS_STATS);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState>(EMPTY_CONFIRM);

  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>(() => getNotificationPermissionStatus());
  const [swReminderStatus, setSwReminderStatus] = useState<ServiceWorkerReminderStatus>({
    supported: false,
    registered: false,
    periodicSyncSupported: false,
    periodicSyncRegistered: false,
  });
  const [tickNowMs, setTickNowMs] = useState(() => Date.now());
  const [reminderHistoryVersion, setReminderHistoryVersion] = useState(0);
  const previousUidRef = useRef<string | null>(null);

  const showToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  const openTasksWithFilter = useCallback((status: 'All' | TaskStatus) => {
    setTaskFilterPreset(status);
    setActivePage('tasks');
  }, []);

  const requestConfirm = useCallback((config: Omit<ConfirmState, 'isOpen'>) => {
    setConfirmState({ ...config, isOpen: true });
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(EMPTY_CONFIRM);
  }, []);

  // 1. Network online/offline listeners, legacy purge, Firestore connection probe, & SW setup
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    clearLegacyLocalWorkspaceKeys();

    testFirestoreConnection().then((probe) => {
      if (probe.offline && probe.error) {
        setStorageError(probe.error);
      }
    });

    registerReminderServiceWorker().then((status) => {
      setSwReminderStatus(status);
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 2. Firebase Auth listener + realtime Firestore workspace subscriptions
  useEffect(() => {
    let unsubTasks: (() => void) | null = null;
    let unsubEvents: (() => void) | null = null;
    let unsubSemesters: (() => void) | null = null;
    let unsubNotes: (() => void) | null = null;
    let unsubFocus: (() => void) | null = null;

    const cleanupSubs = () => {
      unsubTasks?.();
      unsubEvents?.();
      unsubSemesters?.();
      unsubNotes?.();
      unsubFocus?.();
      unsubTasks = null;
      unsubEvents = null;
      unsubSemesters = null;
      unsubNotes = null;
      unsubFocus = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      cleanupSubs();
      const prevUid = previousUidRef.current;

      if (!firebaseUser) {
        previousUidRef.current = null;
        await clearUserReminderState(prevUid ?? undefined);
        setUser(null);
        setTasks([]);
        setEvents([]);
        setSemesters([]);
        setNotes([]);
        setFocusStats(EMPTY_FOCUS_STATS);
        setWorkspaceLoading(false);
        setAuthReady(true);
        return;
      }

      if (prevUid && prevUid !== firebaseUser.uid) {
        await clearUserReminderState(prevUid);
      }
      previousUidRef.current = firebaseUser.uid;

      setWorkspaceLoading(true);
      try {
        const profile = await FirestoreRepository.getOrCreateUserProfile(firebaseUser);
        setUser(profile);
        setStorageError(null);

        const uid = firebaseUser.uid;
        const onSubError = (err: unknown) => {
          const msg = toFriendlyPersistenceError(err);
          setStorageError(msg);
        };
        const onSyncMeta = (meta: { fromCache: boolean; hasPendingWrites: boolean }) => {
          setSnapshotPending(meta.hasPendingWrites);
          if (!meta.fromCache && !meta.hasPendingWrites) {
            setLastSyncedAt(new Date().toISOString());
          }
        };

        unsubTasks = FirestoreRepository.subscribeTasks(uid, setTasks, onSubError, onSyncMeta);
        unsubEvents = FirestoreRepository.subscribeEvents(uid, setEvents, onSubError, onSyncMeta);
        unsubSemesters = FirestoreRepository.subscribeSemesters(
          uid,
          setSemesters,
          onSubError,
          onSyncMeta,
        );
        unsubNotes = FirestoreRepository.subscribeNotes(uid, setNotes, onSubError, onSyncMeta);
        unsubFocus = FirestoreRepository.subscribeFocusStats(
          uid,
          setFocusStats,
          onSubError,
          onSyncMeta,
        );
      } catch (err) {
        const msg = toFriendlyPersistenceError(err);
        setStorageError(msg);
        showToast('error', 'Gagal memuat ruang kerja', msg);
      } finally {
        setWorkspaceLoading(false);
        setAuthReady(true);
      }
    });

    return () => {
      cleanupSubs();
      unsubAuth();
    };
  }, [showToast]);

  // 3. Periodic reminder evaluation (foreground timer, tab focus, & Service Worker sync)
  useEffect(() => {
    const refreshClockAndPermission = () => {
      setTickNowMs(Date.now());
      setNotificationPermission(getNotificationPermissionStatus());
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshClockAndPermission();
      }
    };

    const interval = window.setInterval(refreshClockAndPermission, 60 * 1000);
    window.addEventListener('focus', refreshClockAndPermission);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshClockAndPermission);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const reminderLeadMinutes = user?.reminderLeadMinutes ?? 60;
  const reminderEnabled = user?.reminderEnabled !== false;
  const smartReminderOptions = useMemo(
    () => ({
      enabled: reminderEnabled,
      h3: user?.reminderH3 !== false,
      h1: user?.reminderH1 !== false,
      due: user?.reminderDue !== false,
    }),
    [reminderEnabled, user?.reminderH3, user?.reminderH1, user?.reminderDue],
  );

  // Bersihkan riwayat pengingat lokal untuk tugas yang selesai, dihapus, atau diubah deadline-nya
  useEffect(() => {
    if (!user?.id) return;
    const pruneRes = pruneObsoleteSentReminders(user.id, tasks);
    if (pruneRes.prunedCount > 0) {
      setReminderHistoryVersion((v) => v + 1);
    }
  }, [user?.id, tasks]);

  const reminderEvaluation = useMemo(
    () => {
      void reminderHistoryVersion;
      return evaluateTaskReminders(
        tasks,
        tickNowMs,
        reminderLeadMinutes,
        getNotifiedReminderMap(user?.id),
        user?.id,
        smartReminderOptions,
      );
    },
    [tasks, tickNowMs, reminderLeadMinutes, user?.id, smartReminderOptions, reminderHistoryVersion],
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      clearUserReminderState();
      return;
    }
    syncTasksToServiceWorker(user.id, tasks, {
      enabled: reminderEnabled && notificationPermission === 'granted',
      leadMinutes: reminderLeadMinutes,
      h3: smartReminderOptions.h3,
      h1: smartReminderOptions.h1,
      due: smartReminderOptions.due,
    });
  }, [authReady, user, tasks, reminderEnabled, reminderLeadMinutes, notificationPermission, smartReminderOptions]);

  useEffect(() => {
    if (!user || !reminderEnabled || notificationPermission !== 'granted') return;
    if (reminderEvaluation.alertsToFire.length === 0) return;

    let cancelled = false;
    (async () => {
      const firedKeys: string[] = [];
      for (const alert of reminderEvaluation.alertsToFire) {
        if (cancelled) break;
        const res = await triggerBrowserNotification(alert.title, alert.body, alert.key);
        if (res.delivered) {
          firedKeys.push(alert.key);
        }
      }
      if (!cancelled && firedKeys.length > 0) {
        const persistRes = markRemindersNotified(user.id, firedKeys);
        if (persistRes.ok) {
          setReminderHistoryVersion((v) => v + 1);
        } else if (persistRes.error) {
          showToast('error', 'Gagal mencatat riwayat pengingat', persistRes.error);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, reminderEnabled, notificationPermission, reminderEvaluation, showToast]);

  const syncStatus: CloudSyncStatus = useMemo(() => {
    if (!isOnline) return 'offline';
    if (storageError) return 'error';
    if (workspaceLoading || activeWrites > 0 || snapshotPending) return 'syncing';
    return 'synced';
  }, [isOnline, storageError, workspaceLoading, activeWrites, snapshotPending]);

  // Wrapper ensuring persistence is CONFIRMED before claiming success or displaying toast
  const runPersistedAction = useCallback(
    async (
      action: () => Promise<void>,
      successTitle?: string,
      successDescription?: string,
    ): Promise<PersistResult> => {
      if (!user) {
        const error = 'Sesi pengguna tidak ditemukan. Silakan masuk kembali.';
        showToast('error', 'Aksi dibatalkan', error);
        return { ok: false, error };
      }

      setActiveWrites((c) => c + 1);
      try {
        await action();
        setStorageError(null);
        setLastSyncedAt(new Date().toISOString());
        if (successTitle) {
          showToast('success', successTitle, successDescription);
        }
        return { ok: true };
      } catch (err) {
        const friendly = toFriendlyPersistenceError(err);
        setStorageError(friendly);
        showToast('error', 'Gagal menyimpan perubahan', friendly);
        return { ok: false, error: friendly };
      } finally {
        setActiveWrites((c) => Math.max(0, c - 1));
      }
    },
    [user, showToast],
  );

  // === AUTH HANDLERS ===
  const handleLoginWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    const res = await signInWithGoogle();
    if (res.ok) {
      setActivePage('dashboard');
      showToast('success', 'Berhasil masuk dengan Google', 'Data akademik Anda tersinkronisasi online.');
    }
    return res;
  }, [showToast]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const res = await signInWithEmail(email, password);
      if (res.ok) {
        setActivePage('dashboard');
        showToast(
          'success',
          'Berhasil masuk',
          res.needsVerification
            ? 'Verifikasi email Anda agar sinkronisasi penuh aktif.'
            : 'Ruang kerja akademik Anda siap digunakan.',
        );
      }
      return res;
    },
    [showToast],
  );

  const register = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      confirmPassword: string,
    ): Promise<AuthActionResult> => {
      const res = await registerWithEmail(fullName, email, password, confirmPassword);
      if (res.ok) {
        setActivePage('dashboard');
        showToast(
          'success',
          'Akun berhasil didaftarkan',
          'Kami telah mengirim tautan verifikasi ke email Anda.',
        );
      }
      return res;
    },
    [showToast],
  );

  const handleResendVerification = useCallback(async (): Promise<AuthActionResult> => {
    const res = await resendEmailVerificationApi();
    if (res.ok) {
      showToast('success', 'Email verifikasi dikirim', 'Periksa kotak masuk atau folder spam Anda.');
    } else if (res.error) {
      showToast('error', 'Gagal mengirim verifikasi', res.error);
    }
    return res;
  }, [showToast]);

  const handleResetPassword = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const res = await sendPasswordReset(email);
      if (res.ok) {
        showToast(
          'success',
          'Email reset password terkirim',
          'Periksa kotak masuk atau folder spam untuk mengatur ulang kata sandi Anda.',
        );
      }
      return res;
    },
    [showToast],
  );

  const handleRefreshVerificationStatus = useCallback(async (): Promise<AuthActionResult> => {
    const current = auth.currentUser;
    if (!current) {
      return { ok: false, error: 'Tidak ada sesi pengguna yang aktif.' };
    }
    try {
      await current.reload();
      await current.getIdToken(true);
      const refreshed = auth.currentUser;
      if (!refreshed) {
        return { ok: false, error: 'Sesi tidak ditemukan.' };
      }
      if (refreshed.emailVerified) {
        const profile = await FirestoreRepository.getOrCreateUserProfile(refreshed);
        setUser(profile);
        setStorageError(null);
        showToast('success', 'Email terverifikasi', 'Sinkronisasi penuh cloud kini aktif.');
        return { ok: true, needsVerification: false };
      }
      showToast('info', 'Email masih belum terverifikasi', 'Klik tautan verifikasi di kotak masuk Anda lalu coba lagi.');
      return { ok: true, needsVerification: true };
    } catch (err) {
      const msg = toFriendlyPersistenceError(err);
      showToast('error', 'Gagal memeriksa status verifikasi', msg);
      return { ok: false, error: msg };
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    const currentUid = user?.id ?? auth.currentUser?.uid ?? undefined;
    const res = await signOutUser();
    if (!res.ok && res.error) {
      showToast('error', 'Gagal keluar akun', res.error);
      return;
    }
    await clearUserReminderState(currentUid);
    setUser(null);
    setTasks([]);
    setEvents([]);
    setSemesters([]);
    setNotes([]);
    setFocusStats(EMPTY_FOCUS_STATS);
    setStorageError(null);
    setActivePage('dashboard');
    setTaskFilterPreset('All');
    showToast('info', 'Anda telah keluar dari akun dan data lokal dibersihkan.');
  }, [user?.id, showToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const res = await runPersistedAction(async () => {
        await FirestoreRepository.updateUserProfile(user.id, patch);
        setUser((prev) => (prev ? { ...prev, ...patch } : prev));
      }, 'Profil berhasil disimpan ke cloud');
      return res;
    },
    [user, runPersistedAction],
  );

  const resetDemoData = useCallback(async (): Promise<PersistResult> => {
    if (!user) return { ok: false, error: 'Pengguna belum login.' };
    return runPersistedAction(
      () => FirestoreRepository.seedSampleWorkspace(user.id),
      'Data contoh berhasil disimpan ke akun Anda',
    );
  }, [user, runPersistedAction]);

  const clearAllData = useCallback(async (): Promise<PersistResult> => {
    if (!user) return { ok: false, error: 'Pengguna belum login.' };
    return runPersistedAction(
      () => FirestoreRepository.clearUserWorkspace(user.id),
      'Seluruh data akademik berhasil dikosongkan',
    );
  }, [user, runPersistedAction]);

  // === TASKS CRUD ===
  const addTask = useCallback(
    async (input: {
      title: string;
      description: string;
      course: string;
      deadline: string;
      priority: TaskPriority;
      status: TaskStatus;
      attachments?: TaskAttachment[];
    }): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const taskId = generateId('task');
      return runPersistedAction(
        () => FirestoreRepository.createTask(user.id, taskId, input),
        'Tugas berhasil disimpan ke cloud',
      );
    },
    [user, runPersistedAction],
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<TaskItem>): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.updateTask(user.id, id, patch),
        'Perubahan tugas berhasil disimpan',
      );
    },
    [user, runPersistedAction],
  );

  const deleteTask = useCallback(
    async (id: string): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.deleteTask(user.id, id),
        'Tugas telah dihapus dari cloud',
      );
    },
    [user, runPersistedAction],
  );

  // === CALENDAR EVENTS CRUD ===
  const addEvent = useCallback(
    async (
      input: Omit<CalendarEvent, 'id' | 'userId' | 'createdAt'>,
    ): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const eventId = generateId('evt');
      return runPersistedAction(
        () => FirestoreRepository.createEvent(user.id, eventId, input),
        'Agenda kalender berhasil disimpan',
      );
    },
    [user, runPersistedAction],
  );

  const updateEvent = useCallback(
    async (id: string, patch: Partial<CalendarEvent>): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.updateEvent(user.id, id, patch),
        'Agenda berhasil diperbarui',
      );
    },
    [user, runPersistedAction],
  );

  const deleteEvent = useCallback(
    async (id: string): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.deleteEvent(user.id, id),
        'Agenda berhasil dihapus',
      );
    },
    [user, runPersistedAction],
  );

  // === GPA TRACKER CRUD ===
  const addSemester = useCallback(
    async (name: string): Promise<{ ok: boolean; error?: string; semester?: Semester }> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const maxOrder = semesters.reduce((acc, s) => Math.max(acc, s.order), 0);
      const newSemester: Semester = {
        id: generateId('sem'),
        userId: user.id,
        name: name.trim(),
        order: maxOrder + 1,
        courses: [],
      };
      const res = await runPersistedAction(
        () => FirestoreRepository.createSemester(user.id, newSemester),
        `${newSemester.name} berhasil disimpan`,
      );
      return res.ok ? { ok: true, semester: newSemester } : { ok: false, error: res.error };
    },
    [user, semesters, runPersistedAction],
  );

  const deleteSemester = useCallback(
    async (semesterId: string): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.deleteSemester(user.id, semesterId),
        'Semester berhasil dihapus',
      );
    },
    [user, runPersistedAction],
  );

  const addCourseToSemester = useCallback(
    async (semesterId: string, course: Omit<CourseGrade, 'id'>): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const target = semesters.find((s) => s.id === semesterId);
      if (!target) return { ok: false, error: 'Semester tidak ditemukan.' };
      const nextCourses = [...target.courses, { ...course, id: generateId('crs') }];
      return runPersistedAction(
        () => FirestoreRepository.updateSemesterCourses(user.id, semesterId, nextCourses),
        'Mata kuliah ditambahkan ke transkrip',
      );
    },
    [user, semesters, runPersistedAction],
  );

  const updateCourseInSemester = useCallback(
    async (
      semesterId: string,
      courseId: string,
      patch: Partial<Omit<CourseGrade, 'id'>>,
    ): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const target = semesters.find((s) => s.id === semesterId);
      if (!target) return { ok: false, error: 'Semester tidak ditemukan.' };
      const nextCourses = target.courses.map((c) =>
        c.id === courseId ? { ...c, ...patch } : c,
      );
      return runPersistedAction(
        () => FirestoreRepository.updateSemesterCourses(user.id, semesterId, nextCourses),
        'Nilai mata kuliah diperbarui',
      );
    },
    [user, semesters, runPersistedAction],
  );

  const deleteCourseFromSemester = useCallback(
    async (semesterId: string, courseId: string): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const target = semesters.find((s) => s.id === semesterId);
      if (!target) return { ok: false, error: 'Semester tidak ditemukan.' };
      const nextCourses = target.courses.filter((c) => c.id !== courseId);
      return runPersistedAction(
        () => FirestoreRepository.updateSemesterCourses(user.id, semesterId, nextCourses),
        'Mata kuliah dihapus',
      );
    },
    [user, semesters, runPersistedAction],
  );

  // === NOTES CRUD ===
  const addNote = useCallback(
    async (input: {
      title: string;
      content: string;
      category: string;
      isPinned?: boolean;
    }): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const noteId = generateId('note');
      return runPersistedAction(
        () => FirestoreRepository.createNote(user.id, noteId, input),
        'Catatan baru berhasil disimpan',
      );
    },
    [user, runPersistedAction],
  );

  const updateNote = useCallback(
    async (
      id: string,
      patch: Partial<{ title: string; content: string; category: string; isPinned: boolean }>,
    ): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.updateNote(user.id, id, patch),
        patch.isPinned !== undefined && Object.keys(patch).length === 1
          ? patch.isPinned
            ? 'Catatan disematkan di atas'
            : 'Sematan catatan dilepas'
          : 'Catatan berhasil diperbarui',
      );
    },
    [user, runPersistedAction],
  );

  const deleteNote = useCallback(
    async (id: string): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      return runPersistedAction(
        () => FirestoreRepository.deleteNote(user.id, id),
        'Catatan telah dihapus',
      );
    },
    [user, runPersistedAction],
  );

  // === FOCUS STATS ===
  const recordCompletedFocusSession = useCallback(
    async (minutes: number, taskTitle?: string): Promise<PersistResult> => {
      if (!user) return { ok: false, error: 'Pengguna belum login.' };
      const now = new Date();
      const today = formatLocalDateISO(now);
      const newRecord: FocusSessionRecord = {
        id: generateId('fs'),
        date: today,
        startedAt: now.toISOString(),
        minutes,
        ...(taskTitle ? { taskTitle } : {}),
      };
      const existingSessions = focusStats.sessions ?? [];
      const next: FocusStats = {
        userId: user.id,
        completedSessions: focusStats.completedSessions + 1,
        totalFocusMinutes: focusStats.totalFocusMinutes + minutes,
        lastSessionDate: today,
        sessions: [newRecord, ...existingSessions].slice(0, 200),
      };
      return runPersistedAction(
        () => FirestoreRepository.saveFocusStats(next),
        'Sesi Fokus Selesai!',
        `${minutes} menit belajar fokus telah tersimpan ke cloud.`,
      );
    },
    [user, focusStats, runPersistedAction],
  );

  // === REMINDER PREFERENCES & BROWSER PERMISSIONS ===
  const requestRemindersPermission = useCallback(async () => {
    const nextPerm = await requestNotificationPermission();
    setNotificationPermission(nextPerm);
    if (nextPerm === 'granted') {
      const reg = await registerReminderServiceWorker();
      setSwReminderStatus(reg);
      showToast(
        'success',
        'Izin notifikasi diaktifkan',
        'Pengingat H-3, H-1, dan saat deadline tiba akan dikirim otomatis.',
      );
      await triggerBrowserNotification(
        'Smart Deadline Reminder TASKU Aktif',
        'Anda akan menerima pengingat H-3, H-1, dan saat batas waktu tugas tiba.',
        'tasku-welcome-reminder',
      );
    } else if (nextPerm === 'denied') {
      showToast(
        'error',
        'Izin notifikasi ditolak',
        'Aktifkan izin notifikasi pada ikon gembok di bilah alamat browser Anda.',
      );
    }
    return nextPerm;
  }, [showToast]);

  const sendTestReminderNotification = useCallback(async () => {
    const res = await triggerBrowserNotification(
      'Uji Smart Reminder TASKU',
      `Terdapat ${reminderEvaluation.overdueTasks.length} terlambat, ${reminderEvaluation.dueSoonTasks.length} mendesak, ${reminderEvaluation.h1Tasks.length} H-1, dan ${reminderEvaluation.h3Tasks.length} H-3.`,
      'tasku-test-notification',
    );
    if (res.delivered) {
      showToast('success', 'Notifikasi uji terkirim');
    } else {
      showToast('error', 'Notifikasi tidak dapat dikirim', res.error);
    }
  }, [reminderEvaluation, showToast]);

  const updateReminderPreferences = useCallback(
    async (
      enabled: boolean,
      leadMinutes: number,
      smartTiers?: { h3: boolean; h1: boolean; due: boolean },
    ): Promise<PersistResult> => {
      return updateProfile({
        reminderEnabled: enabled,
        reminderLeadMinutes: leadMinutes,
        ...(smartTiers
          ? {
              reminderH3: smartTiers.h3,
              reminderH1: smartTiers.h1,
              reminderDue: smartTiers.due,
            }
          : {}),
      });
    },
    [updateProfile],
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        workspaceLoading,
        storageError,
        clearStorageError,
        syncStatus,
        lastSyncedAt,
        activePage,
        setActivePage,
        taskFilterPreset,
        setTaskFilterPreset,
        openTasksWithFilter,
        isQuickTaskOpen,
        setIsQuickTaskOpen,
        loginWithGoogle: handleLoginWithGoogle,
        login,
        register,
        resendVerificationEmail: handleResendVerification,
        refreshVerificationStatus: handleRefreshVerificationStatus,
        resetPassword: handleResetPassword,
        logout,
        updateProfile,
        resetDemoData,
        clearAllData,
        tasks,
        addTask,
        updateTask,
        deleteTask,
        events,
        addEvent,
        updateEvent,
        deleteEvent,
        semesters,
        addSemester,
        deleteSemester,
        addCourseToSemester,
        updateCourseInSemester,
        deleteCourseFromSemester,
        notes,
        addNote,
        updateNote,
        deleteNote,
        focusStats,
        recordCompletedFocusSession,
        nowMs: tickNowMs,
        notificationPermission,
        swReminderStatus,
        reminderEvaluation,
        requestRemindersPermission,
        sendTestReminderNotification,
        updateReminderPreferences,
        toasts,
        showToast,
        dismissToast,
        confirmState,
        requestConfirm,
        closeConfirm,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp harus digunakan di dalam AppProvider.');
  }
  return ctx;
}
