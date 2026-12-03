import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Database,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ThemePreference, useTheme } from '../context/ThemeContext';
import { AppLanguage, useLanguage } from '../context/LanguageContext';
import { NumericInput } from '../components/ui/NumericInput';
import { PipuMascot } from '../components/brand/PipuMascot';
import { toNumericInputString } from '../utils/numericInput';
import { validateCurrentSemesterLocalized, validateTargetGpaLocalized } from '../utils/i18n';

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  icon: typeof Sun;
}> = [
  {
    id: 'light',
    labelId: 'Light Mode',
    labelEn: 'Light Mode',
    descId: 'Latar cerah Cloud #F8FAFC bersih dengan aksen Violet, Mint, Coral, & Amber.',
    descEn: 'Crisp Cloud #F8FAFC light surface with Violet, Mint, Coral, & Amber accents.',
    icon: Sun,
  },
  {
    id: 'dark',
    labelId: 'Dark Mode',
    labelEn: 'Dark Mode',
    descId: 'Permukaan Ink Slate nyaman untuk sesi belajar malam hari.',
    descEn: 'Deep Ink Slate surface designed for late-night study sessions.',
    icon: Moon,
  },
  {
    id: 'system',
    labelId: 'Ikuti Sistem',
    labelEn: 'Match System',
    descId: 'Menyesuaikan otomatis dengan pengaturan perangkat.',
    descEn: 'Automatically follows your operating system appearance setting.',
    icon: Monitor,
  },
];

const LANGUAGE_OPTIONS: Array<{
  id: AppLanguage;
  badge: string;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
}> = [
  {
    id: 'id',
    badge: 'ID',
    labelId: 'Bahasa Indonesia',
    labelEn: 'Indonesian (Bahasa Indonesia)',
    descId: 'Bahasa utama antarmuka, pengingat akademik, dan format tanggal Indonesia.',
    descEn: 'Primary Indonesian interface copy, academic reminders, and date formatting.',
  },
  {
    id: 'en',
    badge: 'EN',
    labelId: 'English',
    labelEn: 'English',
    descId: 'Antarmuka lengkap berbahasa Inggris untuk perkuliahan internasional.',
    descEn: 'Complete English interface across workspace, GPA tracker, and notifications.',
  },
];

export function ProfilePage() {
  const {
    user,
    syncStatus,
    lastSyncedAt,
    updateProfile,
    resetDemoData,
    clearAllData,
    logout,
    requestConfirm,
    showToast,
    notificationPermission,
    swReminderStatus,
    requestRemindersPermission,
    sendTestReminderNotification,
    updateReminderPreferences,
  } = useApp();
  const { preference, resolvedTheme, setThemePreference } = useTheme();
  const { language, locale, setLanguage, t } = useLanguage();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [major, setMajor] = useState(user?.major ?? '');
  const [university, setUniversity] = useState(user?.university ?? '');
  const [currentSemesterInput, setCurrentSemesterInput] = useState(() =>
    toNumericInputString(user?.currentSemester, '1'),
  );
  const [targetGpaInput, setTargetGpaInput] = useState(() =>
    toNumericInputString(user?.targetGpa, '3.75'),
  );
  const [semesterError, setSemesterError] = useState<string | undefined>(undefined);
  const [gpaError, setGpaError] = useState<string | undefined>(undefined);
  const [savingProfile, setSavingProfile] = useState(false);

  const [reminderEnabled, setReminderEnabled] = useState(user?.reminderEnabled !== false);
  const [reminderLeadMinutes, setReminderLeadMinutes] = useState(user?.reminderLeadMinutes ?? 60);
  const [reminderH3, setReminderH3] = useState(user?.reminderH3 !== false);
  const [reminderH1, setReminderH1] = useState(user?.reminderH1 !== false);
  const [reminderDue, setReminderDue] = useState(user?.reminderDue !== false);
  const [savingReminder, setSavingReminder] = useState(false);

  const lastUserIdRef = useRef<string | null>(user?.id ?? null);
  const isProfileDirtyRef = useRef(false);
  const isReminderDirtyRef = useRef(false);

  useEffect(() => {
    if (!user) {
      lastUserIdRef.current = null;
      isProfileDirtyRef.current = false;
      isReminderDirtyRef.current = false;
      setFullName('');
      setMajor('');
      setUniversity('');
      setCurrentSemesterInput('');
      setTargetGpaInput('');
      setSemesterError(undefined);
      setGpaError(undefined);
      return;
    }

    const isAccountSwitch = lastUserIdRef.current !== user.id;
    lastUserIdRef.current = user.id;

    if (isAccountSwitch || !isProfileDirtyRef.current) {
      setFullName(user.fullName);
      setMajor(user.major);
      setUniversity(user.university);
      setCurrentSemesterInput(toNumericInputString(user.currentSemester, '1'));
      setTargetGpaInput(toNumericInputString(user.targetGpa, '3.75'));
      setSemesterError(undefined);
      setGpaError(undefined);
      isProfileDirtyRef.current = false;
    }

    if (isAccountSwitch || !isReminderDirtyRef.current) {
      setReminderEnabled(user.reminderEnabled !== false);
      setReminderLeadMinutes(user.reminderLeadMinutes ?? 60);
      setReminderH3(user.reminderH3 !== false);
      setReminderH1(user.reminderH1 !== false);
      setReminderDue(user.reminderDue !== false);
      isReminderDirtyRef.current = false;
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSemesterError(undefined);
    setGpaError(undefined);

    if (fullName.trim().length < 2) {
      showToast(
        'error',
        t('Nama lengkap minimal 2 karakter.', 'Full name must be at least 2 characters.'),
      );
      return;
    }

    const semValidation = validateCurrentSemesterLocalized(currentSemesterInput, language);
    const gpaValidation = validateTargetGpaLocalized(targetGpaInput, language);

    if (!semValidation.ok) {
      setSemesterError(semValidation.error);
    }
    if (!gpaValidation.ok) {
      setGpaError(gpaValidation.error);
    }

    if (!semValidation.ok || !gpaValidation.ok) {
      const firstError = !semValidation.ok
        ? semValidation.error
        : !gpaValidation.ok
          ? gpaValidation.error
          : t('Input angka tidak valid.', 'Invalid numeric input.');
      showToast('error', t('Validasi profil gagal', 'Profile validation failed'), firstError);
      return;
    }

    setSavingProfile(true);
    try {
      const res = await updateProfile({
        fullName: fullName.trim(),
        major: major.trim() || t('Mahasiswa Aktif', 'Active Student'),
        university: university.trim() || t('Universitas', 'University'),
        currentSemester: semValidation.value,
        targetGpa: gpaValidation.value,
      });
      if (res.ok) {
        isProfileDirtyRef.current = false;
        setCurrentSemesterInput(String(semValidation.value));
        setTargetGpaInput(String(gpaValidation.value));
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveReminderPrefs = async () => {
    setSavingReminder(true);
    try {
      const res = await updateReminderPreferences(reminderEnabled, Number(reminderLeadMinutes), {
        h3: reminderH3,
        h1: reminderH1,
        due: reminderDue,
      });
      if (res.ok) {
        isReminderDirtyRef.current = false;
      }
    } finally {
      setSavingReminder(false);
    }
  };

  const handleLoadSampleData = () => {
    requestConfirm({
      title: t('Isi Data Contoh Simulasi?', 'Load Sample Academic Data?'),
      message: t(
        'Tugas, jadwal kalender, nilai GPA, dan catatan pada akun ini akan diisi dengan data contoh mahasiswa yang tersimpan di cloud.',
        'Tasks, calendar events, GPA semesters, and notes on this account will be populated with sample student data saved in the cloud.',
      ),
      confirmLabel: t('Isi Data Contoh', 'Load Sample Data'),
      tone: 'warning',
      onConfirm: async () => {
        await resetDemoData();
      },
    });
  };

  const handleClearAllData = () => {
    requestConfirm({
      title: t('Kosongkan Semua Data?', 'Clear All Workspace Data?'),
      message: t(
        'Seluruh tugas, agenda kalender, semester GPA, statistik fokus, dan catatan Anda di cloud akan dihapus menjadi kosong.',
        'All tasks, calendar events, GPA semesters, focus stats, and notes in your cloud workspace will be cleared.',
      ),
      confirmLabel: t('Kosongkan Data', 'Clear Data'),
      tone: 'danger',
      onConfirm: async () => {
        await clearAllData();
      },
    });
  };

  const initials = (user?.fullName ?? 'M')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const permissionBadge =
    notificationPermission === 'granted'
      ? {
          label: t('Diizinkan', 'Granted'),
          color: 'text-teal-fg bg-teal-tint border-teal-border',
        }
      : notificationPermission === 'denied'
        ? {
            label: t('Diblokir Browser', 'Blocked by Browser'),
            color: 'text-danger-fg bg-danger-tint border-danger-border',
          }
        : notificationPermission === 'default'
          ? {
              label: t('Belum Diatur', 'Not Set'),
              color: 'text-coral-fg bg-coral-tint border-coral-border',
            }
          : {
              label: t('Tidak Didukung', 'Not Supported'),
              color: 'text-muted bg-surface-subtle border-line',
            };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header Profile Card */}
      <section className="relative overflow-hidden bg-surface border border-line rounded-[20px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs transition-colors">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-violet-brand/10 dark:bg-violet-brand/16 blur-2xl"
        />
        <div className="relative z-10 flex items-center gap-4">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-line shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-violet-tint text-violet-fg border border-violet-border flex items-center justify-center font-display font-bold text-xl shrink-0">
              {initials}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-display font-bold text-ink">{user?.fullName}</h2>
              <PipuMascot mood="success" size="xs" className="hidden sm:inline-flex" />
            </div>
            <p className="text-sm text-muted">
              {user?.email} · {t('Akun Terverifikasi Cloud', 'Cloud Verified Account')}
            </p>
            <p className="text-xs text-muted mt-0.5">
              {user?.major} · {user?.university}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="relative z-10 min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-danger-fg bg-surface-elevated border border-danger-border hover:bg-danger-tint rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>{t('Keluar Akun', 'Sign Out')}</span>
        </button>
      </section>

      {/* Bilingual Language Preference */}
      <section className="tasku-card rounded-[20px] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-teal-tint text-teal-fg border border-teal-border/70 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-display font-semibold text-ink">
                {t('Preferensi Bahasa (Bilingual ID / EN)', 'Language Preference (Bilingual ID / EN)')}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t(
                  'Ubah bahasa seluruh antarmuka TASKU+ seketika. Tersimpan otomatis di perangkat ini.',
                  'Switch the entire TASKU+ interface language instantly. Automatically saved on this device.',
                )}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-muted">
            {t('Aktif:', 'Active:')}{' '}
            <strong className="text-teal-fg">{language.toUpperCase()}</strong>
          </span>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          role="radiogroup"
          aria-label={t('Pilih bahasa aplikasi', 'Choose application language')}
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setLanguage(opt.id)}
                className={`text-left p-4 rounded-2xl border transition-colors ${
                  active
                    ? 'border-teal-border bg-teal-tint'
                    : 'border-line bg-surface-subtle hover:bg-surface-hover'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-mono font-bold rounded-md border ${
                        active
                          ? 'bg-surface border-teal-border text-teal-fg'
                          : 'bg-surface border-line text-muted'
                      }`}
                    >
                      {opt.badge}
                    </span>
                    {language === 'en' ? opt.labelEn : opt.labelId}
                  </span>
                  {active && <CheckCircle2 className="w-4 h-4 text-teal-fg shrink-0" />}
                </div>
                <p className="mt-1.5 text-xs text-muted leading-relaxed">
                  {language === 'en' ? opt.descEn : opt.descId}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme Preferences */}
      <section className="tasku-card rounded-[20px] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-violet-tint text-violet-fg border border-violet-border/70 flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-display font-semibold text-ink">
                {t('Preferensi Tema Tampilan', 'Appearance Theme Preference')}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t(
                  'Pilih mode warna yang paling nyaman untuk sesi belajar Anda. Tersimpan otomatis di perangkat ini.',
                  'Choose the color mode most comfortable for your study sessions. Saved automatically on this device.',
                )}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-muted">
            {t('Aktif:', 'Active:')}{' '}
            <strong className="text-violet-fg">
              {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
            </strong>
          </span>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          role="radiogroup"
          aria-label={t('Pilih tema tampilan', 'Choose appearance theme')}
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = preference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setThemePreference(opt.id)}
                className={`text-left p-4 rounded-2xl border transition-colors ${
                  active
                    ? 'border-violet-border bg-violet-tint'
                    : 'border-line bg-surface-subtle hover:bg-surface-hover'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                    <Icon className={`w-4 h-4 ${active ? 'text-violet-fg' : 'text-muted'}`} />
                    {language === 'en' ? opt.labelEn : opt.labelId}
                  </span>
                  {active && <CheckCircle2 className="w-4 h-4 text-violet-fg shrink-0" />}
                </div>
                <p className="mt-1.5 text-xs text-muted leading-relaxed">
                  {language === 'en' ? opt.descEn : opt.descId}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Edit Profile Form */}
      <section className="tasku-card rounded-[20px] p-6 shadow-xs">
        <h3 className="text-base font-display font-semibold text-ink">
          {t('Informasi Profil Akademik', 'Academic Profile Details')}
        </h3>
        <p className="text-xs text-muted mt-0.5 mb-5">
          {t(
            'Perubahan disimpan ke cloud dan memengaruhi sapaan Dashboard serta target pembanding GPA Tracker.',
            'Changes are saved to the cloud and personalize your Dashboard greeting and GPA Tracker target.',
          )}
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-ink mb-1.5">
                {t('Nama Lengkap', 'Full Name')}
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  isProfileDirtyRef.current = true;
                  setFullName(e.target.value);
                }}
                className="tasku-input"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-medium text-ink mb-1.5">
                {t('Email Terdaftar', 'Registered Email')}
              </label>
              <input
                id="prof-email"
                type="email"
                value={user?.email ?? ''}
                disabled
                className="tasku-input bg-surface-subtle text-muted cursor-not-allowed opacity-85"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-major" className="block text-xs font-medium text-ink mb-1.5">
                {t('Program Studi / Jurusan', 'Major / Study Program')}
              </label>
              <input
                id="prof-major"
                type="text"
                value={major}
                onChange={(e) => {
                  isProfileDirtyRef.current = true;
                  setMajor(e.target.value);
                }}
                className="tasku-input"
              />
            </div>

            <div>
              <label htmlFor="prof-univ" className="block text-xs font-medium text-ink mb-1.5">
                {t('Universitas / Kampus', 'University / Campus')}
              </label>
              <input
                id="prof-univ"
                type="text"
                value={university}
                onChange={(e) => {
                  isProfileDirtyRef.current = true;
                  setUniversity(e.target.value);
                }}
                className="tasku-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-sem" className="block text-xs font-medium text-ink mb-1.5">
                {t('Semester Aktif (1 – 14)', 'Active Semester (1 – 14)')}
              </label>
              <NumericInput
                id="prof-sem"
                value={currentSemesterInput}
                onValueChange={(next) => {
                  isProfileDirtyRef.current = true;
                  setCurrentSemesterInput(next);
                  if (semesterError) setSemesterError(undefined);
                }}
                error={semesterError}
                placeholder="1"
                className="px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-gpa" className="block text-xs font-medium text-ink mb-1.5">
                {t('Target IPK (0.00 – 4.00)', 'Target GPA (0.00 – 4.00)')}
              </label>
              <NumericInput
                id="prof-gpa"
                decimal
                value={targetGpaInput}
                onValueChange={(next) => {
                  isProfileDirtyRef.current = true;
                  setTargetGpaInput(next);
                  if (gpaError) setGpaError(undefined);
                }}
                error={gpaError}
                placeholder="3.75"
                className="px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button type="submit" disabled={savingProfile} className="tasku-btn-primary px-5">
              <Save className="w-4 h-4" />
              <span>
                {savingProfile
                  ? t('Menyimpan...', 'Saving...')
                  : t('Simpan Profil', 'Save Profile')}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Deadline Reminders & Browser Notification Settings */}
      <section className="tasku-card rounded-[20px] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-coral-tint text-coral-fg border border-coral-border/70 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-display font-semibold text-ink">
                {t(
                  'Pengingat Deadline & Notifikasi Browser',
                  'Deadline Reminders & Browser Notifications',
                )}
              </h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                {t(
                  'Atur waktu peringatan sebelum deadline serta sinkronisasi Service Worker untuk notifikasi saat tab ditutup atau berjalan di latar belakang.',
                  'Configure warning lead times before deadlines and Service Worker sync for background notifications.',
                )}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${permissionBadge.color}`}
          >
            {notificationPermission === 'granted' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Bell className="w-3.5 h-3.5" />
            )}
            <span>
              {t('Izin:', 'Permission:')} {permissionBadge.label}
            </span>
          </span>
        </div>

        <div className="pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => {
                isReminderDirtyRef.current = true;
                setReminderEnabled(e.target.checked);
              }}
              className="w-4 h-4 accent-primary-bg rounded"
            />
            <span className="font-medium">
              {t(
                'Aktifkan Smart Deadline Reminder otomatis',
                'Enable automatic Smart Deadline Reminders',
              )}
            </span>
          </label>

          <div>
            <label
              htmlFor="prof-reminder-lead"
              className="block text-xs font-medium text-ink mb-1.5"
            >
              {t('Waktu Pengingat Mendekati Deadline', 'Due Soon Reminder Lead Time')}
            </label>
            <select
              id="prof-reminder-lead"
              value={reminderLeadMinutes}
              onChange={(e) => {
                isReminderDirtyRef.current = true;
                setReminderLeadMinutes(Number(e.target.value));
              }}
              className="tasku-input"
            >
              <option value={15}>{t('15 menit sebelum deadline', '15 minutes before deadline')}</option>
              <option value={30}>{t('30 menit sebelum deadline', '30 minutes before deadline')}</option>
              <option value={60}>{t('1 jam sebelum deadline', '1 hour before deadline')}</option>
              <option value={180}>{t('3 jam sebelum deadline', '3 hours before deadline')}</option>
              <option value={360}>{t('6 jam sebelum deadline', '6 hours before deadline')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-line bg-surface-subtle cursor-pointer">
            <input
              type="checkbox"
              checked={reminderH3}
              onChange={(e) => {
                isReminderDirtyRef.current = true;
                setReminderH3(e.target.checked);
              }}
              className="mt-0.5 w-4 h-4 accent-primary-bg rounded"
            />
            <span className="text-xs leading-relaxed">
              <strong className="block text-ink">{t('Pengingat H-3', 'H-3 Reminder')}</strong>
              <span className="text-muted">
                {t('Peringatan awal 3 hari sebelum batas waktu.', 'Early alert 3 days before due date.')}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-line bg-surface-subtle cursor-pointer">
            <input
              type="checkbox"
              checked={reminderH1}
              onChange={(e) => {
                isReminderDirtyRef.current = true;
                setReminderH1(e.target.checked);
              }}
              className="mt-0.5 w-4 h-4 accent-primary-bg rounded"
            />
            <span className="text-xs leading-relaxed">
              <strong className="block text-ink">{t('Pengingat H-1', 'H-1 Reminder')}</strong>
              <span className="text-muted">
                {t('Pengingat 24 jam sebelum deadline tugas.', 'Reminder 24 hours before task deadline.')}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-line bg-surface-subtle cursor-pointer">
            <input
              type="checkbox"
              checked={reminderDue}
              onChange={(e) => {
                isReminderDirtyRef.current = true;
                setReminderDue(e.target.checked);
              }}
              className="mt-0.5 w-4 h-4 accent-primary-bg rounded"
            />
            <span className="text-xs leading-relaxed">
              <strong className="block text-ink">{t('Saat Deadline Tiba', 'Due Soon Alert')}</strong>
              <span className="text-muted">
                {t(
                  'Notifikasi mendesak sesuai jeda waktu & terlambat.',
                  'Urgent notification within your lead time & overdue state.',
                )}
              </span>
            </span>
          </label>
        </div>

        <div className="pt-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Service Worker:{' '}
              <strong className="text-ink">
                {swReminderStatus.registered
                  ? t('Terdaftar (/sw.js)', 'Registered (/sw.js)')
                  : t('Tidak aktif', 'Inactive')}
              </strong>{' '}
              · Periodic Background Sync:{' '}
              <strong className="text-ink">
                {swReminderStatus.periodicSyncRegistered
                  ? t('Aktif', 'Active')
                  : swReminderStatus.periodicSyncSupported
                    ? t(
                        'Belum aktif (butuh instalasi PWA/izin browser)',
                        'Inactive (requires PWA install / permission)',
                      )
                    : t('Tidak didukung oleh browser ini', 'Not supported by this browser')}
              </strong>
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {notificationPermission !== 'granted' ? (
                <button
                  type="button"
                  onClick={requestRemindersPermission}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-coral-fg bg-coral-tint border border-coral-border hover:brightness-95 rounded-xl transition-all"
                >
                  {t('Izinkan Notifikasi Browser', 'Allow Browser Notifications')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={sendTestReminderNotification}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-teal-fg bg-teal-tint border border-teal-border hover:brightness-95 rounded-xl transition-all"
                >
                  {t('Kirim Notifikasi Uji', 'Send Test Notification')}
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveReminderPrefs}
                disabled={savingReminder}
                className="tasku-btn-primary min-h-[40px] px-4 py-2 text-xs"
              >
                {savingReminder
                  ? t('Menyimpan...', 'Saving...')
                  : t('Simpan Pengaturan Pengingat', 'Save Reminder Settings')}
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-subtle border border-line text-xs text-muted leading-relaxed">
            <strong className="text-ink block mb-0.5">
              {t('Catatan Keterbatasan Notifikasi Browser:', 'Browser Notification Limitation Note:')}
            </strong>
            {swReminderStatus.periodicSyncRegistered ? (
              <span>
                {t(
                  'Periodic Background Sync terdaftar di browser ini, namun interval eksekusi saat semua tab ditutup tetap bergantung pada kebijakan penghemat baterai OS dan browser (tanpa Web Push server terpisah).',
                  'Periodic Background Sync is registered in this browser, though execution intervals when all tabs are closed still depend on OS battery optimization and browser policies without a dedicated Web Push server.',
                )}
              </span>
            ) : (
              <span>
                {t(
                  'Browser ini tidak mengaktifkan Periodic Background Sync. Oleh karena itu, ',
                  'This browser does not enable Periodic Background Sync. Therefore, ',
                )}
                <strong className="text-ink">
                  {t(
                    'pengiriman notifikasi ketika aplikasi dan browser ditutup penuh tidak dapat dijamin',
                    'notification delivery while the browser is completely closed cannot be guaranteed',
                  )}
                </strong>{' '}
                {t(
                  'tanpa server Web Push khusus. TASKU+ tetap mengevaluasi pengingat otomatis setiap menit saat tab terbuka, saat tab kembali aktif, dan saat Anda membuka kembali aplikasi.',
                  'without a dedicated Web Push server. TASKU+ still evaluates reminders every minute while a tab is open, when returning to the tab, and upon reopening the app.',
                )}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Cloud Storage & Demo Data Management */}
      <section className="tasku-card rounded-[20px] p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-teal-tint text-teal-fg border border-teal-border/70 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-display font-semibold text-ink">
                {t('Sinkronisasi Cloud & Pengelolaan Data', 'Cloud Sync & Data Management')}
              </h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                {t(
                  'Seluruh tugas, jadwal kuliah, nilai IPS/IPK, sesi fokus, dan catatan Anda tersimpan online di akun Anda serta tersinkron otomatis antara laptop dan HP.',
                  'All your tasks, schedules, GPA records, focus sessions, and notes are securely saved to your cloud account and synced across devices.',
                )}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-xl border text-xs font-semibold ${
                syncStatus === 'synced'
                  ? 'bg-teal-tint border-teal-border text-teal-fg'
                  : syncStatus === 'syncing'
                    ? 'bg-sky-tint border-sky-border text-sky-fg'
                    : syncStatus === 'offline'
                      ? 'bg-amber-tint border-amber-border text-amber-fg'
                      : 'bg-danger-tint border-danger-border text-danger-fg'
              }`}
            >
              {syncStatus === 'synced'
                ? t('Cloud Tersinkron', 'Cloud Synced')
                : syncStatus === 'syncing'
                  ? t('Menyinkronkan...', 'Syncing...')
                  : syncStatus === 'offline'
                    ? 'Offline'
                    : t('Gangguan Sync', 'Sync Issue')}
            </span>
            {lastSyncedAt && (
              <p className="mt-1 text-[11px] font-mono text-muted tabular-nums">
                {t('Terakhir:', 'Last:')}{' '}
                {new Date(lastSyncedAt).toLocaleTimeString(locale, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-ink">
              {t('Isi Data Contoh Simulasi', 'Load Sample Simulation Data')}
            </p>
            <p className="text-xs text-muted">
              {t(
                'Opsional: muat contoh tugas, kalender, nilai semester, dan catatan realistis jika ingin menguji grafik dengan cepat.',
                'Optional: populate realistic sample tasks, calendar events, semester grades, and notes to explore charts quickly.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadSampleData}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap shrink-0"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{t('Isi Data Contoh', 'Load Sample Data')}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-ink">
              {t('Kosongkan Ruang Kerja', 'Clear Workspace')}
            </p>
            <p className="text-xs text-muted">
              {t(
                'Hapus seluruh tugas, agenda, nilai, dan catatan Anda di cloud agar kembali kosong dari awal.',
                'Delete all tasks, events, grades, and notes in your cloud workspace to start fresh.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClearAllData}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-danger-fg bg-danger-tint border border-danger-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('Kosongkan Semua Data', 'Clear All Data')}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
