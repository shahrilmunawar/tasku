import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckSquare,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Moon,
  ShieldCheck,
  Sun,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { TaskuLogo } from '../components/brand/TaskuLogo';
import { PipuMascot } from '../components/brand/PipuMascot';
import { localizeAuthErrorCode } from '../utils/i18n';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onBackToLanding?: () => void;
}

export function AuthPage({ initialMode = 'login', onBackToLanding }: AuthPageProps) {
  const { login, register, loginWithGoogle, resetPassword } = useApp();
  const { language, toggleLanguage, t } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<AuthMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setSuggestGoogleFallback(false);
    setSuccess('');
  }, [initialMode]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [suggestGoogleFallback, setSuggestGoogleFallback] = useState(false);
  const [success, setSuccess] = useState('');

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setSuggestGoogleFallback(false);
    setSuccess('');
  };

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleGoogleSignIn = async () => {
    setError('');
    setSuggestGoogleFallback(false);
    setSuccess('');
    setGoogleSubmitting(true);
    try {
      const res = await loginWithGoogle();
      if (!res.ok) {
        setError(localizeAuthErrorCode(res.code, res.error, language));
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuggestGoogleFallback(false);
    setSuccess('');

    if (mode === 'reset') {
      if (!validateEmail(email)) {
        setError(
          t(
            'Masukkan alamat email terdaftar yang valid untuk reset password.',
            'Enter a valid registered email address to reset your password.',
          ),
        );
        return;
      }
      setSubmitting(true);
      try {
        const res = await resetPassword(email);
        if (!res.ok) {
          if (
            res.code === 'auth/operation-not-allowed' ||
            res.code === 'auth/configuration-not-found'
          ) {
            setSuggestGoogleFallback(true);
          }
          setError(localizeAuthErrorCode(res.code, res.error, language));
          return;
        }
        setSuccess(
          t(
            `Tautan reset password telah dikirim ke ${email.trim().toLowerCase()}. Periksa kotak masuk atau folder spam Anda.`,
            `A password reset link has been sent to ${email.trim().toLowerCase()}. Check your inbox or spam folder.`,
          ),
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError(t('Nama lengkap minimal 2 karakter.', 'Full name must be at least 2 characters.'));
        return;
      }
      if (!validateEmail(email)) {
        setError(t('Masukkan alamat email yang valid.', 'Please enter a valid email address.'));
        return;
      }
      if (password.length < 6) {
        setError(
          t('Password minimal terdiri dari 6 karakter.', 'Password must be at least 6 characters.'),
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(t('Konfirmasi password tidak cocok.', 'Password confirmation does not match.'));
        return;
      }

      setSubmitting(true);
      try {
        const res = await register(fullName, email, password, confirmPassword);
        if (!res.ok) {
          if (
            res.code === 'auth/operation-not-allowed' ||
            res.code === 'auth/configuration-not-found'
          ) {
            setSuggestGoogleFallback(true);
          }
          setError(localizeAuthErrorCode(res.code, res.error, language));
          return;
        }
        setSuccess(
          t(
            'Pendaftaran berhasil! Mengarahkan ke Dashboard...',
            'Registration successful! Redirecting to Dashboard...',
          ),
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!validateEmail(email)) {
      setError(t('Masukkan alamat email yang valid.', 'Please enter a valid email address.'));
      return;
    }
    if (!password) {
      setError(t('Password wajib diisi.', 'Password is required.'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok) {
        if (
          res.code === 'auth/operation-not-allowed' ||
          res.code === 'auth/configuration-not-found'
        ) {
          setSuggestGoogleFallback(true);
        }
        setError(localizeAuthErrorCode(res.code, res.error, language));
        return;
      }
      setSuccess(
        t(
          'Berhasil masuk! Membuka ruang kerja akademik Anda...',
          'Signed in! Opening your academic workspace...',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row transition-colors">
      {/* Left Brand Showcase */}
      <div className="relative overflow-hidden lg:w-[49%] bg-surface-subtle text-ink border-b lg:border-b-0 lg:border-r border-line p-7 sm:p-11 lg:p-14 flex flex-col justify-between transition-colors">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-20 w-72 h-72 rounded-full bg-violet-brand/14 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 -right-24 w-72 h-72 rounded-full bg-teal-brand/14 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-4">
            <TaskuLogo variant="horizontal" tone="auto" size="lg" showTagline />
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-violet-fg hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('Beranda', 'Home')}</span>
              </button>
            )}
          </div>

          <div className="mt-9 lg:mt-11 flex flex-col sm:flex-row sm:items-center gap-5 max-w-xl">
            <div className="w-24 h-24 rounded-3xl bg-surface border border-line flex items-center justify-center shadow-xs shrink-0">
              <PipuMascot
                mood="welcome"
                size="lg"
                label={t('PIPU menyambut Anda di TASKU+', 'PIPU welcomes you to TASKU+')}
              />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-ink leading-tight [text-wrap:balance]">
                {t(
                  'Ruang kerja kuliah yang modern, terarah, dan terorganisir.',
                  'A modern, focused, and organized workspace for your campus life.',
                )}
              </h1>
              <p className="mt-2.5 text-sm text-muted leading-relaxed">
                {t(
                  'Kelola tugas dan Smart Deadline, jadwal kuliah lintas perangkat, kalkulasi IPS/IPK otomatis, catatan materi, hingga Focus Mode bersama PIPU.',
                  'Manage tasks & Smart Deadlines, cross-device class schedules, automatic GPA calculations, lecture notes, and Focus Mode alongside PIPU.',
                )}
              </p>
            </div>
          </div>

          {/* 4 Colorful Playful Professional Bento Feature Cards */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl">
            <div className="p-4 rounded-2xl bg-surface border border-line hover:border-teal-border transition-colors shadow-2xs">
              <div className="w-9 h-9 rounded-xl bg-teal-tint text-teal-fg flex items-center justify-center">
                <CheckSquare className="w-5 h-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-ink">
                {t('My Tasks & Cloud Sync', 'My Tasks & Cloud Sync')}
              </h2>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                {t(
                  'Data tugas tersinkronisasi online ke akun Anda dan aman terisolasi antar perangkat.',
                  'Your tasks sync online to your account and stay strictly isolated across devices.',
                )}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-surface border border-line hover:border-coral-border transition-colors shadow-2xs">
              <div className="w-9 h-9 rounded-xl bg-coral-tint text-coral-fg flex items-center justify-center">
                <BellRing className="w-5 h-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-ink">Smart Deadline Reminder</h2>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                {t(
                  'Klasifikasi H-3, H-1, segera tiba, dan tugas terlambat dengan notifikasi browser aktif.',
                  'H-3, H-1, Due Soon, and Overdue deadline tiers with active browser notifications.',
                )}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-surface border border-line hover:border-amber-border transition-colors shadow-2xs">
              <div className="w-9 h-9 rounded-xl bg-amber-tint text-amber-fg flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-ink">
                {t('GPA Tracker & Prediksi', 'GPA Tracker & Forecast')}
              </h2>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                {t(
                  'Hitung IPS/IPK berbobot SKS, simulasi semester depan, dan pantau progres target IPK.',
                  'Credit-weighted semester and cumulative GPA, next-term simulation, and target tracking.',
                )}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-surface border border-line hover:border-violet-border transition-colors shadow-2xs">
              <div className="w-9 h-9 rounded-xl bg-violet-tint text-violet-fg flex items-center justify-center">
                <Timer className="w-5 h-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-ink">Academic Insights &amp; Focus</h2>
              <p className="mt-1 text-xs text-muted leading-relaxed">
                {t(
                  'Timer Pomodoro fungsional dengan statistik mingguan, kalender, dan catatan kuliah.',
                  'Pomodoro timer with weekly study analytics, academic calendar, and course notes.',
                )}
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 mt-9 text-xs font-medium text-muted flex items-center gap-2">
          <CalendarDays className="w-3.5 h-3.5 text-violet-fg" />
          <span>TASKU+ — Your Campus Life, Organized.</span>
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="relative flex-1 flex flex-col items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md flex items-center justify-between gap-2 mb-3">
          {onBackToLanding ? (
            <button
              type="button"
              onClick={onBackToLanding}
              className="tasku-btn-secondary min-h-[38px] px-3.5 py-2 text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('Kembali ke Beranda', 'Back to Home')}</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={t('Ubah bahasa ke English', 'Switch language to Indonesian')}
              className="tasku-btn-secondary min-h-[38px] px-3 py-2 text-xs font-mono font-bold"
            >
              {language.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === 'dark'
                  ? t('Ubah ke Mode Terang', 'Switch to Light Mode')
                  : t('Ubah ke Mode Gelap', 'Switch to Dark Mode')
              }
              className="tasku-btn-secondary min-h-[38px] px-3.5 py-2 text-xs font-semibold"
            >
              {resolvedTheme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-fg" />
                  <span className="hidden sm:inline">{t('Mode Terang', 'Light')}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-violet-fg" />
                  <span className="hidden sm:inline">{t('Mode Gelap', 'Dark')}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md">
          <div className="tasku-card rounded-[20px] shadow-xl shadow-violet-brand/5 dark:shadow-black/40 overflow-hidden">
            {/* Crisp TASKU+ Accent Top Bar */}
            <div className="h-1.5 w-full grid grid-cols-4">
              <div className="bg-violet-brand" />
              <div className="bg-teal-brand" />
              <div className="bg-amber-brand" />
              <div className="bg-coral-brand" />
            </div>

            <div className="p-6 sm:p-8">
              {mode !== 'reset' && (
                <>
                  {/* Primary Google OAuth Sign-In */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={googleSubmitting || submitting}
                    className="tasku-btn-secondary w-full min-h-[44px] py-2.5 px-4 font-semibold"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.78 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91z"
                      />
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.86 3c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-2.86 0-5.29-2.31-6.16-4.91H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                    </svg>
                    <span>
                      {googleSubmitting
                        ? t('Menghubungkan ke Google...', 'Connecting to Google...')
                        : t('Masuk dengan Google', 'Sign in with Google')}
                    </span>
                  </button>

                  <div className="my-5 flex items-center gap-3">
                    <div className="h-px flex-1 bg-line" />
                    <span className="text-xs text-muted">
                      {t('atau gunakan email', 'or use email')}
                    </span>
                    <div className="h-px flex-1 bg-line" />
                  </div>

                  {/* Segmented Login / Register Switch */}
                  <div className="grid grid-cols-2 gap-1 p-1 bg-surface-subtle border border-line rounded-xl mb-5">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className={`min-h-[38px] py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        mode === 'login'
                          ? 'bg-surface text-violet-fg border border-violet-border/80 shadow-2xs'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {t('Masuk', 'Sign In')}
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className={`min-h-[38px] py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        mode === 'register'
                          ? 'bg-surface text-violet-fg border border-violet-border/80 shadow-2xs'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {t('Daftar Akun', 'Create Account')}
                    </button>
                  </div>
                </>
              )}

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-fg hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t('Kembali ke halaman Masuk', 'Back to Sign In')}</span>
                </button>
              )}

              <div className="mb-5">
                <h2 className="text-xl font-display font-bold text-ink">
                  {mode === 'login'
                    ? t('Masuk ke TASKU+', 'Sign in to TASKU+')
                    : mode === 'register'
                      ? t('Buat Akun Mahasiswa', 'Create Student Account')
                      : t('Reset Password Akun', 'Reset Account Password')}
                </h2>
                <p className="text-sm text-muted mt-1">
                  {mode === 'login'
                    ? t(
                        'Lanjutkan mengelola jadwal, tugas, dan target IPK Anda.',
                        'Continue managing your schedule, tasks, and GPA targets.',
                      )
                    : mode === 'register'
                      ? t(
                          'Ruang kerja baru dimulai bersih dan tersinkronisasi online.',
                          'Your new workspace starts clean and syncs automatically to the cloud.',
                        )
                      : t(
                          'Masukkan email terdaftar Anda untuk menerima tautan pengaturan ulang kata sandi.',
                          'Enter your registered email address to receive a password reset link.',
                        )}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className={`mb-4 px-4 py-3 rounded-xl text-xs leading-relaxed border ${
                    suggestGoogleFallback
                      ? 'bg-amber-tint border-amber-border text-amber-fg space-y-2.5'
                      : 'bg-danger-tint border-danger-border font-medium text-danger-fg'
                  }`}
                >
                  <p className="font-semibold">
                    {suggestGoogleFallback
                      ? t(
                          'Login email sedang tidak tersedia untuk saat ini',
                          'Email sign-in is currently unavailable',
                        )
                      : error}
                  </p>
                  {suggestGoogleFallback && (
                    <>
                      <p>
                        {t(
                          'Anda dapat langsung masuk atau mendaftar dengan cepat menggunakan akun Google Anda.',
                          'You can sign in or register right away using your Google account.',
                        )}
                      </p>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={handleGoogleSignIn}
                          disabled={googleSubmitting}
                          className="tasku-btn-primary min-h-[34px] px-3 py-1.5 text-xs"
                        >
                          {googleSubmitting
                            ? t('Menghubungkan...', 'Connecting...')
                            : t('Masuk dengan Google Sekarang', 'Sign in with Google Now')}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="mb-4 px-4 py-3 rounded-xl bg-teal-tint border border-teal-border text-xs font-medium text-teal-fg"
                >
                  {success}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      {t('Nama Lengkap', 'Full Name')}
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t('Contoh: Nadia Pratama', 'Example: Nadia Pratama')}
                      className="tasku-input"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    {t('Email Kampus / Pribadi', 'Campus / Personal Email')}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.ac.id"
                    className="tasku-input"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-ink">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs font-semibold text-violet-fg hover:underline"
                        >
                          {t('Lupa password?', 'Forgot password?')}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'register'
                            ? t('Minimal 6 karakter', 'Minimum 6 characters')
                            : t('Masukkan password', 'Enter password')
                        }
                        className="tasku-input pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? t('Sembunyikan password', 'Hide password')
                            : t('Lihat password', 'Show password')
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      {t('Konfirmasi Password', 'Confirm Password')}
                    </label>
                    <div className="relative">
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={t('Ulangi password Anda', 'Re-enter your password')}
                        className="tasku-input pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? t('Sembunyikan konfirmasi', 'Hide confirmation')
                            : t('Lihat konfirmasi', 'Show confirmation')
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink transition-colors"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || googleSubmitting}
                  className="tasku-btn-primary w-full min-h-[44px] shadow-xs"
                >
                  {mode === 'reset' && <KeyRound className="w-4 h-4" />}
                  <span>
                    {submitting
                      ? t('Memproses...', 'Processing...')
                      : mode === 'login'
                        ? t('Masuk dengan Email', 'Sign in with Email')
                        : mode === 'register'
                          ? t('Daftar & Mulai', 'Register & Start')
                          : t('Kirim Tautan Reset Password', 'Send Reset Link')}
                  </span>
                  {mode !== 'reset' && <ArrowRight className="w-4 h-4" />}
                </button>
              </form>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 px-4 py-3.5 rounded-2xl bg-surface border border-line text-xs text-muted transition-colors">
            <ShieldCheck className="w-4 h-4 text-teal-fg shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-semibold text-ink">
                {t('Autentikasi Terproteksi:', 'Protected Authentication:')}
              </span>{' '}
              {t(
                'Sesi login dikelola melalui Firebase Authentication tanpa menyimpan password di browser. Setiap data akademik terisolasi khusus untuk pemilik akun.',
                'Login sessions are managed securely without storing passwords in your browser. Every user’s academic data stays strictly isolated.',
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
