import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Clock,
  FileText,
  GraduationCap,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Timer,
} from 'lucide-react';
import pipu3dImg from '../assets/images/pipu_3d_mascot_1796284129837.jpg';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { PipuMascot, PipuMood } from '../components/brand/PipuMascot';
import { TaskuLogo } from '../components/brand/TaskuLogo';

interface LandingPageProps {
  onStartFree: () => void;
  onSignIn: () => void;
}

type PreviewTab = 'tasks' | 'calendar' | 'gpa' | 'focus';

const PIPU_MOOD_SHOWCASE: Array<{
  mood: PipuMood;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
}> = [
  {
    mood: 'welcome',
    labelId: 'Welcome',
    labelEn: 'Welcome',
    descId: 'Menyambutmu setiap kali membuka Dashboard TASKU+.',
    descEn: 'Welcomes you warmly every time you open TASKU+.',
  },
  {
    mood: 'happy',
    labelId: 'Happy',
    labelEn: 'Happy',
    descId: 'Ekspresi ceria saat ritme kuliahmu berjalan rapi.',
    descEn: 'Cheerful look when your campus routine stays on track.',
  },
  {
    mood: 'cheer',
    labelId: 'Cheer',
    labelEn: 'Cheer',
    descId: 'Memberi semangat saat kamu mulai menyusun target baru.',
    descEn: 'Cheers you on whenever you set a new study goal.',
  },
  {
    mood: 'deadline',
    labelId: 'Deadline',
    labelEn: 'Deadline',
    descId: 'Mengingatkan H-3, H-1, dan tenggat yang segera tiba.',
    descEn: 'Alerts you at H-3, H-1, and when deadlines are due soon.',
  },
  {
    mood: 'calendar',
    labelId: 'Calendar',
    labelEn: 'Calendar',
    descId: 'Menjaga jadwal kelas mingguan dan agenda tetap sinkron.',
    descEn: 'Keeps weekly classes and campus events synchronized.',
  },
  {
    mood: 'stats',
    labelId: 'Insights',
    labelEn: 'Insights',
    descId: 'Membantumu membaca tren IPS dan progres belajar mingguan.',
    descEn: 'Helps track your GPA progression and weekly study trends.',
  },
  {
    mood: 'gpa',
    labelId: 'GPA',
    labelEn: 'GPA',
    descId: 'Mendampingi kalkulasi IPS/IPK dan simulasi target semester.',
    descEn: 'Guides credit-weighted GPA tracking and grade simulations.',
  },
  {
    mood: 'notes',
    labelId: 'Notes',
    labelEn: 'Notes',
    descId: 'Menjaga rangkuman materi per mata kuliah tetap terstruktur.',
    descEn: 'Keeps course summaries and lecture notes neatly organized.',
  },
  {
    mood: 'focus',
    labelId: 'Focus',
    labelEn: 'Focus',
    descId: 'Memasang headphone untuk sesi belajar Pomodoro 25 menit.',
    descEn: 'Puts on study headphones for distraction-free Pomodoro blocks.',
  },
  {
    mood: 'loading',
    labelId: 'Syncing',
    labelEn: 'Syncing',
    descId: 'Menyiapkan ruang kerja dan menyinkronkan data cloud.',
    descEn: 'Prepares your workspace and syncs your cloud records.',
  },
  {
    mood: 'error',
    labelId: 'Alert',
    labelEn: 'Alert',
    descId: 'Memberi tahu cepat jika koneksi terputus atau input perlu dicek.',
    descEn: 'Flags connection interruptions or input checks right away.',
  },
  {
    mood: 'success',
    labelId: 'Success',
    labelEn: 'Success',
    descId: 'Merayakan setiap tugas yang tuntas dan target yang tercapai.',
    descEn: 'Celebrates every finished task and milestone reached.',
  },
];

export function LandingPage({ onStartFree, onSignIn }: LandingPageProps) {
  const { language, setLanguage, t } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [previewTab, setPreviewTab] = useState<PreviewTab>('tasks');
  const [activeMood, setActiveMood] = useState<PipuMood>('welcome');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const selectedMoodMeta =
    PIPU_MOOD_SHOWCASE.find((item) => item.mood === activeMood) ?? PIPU_MOOD_SHOWCASE[0];

  const faqItems = [
    {
      q: t(
        'Apakah TASKU+ gratis digunakan oleh mahasiswa?',
        'Is TASKU+ free for university students?',
      ),
      a: t(
        'Ya. Seluruh modul inti TASKU+ — My Tasks, Smart Deadline, Academic Calendar, GPA Tracker, Academic Insights, Focus Mode, dan My Notes — dapat langsung digunakan secara gratis setelah masuk dengan Google atau email.',
        'Yes. All core TASKU+ modules — My Tasks, Smart Deadlines, Academic Calendar, GPA Tracker, Academic Insights, Focus Mode, and My Notes — are available for free as soon as you sign in with Google or email.',
      ),
    },
    {
      q: t(
        'Bagaimana cara kerja Smart Deadline Reminder (H-3, H-1, dan Jatuh Tempo)?',
        'How does Smart Deadline Reminder (H-3, H-1, and Due Soon) work?',
      ),
      a: t(
        'Setiap tugas aktif diklasifikasikan otomatis ke status Terjadwal, H-3, H-1, Segera Tiba, atau Terlambat. Jika izin notifikasi browser diaktifkan, TASKU+ mengirimkan peringatan tepat waktu saat aplikasi terbuka serta menyinkronkan jadwal pemeriksaan ke Service Worker.',
        'Every active task is automatically classified into Upcoming, H-3, H-1, Due Soon, or Overdue. When browser notifications are enabled, TASKU+ delivers timely reminders and syncs checks to the Service Worker.',
      ),
    },
    {
      q: t(
        'Apakah data tugas dan nilai IPK saya aman dan terpisah dari pengguna lain?',
        'Are my tasks and GPA records private and isolated from other students?',
      ),
      a: t(
        'Setiap akun baru dimulai dalam keadaan bersih dan seluruh dokumen tugas, jadwal, semester, catatan, serta sesi fokus disimpan di ruang cloud yang terisolasi per UID dengan aturan keamanan Firebase.',
        'Every new account starts clean, and all tasks, calendar events, semesters, notes, and focus sessions are stored under strict UID-isolated cloud security rules.',
      ),
    },
    {
      q: t(
        'Apakah TASKU+ bisa diakses di laptop dan HP dengan data yang sama?',
        'Can I access TASKU+ across laptop and phone with the same data?',
      ),
      a: t(
        'Ya. Cukup masuk menggunakan akun yang sama di perangkat mana pun, maka tugas, agenda kalender, nilai IPS/IPK, dan catatan Anda otomatis tersinkronisasi secara real-time.',
        'Yes. Sign in with the same account on any device and your tasks, schedules, GPA records, and lecture notes sync in real time.',
      ),
    },
    {
      q: t(
        'Apakah saya bisa mengganti bahasa atau tema terang/gelap kapan saja?',
        'Can I switch languages or light/dark theme anytime?',
      ),
      a: t(
        'Bisa. TASKU+ mendukung Bahasa Indonesia dan English secara penuh serta Light Mode dan Dark Mode yang preferensinya tersimpan otomatis di perangkat Anda.',
        'Yes. TASKU+ fully supports both Indonesian and English alongside Light and Dark themes, saved automatically in your browser.',
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink transition-colors">
      {/* 1. Navigation Bar — Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-surface/90 backdrop-blur-md border-b border-line transition-colors">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center shrink-0 focus:outline-none"
            aria-label="TASKU+"
          >
            <TaskuLogo variant="horizontal" size="sm" />
          </a>

          <nav
            aria-label={t('Navigasi halaman utama', 'Landing page navigation')}
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-muted"
          >
            <a
              href="#problem-solution"
              className="whitespace-nowrap hover:text-ink transition-colors"
            >
              {t('Masalah & Solusi', 'Why TASKU+')}
            </a>
            <a href="#features" className="whitespace-nowrap hover:text-ink transition-colors">
              {t('Fitur', 'Features')}
            </a>
            <a href="#meet-pipu" className="whitespace-nowrap hover:text-ink transition-colors">
              Meet PIPU
            </a>
            <a href="#how-it-works" className="whitespace-nowrap hover:text-ink transition-colors">
              {t('Cara Kerja', 'How It Works')}
            </a>
            <a href="#faq" className="whitespace-nowrap hover:text-ink transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="text-sm font-semibold text-muted hover:text-ink transition-colors whitespace-nowrap px-2 py-1"
            >
              {t('Masuk', 'Sign In')}
            </button>
            <button
              type="button"
              onClick={onStartFree}
              className="tasku-btn-primary !min-h-[40px] !px-4 !text-xs sm:!text-sm shadow-xs"
            >
              <span>{t('Mulai Gratis', 'Start Free')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 2. Hero Section */}
        <section className="relative overflow-hidden border-b border-line bg-surface-subtle/50">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-violet-brand/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-1/6 w-96 h-96 rounded-full bg-teal-brand/12 blur-3xl"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 lg:pt-12 lg:pb-24">
            {/* Compact Utility Row: Language Switch + Theme Switch + Tagline */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-8 border-b border-line/70">
              <p className="text-xs font-semibold text-muted tracking-wide">
                TASKU+ · Your Campus Life, Organized.
              </p>

              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center p-0.5 rounded-xl bg-surface border border-line"
                  role="group"
                  aria-label={t('Pilih bahasa', 'Select language')}
                >
                  <button
                    type="button"
                    onClick={() => setLanguage('id')}
                    aria-pressed={language === 'id'}
                    className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition-colors ${
                      language === 'id'
                        ? 'bg-primary-bg text-primary-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    aria-pressed={language === 'en'}
                    className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition-colors ${
                      language === 'en'
                        ? 'bg-primary-bg text-primary-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    EN
                  </button>
                </div>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={
                    resolvedTheme === 'dark'
                      ? t('Aktifkan mode terang', 'Switch to Light mode')
                      : t('Aktifkan mode gelap', 'Switch to Dark mode')
                  }
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-line bg-surface text-xs font-semibold text-ink hover:bg-surface-hover transition-colors"
                >
                  {resolvedTheme === 'dark' ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-fg" />
                      <span>{t('Terang', 'Light')}</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5 text-violet-fg" />
                      <span>{t('Gelap', 'Dark')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Hero Copy */}
              <div className="lg:col-span-6 space-y-6">
                <div className="flex items-center gap-3 text-xs font-semibold text-violet-fg">
                  <PipuMascot mood="welcome" size="xs" />
                  <span>
                    {t(
                      'Platform produktivitas akademik mahasiswa',
                      'Student academic productivity platform',
                    )}
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-display font-extrabold text-ink tracking-tight leading-[1.1] [text-wrap:balance]">
                  {t(
                    'Kuliah Lebih Teratur. Hidup Lebih Produktif.',
                    'Organize Your Campus Life. Study More Productively.',
                  )}
                </h1>

                <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
                  {t(
                    'Semua tugas, deadline, jadwal, dan target akademik dalam satu tempat.',
                    'All your tasks, deadlines, schedules, and academic targets in one place.',
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onStartFree}
                    className="tasku-btn-primary !min-h-[48px] !px-6 !text-sm sm:!text-base shadow-md shadow-violet-brand/20"
                  >
                    <span>
                      {t("Mulai Sekarang — It's Free!", "Get Started — It's Free!")}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onSignIn}
                    className="tasku-btn-secondary !min-h-[48px] !px-5"
                  >
                    {t('Sudah Punya Akun? Masuk', 'Already Registered? Sign In')}
                  </button>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-fg" />
                    {t('Google & Email Auth', 'Google & Email Auth')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BellRing className="w-4 h-4 text-coral-fg" />
                    {t('Smart Deadline H-3 & H-1', 'Smart H-3 & H-1 Alerts')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-amber-fg" />
                    {t('Kalkulator IPS/IPK SKS', 'Credit-Weighted GPA')}
                  </span>
                </div>
              </div>

              {/* Hero Live UI Preview of Actual TASKU+ Modules */}
              <div className="lg:col-span-6">
                <div className="tasku-card rounded-[24px] shadow-xl shadow-violet-brand/8 dark:shadow-black/40 overflow-hidden">
                  <div className="h-1.5 w-full grid grid-cols-4">
                    <div className="bg-violet-brand" />
                    <div className="bg-teal-brand" />
                    <div className="bg-amber-brand" />
                    <div className="bg-coral-brand" />
                  </div>

                  {/* Preview Window Header & Interactive Module Tabs */}
                  <div className="px-5 py-3.5 bg-surface-subtle border-b border-line flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PipuMascot mood={previewTab === 'tasks' ? 'deadline' : previewTab} size="xs" />
                      <span className="text-xs font-display font-bold text-ink">
                        TASKU+ Workspace
                      </span>
                    </div>

                    <div
                      role="tablist"
                      aria-label={t('Pratinjau modul TASKU+', 'TASKU+ module preview')}
                      className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-surface border border-line"
                    >
                      {(
                        [
                          { id: 'tasks', label: 'Tasks' },
                          { id: 'calendar', label: 'Calendar' },
                          { id: 'gpa', label: 'GPA' },
                          { id: 'focus', label: 'Focus' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={previewTab === tab.id}
                          onClick={() => setPreviewTab(tab.id)}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                            previewTab === tab.id
                              ? 'bg-violet-tint text-violet-fg border border-violet-border/80'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Module Body */}
                  <div className="p-5 sm:p-6 space-y-4">
                    {previewTab === 'tasks' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-ink">
                            {t('Ringkasan Smart Deadline', 'Smart Deadline Summary')}
                          </span>
                          <span className="font-mono text-muted tabular-nums">
                            {t('Contoh tampilan modul', 'Sample workspace preview')}
                          </span>
                        </div>
                        <div className="divide-y divide-line border border-line rounded-2xl bg-surface-subtle px-4">
                          <div className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-coral-fg">
                                {t('Segera Tiba · Hari ini', 'Due Soon · Today')}
                              </p>
                              <p className="text-sm font-semibold text-ink truncate">
                                {t('Laporan Praktikum Basis Data', 'Database Lab Report')}
                              </p>
                            </div>
                            <span className="text-xs font-mono text-muted shrink-0 tabular-nums">
                              23:59
                            </span>
                          </div>
                          <div className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-amber-fg">
                                {t('H-1 · 20 jam lagi', 'H-1 · 20h left')}
                              </p>
                              <p className="text-sm font-semibold text-ink truncate">
                                {t('Presentasi Rekayasa Perangkat Lunak', 'Software Engineering Deck')}
                              </p>
                            </div>
                            <span className="text-xs font-mono text-muted shrink-0 tabular-nums">
                              14:00
                            </span>
                          </div>
                          <div className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-teal-fg">
                                {t('Selesai', 'Completed')}
                              </p>
                              <p className="text-sm font-semibold text-muted line-through truncate">
                                {t('Ringkasan Jaringan Komputer', 'Computer Networks Summary')}
                              </p>
                            </div>
                            <CheckCircle2 className="w-4 h-4 text-teal-fg shrink-0" />
                          </div>
                        </div>
                      </div>
                    )}

                    {previewTab === 'calendar' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-ink">
                            {t('Agenda & Jadwal Kuliah', 'Class Schedule & Deadlines')}
                          </span>
                          <span className="text-sky-fg font-semibold">
                            {t('Bulanan · Mingguan · Harian', 'Month · Week · Day')}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 text-xs">
                          <div className="p-3 rounded-xl bg-sky-tint border border-sky-border/75">
                            <p className="font-bold text-sky-fg">{t('Kuliah', 'Class')}</p>
                            <p className="mt-1 font-semibold text-ink">Basis Data Lanjut</p>
                            <p className="mt-0.5 font-mono text-muted tabular-nums">08:00 – 10:30</p>
                          </div>
                          <div className="p-3 rounded-xl bg-coral-tint border border-coral-border/75">
                            <p className="font-bold text-coral-fg">Deadline</p>
                            <p className="mt-1 font-semibold text-ink">Tugas Algoritma</p>
                            <p className="mt-0.5 font-mono text-muted tabular-nums">23:59</p>
                          </div>
                          <div className="p-3 rounded-xl bg-violet-tint border border-violet-border/75">
                            <p className="font-bold text-violet-fg">{t('Kegiatan', 'Event')}</p>
                            <p className="mt-1 font-semibold text-ink">Asistensi Lab</p>
                            <p className="mt-0.5 font-mono text-muted tabular-nums">13:30 – 15:00</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {previewTab === 'gpa' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-ink">
                            {t('Pelacakan IPS & IPK Berbobot SKS', 'Credit-Weighted GPA Tracking')}
                          </span>
                          <span className="font-mono text-teal-fg font-bold tabular-nums">
                            Target 3.80
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="p-3 rounded-xl bg-teal-tint border border-teal-border/75">
                            <p className="text-[11px] font-bold text-teal-fg">
                              {t('IPK Kumulatif', 'Cumulative GPA')}
                            </p>
                            <p className="mt-1 text-xl font-mono font-bold text-ink tabular-nums">
                              3.78
                            </p>
                          </div>
                          <div className="p-3 rounded-xl bg-amber-tint border border-amber-border/75">
                            <p className="text-[11px] font-bold text-amber-fg">
                              {t('IPS Terakhir', 'Term GPA')}
                            </p>
                            <p className="mt-1 text-xl font-mono font-bold text-amber-fg tabular-nums">
                              3.86
                            </p>
                          </div>
                          <div className="p-3 rounded-xl bg-violet-tint border border-violet-border/75">
                            <p className="text-[11px] font-bold text-violet-fg">
                              {t('Simulasi Next', 'Projected GPA')}
                            </p>
                            <p className="mt-1 text-xl font-mono font-bold text-violet-fg tabular-nums">
                              3.82
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {previewTab === 'focus' && (
                      <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-violet-tint/70 border border-violet-border">
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-violet-fg">Pomodoro Focus Mode</p>
                          <p className="text-2xl font-mono font-bold text-ink tabular-nums">25:00</p>
                          <p className="text-xs text-muted">
                            {t(
                              'Focus 25m · Short Break 5m · Long Break 15m',
                              'Focus 25m · Short Break 5m · Long Break 15m',
                            )}
                          </p>
                        </div>
                        <PipuMascot mood="focus" size="md" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Problem & Solution */}
        <section id="problem-solution" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-coral-fg">
              {t('Masalah & Solusi', 'Problem & Solution')}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-display font-extrabold text-ink tracking-tight [text-wrap:balance]">
              {t(
                'Dari catatan kuliah yang tercecer ke ritme belajar yang terkendali.',
                'From scattered spreadsheets and missed deadlines to one calm campus flow.',
              )}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 sm:p-8 rounded-[20px] bg-coral-tint/55 border border-coral-border space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-display font-bold text-coral-fg">
                  {t('Tantangan Harian Mahasiswa', 'Common Student Pain Points')}
                </h3>
                <Clock className="w-5 h-5 text-coral-fg" />
              </div>
              <ul className="space-y-3 text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-coral-brand shrink-0" />
                  <span>
                    {t(
                      'Deadline tugas menumpuk dan baru disadari beberapa jam sebelum pengumpulan.',
                      'Assignments pile up and deadlines are discovered only hours before submission.',
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-coral-brand shrink-0" />
                  <span>
                    {t(
                      'Jadwal kuliah, rangkuman materi, dan catatan SKS/IPK terpisah di banyak aplikasi.',
                      'Class schedules, course notes, and GPA calculations live across disconnected apps.',
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-coral-brand shrink-0" />
                  <span>
                    {t(
                      'Sulit menjaga fokus belajar mandiri tanpa target waktu dan riwayat progres yang jelas.',
                      'Hard to stay consistent during self-study without structured timers and weekly history.',
                    )}
                  </span>
                </li>
              </ul>
            </div>

            <div className="p-6 sm:p-8 rounded-[20px] bg-teal-tint/55 border border-teal-border space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-display font-bold text-teal-fg">
                  {t('Pendekatan Terstruktur TASKU+', 'The TASKU+ Solution')}
                </h3>
                <CheckCircle2 className="w-5 h-5 text-teal-fg" />
              </div>
              <ul className="space-y-3 text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-teal-brand shrink-0" />
                  <span>
                    {t(
                      'Smart Deadline otomatis memetakan status H-3, H-1, Segera Tiba, dan Terlambat.',
                      'Smart Deadlines automatically classify tasks into H-3, H-1, Due Soon, and Overdue.',
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-teal-brand shrink-0" />
                  <span>
                    {t(
                      'Satu ruang cloud untuk tugas, kalender 3 tampilan, transkrip IPS/IPK, dan catatan kuliah.',
                      'One cloud-synced space for tasks, 3-view calendar, GPA tracker, and categorized notes.',
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-teal-brand shrink-0" />
                  <span>
                    {t(
                      'Focus Mode Pomodoro terhubung ke statistik belajar mingguan untuk menjaga konsistensi.',
                      'Built-in Pomodoro Focus Mode linked to weekly study analytics to keep momentum steady.',
                    )}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 4. Feature Showcase (6 Real Implemented Modules) */}
        <section id="features" className="py-16 lg:py-20 bg-surface-subtle/70 border-y border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-fg">
                {t('Fitur Lengkap', 'Core Workspace Modules')}
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-display font-extrabold text-ink tracking-tight [text-wrap:balance]">
                {t(
                  'Enam modul terintegrasi untuk seluruh siklus semester.',
                  'Six integrated modules built for your entire semester.',
                )}
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  icon: CheckSquare,
                  tint: 'bg-coral-tint text-coral-fg border-coral-border',
                  title: t('My Tasks & Smart Deadline', 'My Tasks & Smart Deadlines'),
                  meta: t('H-3 · H-1 · Lampiran Aman', 'H-3 · H-1 · Safe Links'),
                  desc: t(
                    'Filter status dan prioritas, pantau status deadline otomatis, simpan tautan referensi HTTPS, dan aktifkan pengingat browser.',
                    'Filter by status and priority, track automatic deadline tiers, attach safe HTTPS references, and enable browser alerts.',
                  ),
                },
                {
                  icon: CalendarDays,
                  tint: 'bg-sky-tint text-sky-fg border-sky-border',
                  title: t('Academic Calendar', 'Academic Calendar'),
                  meta: t('Bulanan · Mingguan · Harian', 'Month · Week · Day'),
                  desc: t(
                    'Sinkronisasi otomatis deadline tugas bersama jadwal kelas mingguan dan kegiatan kampus dalam tiga mode tampilan.',
                    'Automatically combines task deadlines with recurring class schedules and campus events across three views.',
                  ),
                },
                {
                  icon: GraduationCap,
                  tint: 'bg-amber-tint text-amber-fg border-amber-border',
                  title: t('GPA Tracker', 'GPA Tracker'),
                  meta: t('IPS · IPK · Target SKS', 'Term GPA · Cumulative · Target'),
                  desc: t(
                    'Catat mata kuliah per semester lengkap dengan bobot SKS dan nilai huruf, plus simulasi cepat proyeksi IPK.',
                    'Log courses per semester with SKS credit weights and letter grades, plus quick cumulative GPA forecasting.',
                  ),
                },
                {
                  icon: BarChart3,
                  tint: 'bg-violet-tint text-violet-fg border-violet-border',
                  title: t('Academic Insights', 'Academic Insights'),
                  meta: t('Grafik IPS · Simulasi MK', 'Trends · Grade Simulator'),
                  desc: t(
                    'Visualisasikan grafik tren IPS/IPK, rasio penyelesaian tugas, dan simulasi rencana mata kuliah semester depan.',
                    'Visualize IPS/IPK trend charts, task completion breakdown, and multi-course next-semester GPA simulations.',
                  ),
                },
                {
                  icon: Timer,
                  tint: 'bg-teal-tint text-teal-fg border-teal-border',
                  title: t('Pomodoro Focus Mode', 'Pomodoro Focus Mode'),
                  meta: t('25m Fokus · Layar Penuh', '25m Focus · Fullscreen'),
                  desc: t(
                    'Timer fokus 25/5/15 menit yang dapat ditautkan ke tugas tertentu dan otomatis menyimpan riwayat sesi ke cloud.',
                    '25/5/15-minute focus timer linkable to active tasks, saving completed study minutes directly to cloud history.',
                  ),
                },
                {
                  icon: FileText,
                  tint: 'bg-violet-tint text-violet-fg border-violet-border',
                  title: t('My Notes', 'My Notes'),
                  meta: t('Kategori · Pin Catatan', 'Categories · Pinned'),
                  desc: t(
                    'Kelompokkan ringkasan kuliah berdasarkan mata kuliah, sematkan catatan prioritas, dan cari materi dalam hitungan detik.',
                    'Organize study summaries by course category, pin priority notes to the top, and search across notes instantly.',
                  ),
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.title}
                    className="tasku-card rounded-[20px] p-6 flex flex-col justify-between shadow-2xs hover:border-violet-border transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${feat.tint}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span className="text-[11px] font-semibold text-muted">{feat.meta}</span>
                      </div>
                      <h3 className="mt-4 text-base font-display font-bold text-ink">
                        {feat.title}
                      </h3>
                      <p className="mt-2 text-sm text-muted leading-relaxed">{feat.desc}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Meet PIPU — 3D Studio Mascot + Interactive 12-Mood Explorer */}
        <section id="meet-pipu" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <div className="tasku-card rounded-[24px] p-5 bg-surface-subtle/60 shadow-sm">
                <div className="aspect-square w-full rounded-[18px] overflow-hidden bg-[#F7F4FF] dark:bg-dark-elevated flex items-center justify-center border border-line">
                  {!heroImgFailed ? (
                    <img
                      src={pipu3dImg}
                      alt={t(
                        'PIPU — Maskot Tas Punggung 3D Resmi TASKU+',
                        'PIPU — Official 3D Backpack Mascot of TASKU+',
                      )}
                      className="w-full h-full object-cover"
                      onError={() => setHeroImgFailed(true)}
                    />
                  ) : (
                    <PipuMascot mood={activeMood} size="lg" className="scale-150" />
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 text-xs">
                  <span className="font-bold text-ink">PIPU · 3D Campus Companion</span>
                  <span className="text-muted">Violet · Coral · Mint · Amber</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-violet-fg">
                  Meet PIPU
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-display font-extrabold text-ink tracking-tight [text-wrap:balance]">
                  {t(
                    'Kenalan dengan PIPU, maskot tas punggung 3D pendamping kuliahmu.',
                    'Meet PIPU, your 3D backpack study companion across every module.',
                  )}
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-muted leading-relaxed">
                  {t(
                    'Dengan tubuh ungu khas, saku depan coral, detail resleting mint, dan 12 ekspresi kontekstual, PIPU hadir memberi konteks jelas di Dashboard, Kalender, GPA Tracker, Notes, hingga Focus Mode.',
                    'Featuring a signature purple backpack body, coral front pocket, mint zipper details, and 12 expressive moods, PIPU brings clarity to every corner of TASKU+.',
                  )}
                </p>
              </div>

              {/* Interactive 12-Mood Explorer */}
              <div className="tasku-card rounded-[20px] p-5 space-y-4">
                <div className="flex items-center gap-4 pb-4 border-b border-line">
                  <div className="w-20 h-20 rounded-2xl bg-violet-tint border border-violet-border flex items-center justify-center shrink-0">
                    <PipuMascot
                      mood={activeMood}
                      size="md"
                      label={`PIPU mood ${selectedMoodMeta.labelEn}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-violet-fg flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {t('Mood Aktif:', 'Active Mood:')}{' '}
                        {language === 'en' ? selectedMoodMeta.labelEn : selectedMoodMeta.labelId}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-ink leading-relaxed">
                      {language === 'en' ? selectedMoodMeta.descEn : selectedMoodMeta.descId}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted mb-2.5">
                    {t(
                      'Coba 12 variasi ekspresi PIPU:',
                      'Try all 12 PIPU expressions:',
                    )}
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {PIPU_MOOD_SHOWCASE.map((item) => {
                      const isSelected = activeMood === item.mood;
                      return (
                        <button
                          key={item.mood}
                          type="button"
                          onClick={() => setActiveMood(item.mood)}
                          aria-pressed={isSelected}
                          className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            isSelected
                              ? 'bg-violet-tint text-violet-fg border-violet-border shadow-2xs'
                              : 'bg-surface-subtle text-muted border-line hover:text-ink hover:bg-surface-hover'
                          }`}
                        >
                          {language === 'en' ? item.labelEn : item.labelId}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. How It Works (3 Steps) */}
        <section id="how-it-works" className="py-16 lg:py-20 bg-surface-subtle/70 border-y border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-fg">
                {t('Cara Kerja', 'How It Works')}
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-display font-extrabold text-ink tracking-tight [text-wrap:balance]">
                {t(
                  'Mulai dalam kurang dari satu menit.',
                  'Get your semester organized in three simple steps.',
                )}
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  step: '01',
                  accent: 'text-violet-fg',
                  title: t('Masuk dengan Google atau Email', 'Sign in with Google or Email'),
                  desc: t(
                    'Buat akun mahasiswa dengan cepat. Ruang kerja Anda dimulai bersih dan aman terisolasi.',
                    'Create your student account in seconds. Your cloud workspace starts clean and strictly isolated.',
                  ),
                },
                {
                  step: '02',
                  accent: 'text-amber-fg',
                  title: t(
                    'Tambahkan Tugas, Jadwal & Mata Kuliah',
                    'Add Tasks, Classes & Courses',
                  ),
                  desc: t(
                    'Masukkan deadline tugas, jadwal kuliah mingguan, serta daftar mata kuliah dan SKS per semester.',
                    'Enter assignment deadlines, weekly class timetables, and semester courses with SKS credits.',
                  ),
                },
                {
                  step: '03',
                  accent: 'text-teal-fg',
                  title: t(
                    'Pantau Deadline, Focus Mode & IPK',
                    'Track Deadlines, Focus & GPA',
                  ),
                  desc: t(
                    'Terima pengingat H-3 & H-1, kerjakan tugas lewat timer Pomodoro, dan lihat proyeksi IPK secara real-time.',
                    'Receive H-3 & H-1 alerts, complete study blocks with Pomodoro Focus Mode, and track live GPA projections.',
                  ),
                },
              ].map((item) => (
                <div key={item.step} className="tasku-card rounded-[20px] p-6 space-y-3 shadow-2xs">
                  <span className={`text-2xl font-mono font-bold tabular-nums ${item.accent}`}>
                    {item.step}
                  </span>
                  <h3 className="text-base font-display font-bold text-ink">{item.title}</h3>
                  <p className="text-sm text-muted leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Free Access CTA */}
        <section className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[24px] border border-violet-border bg-violet-tint/75 dark:bg-violet-tint p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-sm">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-fg">
                {t('Akses Gratis untuk Mahasiswa', 'Free Student Access')}
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-ink tracking-tight [text-wrap:balance]">
                {t(
                  'Siap merapikan semester ini bersama TASKU+ dan PIPU?',
                  'Ready to organize this semester with TASKU+ and PIPU?',
                )}
              </h2>
              <p className="text-sm sm:text-base text-muted leading-relaxed">
                {t(
                  'Tidak perlu langganan rumit. Masuk sekarang untuk menyinkronkan tugas, jadwal, catatan, dan target IPK Anda di seluruh perangkat.',
                  'No complicated tiers. Sign in now to sync your assignments, calendar, lecture notes, and GPA goals across all your devices.',
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onStartFree}
                className="tasku-btn-primary !min-h-[48px] !px-6 shadow-md shadow-violet-brand/20"
              >
                <span>{t("Mulai Sekarang — It's Free!", "Get Started — It's Free!")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* 8. FAQ */}
        <section id="faq" className="pb-16 lg:pb-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-fg">FAQ</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-display font-extrabold text-ink tracking-tight">
              {t('Pertanyaan yang Sering Diajukan', 'Frequently Asked Questions')}
            </h2>
          </div>

          <div className="space-y-3">
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              const panelId = `faq-panel-${idx}`;
              return (
                <div
                  key={item.q}
                  className="tasku-card rounded-[18px] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full min-h-[56px] px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-surface-subtle/60 transition-colors"
                  >
                    <span className="text-sm sm:text-base font-display font-bold text-ink">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-violet-fg' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      className="px-5 pb-4 pt-1 text-sm text-muted leading-relaxed border-t border-line/60"
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* 9. Footer */}
      <footer className="border-t border-line bg-surface transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2.5 max-w-sm">
            <TaskuLogo variant="horizontal" size="sm" showTagline />
            <p className="text-xs text-muted leading-relaxed flex items-start gap-2 pt-1">
              <Lock className="w-3.5 h-3.5 text-teal-fg shrink-0 mt-0.5" />
              <span>
                {t(
                  'Data akademik Anda terisolasi per akun dengan aturan keamanan cloud.',
                  'Your academic data stays private and strictly isolated per account.',
                )}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-muted">
            <a href="#problem-solution" className="hover:text-ink transition-colors">
              {t('Masalah & Solusi', 'Why TASKU+')}
            </a>
            <a href="#features" className="hover:text-ink transition-colors">
              {t('Fitur', 'Features')}
            </a>
            <a href="#meet-pipu" className="hover:text-ink transition-colors">
              Meet PIPU
            </a>
            <a href="#faq" className="hover:text-ink transition-colors">
              FAQ
            </a>
            <button
              type="button"
              onClick={onSignIn}
              className="text-violet-fg hover:underline"
            >
              {t('Masuk', 'Sign In')}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center p-0.5 rounded-xl bg-surface-subtle border border-line"
              role="group"
              aria-label={t('Pilih bahasa footer', 'Footer language switcher')}
            >
              <button
                type="button"
                onClick={() => setLanguage('id')}
                aria-pressed={language === 'id'}
                className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition-colors ${
                  language === 'id'
                    ? 'bg-primary-bg text-primary-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition-colors ${
                  language === 'en'
                    ? 'bg-primary-bg text-primary-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('Ganti tema warna', 'Toggle color theme')}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-line bg-surface-subtle text-xs font-semibold text-ink hover:bg-surface-hover transition-colors"
            >
              {resolvedTheme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-fg" />
                  <span>{t('Terang', 'Light')}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-violet-fg" />
                  <span>{t('Gelap', 'Dark')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
