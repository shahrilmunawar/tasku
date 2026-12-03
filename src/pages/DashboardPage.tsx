import { useMemo, useState } from 'react';
import { ChartConfiguration } from 'chart.js';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  ListTodo,
  MapPin,
  Plus,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { ChartCanvas } from '../components/ui/ChartCanvas';
import { Modal } from '../components/ui/Modal';
import { PipuMascot } from '../components/brand/PipuMascot';
import { parseDeadlineTimestamp } from '../services/reminders';
import {
  TaskStatus,
  calculateCumulativeGpa,
  calculateWeeklyFocusBreakdown,
  formatLocalDateISO,
} from '../types/academic';
import { formatDateLocalized, getDeadlineDisplayMetaLocalized } from '../utils/i18n';

export function DashboardPage() {
  const {
    user,
    tasks,
    events,
    semesters,
    focusStats,
    setActivePage,
    openTasksWithFilter,
    setIsQuickTaskOpen,
    updateTask,
    nowMs,
    notificationPermission,
    reminderEvaluation,
    requestRemindersPermission,
    sendTestReminderNotification,
  } = useApp();
  const { language, locale, t } = useLanguage();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [selectedKpiFilter, setSelectedKpiFilter] = useState<'All' | TaskStatus | null>(null);

  const todayISO = formatLocalDateISO(new Date(nowMs));
  const firstName = user?.fullName.split(' ')[0] ?? t('Mahasiswa', 'Student');
  const leadMinutes = user?.reminderLeadMinutes ?? 60;

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((item) => item.status === 'Completed').length;
    const inProgress = tasks.filter((item) => item.status === 'In Progress').length;
    const todo = tasks.filter((item) => item.status === 'To Do').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, todo, completionRate };
  }, [tasks]);

  const nearestDeadlines = useMemo(() => {
    return tasks
      .filter((item) => item.status !== 'Completed')
      .slice()
      .sort((a, b) => parseDeadlineTimestamp(a.deadline) - parseDeadlineTimestamp(b.deadline))
      .slice(0, 6);
  }, [tasks]);

  const todayClasses = useMemo(() => {
    return events
      .filter((e) => e.date === todayISO)
      .slice()
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [events, todayISO]);

  const gpaSummary = useMemo(() => calculateCumulativeGpa(semesters), [semesters]);
  const weeklyFocus = useMemo(
    () => calculateWeeklyFocusBreakdown(focusStats.sessions ?? []),
    [focusStats.sessions],
  );
  const targetGpa = user?.targetGpa ?? 3.8;
  const gpaProgressPercent = Math.min(100, Math.round((gpaSummary.ipk / 4.0) * 100));
  const gpaDelta = gpaSummary.ipk - targetGpa;

  const chartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const priorityGroups = ['High', 'Medium', 'Low'] as const;
    const completedByPriority = priorityGroups.map(
      (p) => tasks.filter((item) => item.priority === p && item.status === 'Completed').length,
    );
    const inProgressByPriority = priorityGroups.map(
      (p) => tasks.filter((item) => item.priority === p && item.status === 'In Progress').length,
    );
    const todoByPriority = priorityGroups.map(
      (p) => tasks.filter((item) => item.priority === p && item.status === 'To Do').length,
    );

    const tickColor = isDark ? '#A5B2C8' : '#5C6980';
    const gridColor = isDark ? '#2D344E' : '#E7E4F3';

    return {
      type: 'bar',
      data: {
        labels: ['High', 'Medium', 'Low'],
        datasets: [
          {
            label: t('Selesai', 'Completed'),
            data: completedByPriority,
            backgroundColor: '#42BFA9',
            borderRadius: 6,
            barPercentage: 0.62,
          },
          {
            label: t('Dikerjakan', 'In Progress'),
            data: inProgressByPriority,
            backgroundColor: '#7054DF',
            borderRadius: 6,
            barPercentage: 0.62,
          },
          {
            label: t('Belum', 'To Do'),
            data: todoByPriority,
            backgroundColor: '#FF8277',
            borderRadius: 6,
            barPercentage: 0.62,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'circle',
              color: tickColor,
              font: { family: 'Plus Jakarta Sans', size: 11 },
            },
          },
          tooltip: {
            backgroundColor: '#263248',
            titleColor: '#F4F6FB',
            bodyColor: '#E7E4F3',
            padding: 10,
            cornerRadius: 10,
          },
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'Plus Jakarta Sans', size: 11 } },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              color: tickColor,
              font: { family: 'JetBrains Mono', size: 11 },
            },
            grid: { color: gridColor },
          },
        },
      },
    };
  }, [tasks, isDark, t]);

  const todayFormatted = new Date(nowMs).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const kpiModalMeta = useMemo(() => {
    if (!selectedKpiFilter) return null;
    const filtered =
      selectedKpiFilter === 'All'
        ? tasks
        : tasks.filter((item) => item.status === selectedKpiFilter);
    const sorted = filtered
      .slice()
      .sort((a, b) => parseDeadlineTimestamp(a.deadline) - parseDeadlineTimestamp(b.deadline));

    const labelMap: Record<'All' | TaskStatus, { title: string; subtitle: string }> = {
      All: {
        title: t('Semua Tugas (Total Tugas)', 'All Tasks'),
        subtitle: t(
          'Daftar seluruh tugas perkuliahan yang Anda catat.',
          'Complete list of all academic tasks you have recorded.',
        ),
      },
      Completed: {
        title: t('Tugas Selesai', 'Completed Tasks'),
        subtitle: t(
          'Tugas yang telah berhasil Anda tuntaskan.',
          'Assignments you have successfully completed.',
        ),
      },
      'In Progress': {
        title: t('Tugas Sedang Dikerjakan', 'Tasks In Progress'),
        subtitle: t(
          'Tugas yang sedang aktif Anda kerjakan saat ini.',
          'Assignments currently in active progress.',
        ),
      },
      'To Do': {
        title: t('Tugas Belum Dikerjakan', 'To Do Tasks'),
        subtitle: t(
          'Tugas yang menunggu untuk segera dimulai.',
          'Assignments waiting to be started.',
        ),
      },
    };

    return {
      filter: selectedKpiFilter,
      tasks: sorted,
      ...labelMap[selectedKpiFilter],
    };
  }, [selectedKpiFilter, tasks, t]);

  return (
    <div className="space-y-6">
      {/* 1. Welcome Hero Bento & 4 Differentiated Bento KPI Cards */}
      <section className="space-y-4">
        <div className="relative overflow-hidden bg-surface text-ink border border-line rounded-[20px] p-5 sm:p-7 shadow-xs transition-colors">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 w-56 h-56 rounded-full bg-violet-brand/10 dark:bg-violet-brand/18 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-24 -bottom-16 w-48 h-48 rounded-full bg-teal-brand/10 dark:bg-teal-brand/12 blur-2xl"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <div className="hidden sm:flex w-20 h-20 rounded-2xl bg-violet-tint border border-violet-border/80 items-center justify-center shrink-0">
                <PipuMascot
                  mood="welcome"
                  size="md"
                  label={t('PIPU menyapa Anda', 'PIPU welcomes you')}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted">
                  {todayFormatted} · {user?.university}
                </p>
                <h2 className="mt-1 text-2xl sm:text-[26px] font-display font-extrabold text-ink tracking-tight [text-wrap:balance]">
                  {t(`Selamat datang kembali, ${firstName}`, `Welcome back, ${firstName}`)}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {language === 'en' ? (
                    <>
                      You have{' '}
                      <span className="font-bold text-violet-fg tabular-nums">
                        {stats.todo + stats.inProgress}
                      </span>{' '}
                      active tasks and{' '}
                      <span className="font-bold text-sky-fg tabular-nums">
                        {todayClasses.length}
                      </span>{' '}
                      classes/events scheduled today.
                    </>
                  ) : (
                    <>
                      Anda memiliki{' '}
                      <span className="font-bold text-violet-fg tabular-nums">
                        {stats.todo + stats.inProgress}
                      </span>{' '}
                      tugas aktif dan{' '}
                      <span className="font-bold text-sky-fg tabular-nums">
                        {todayClasses.length}
                      </span>{' '}
                      jadwal kuliah/agenda hari ini.
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Primary & Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActivePage('focus')}
                className="tasku-btn-secondary min-h-[44px] font-semibold"
              >
                <Timer className="w-4 h-4 text-teal-fg" />
                <span>{t('Mulai Focus Mode', 'Start Focus Mode')}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsQuickTaskOpen(true)}
                className="tasku-btn-primary min-h-[44px] shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>{t('Tambah Tugas Cepat', 'Quick Add Task')}</span>
              </button>
            </div>
          </div>

          {/* Quick Campus Shortcuts Strip */}
          <div className="relative z-10 mt-5 pt-4 border-t border-line flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted mr-1">
              {t('Akses Cepat:', 'Quick Links:')}
            </span>
            <button
              type="button"
              onClick={() => setActivePage('calendar')}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-tint text-sky-fg border border-sky-border/70 hover:brightness-95 transition-all whitespace-nowrap"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{t('Kalender', 'Calendar')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('gpa')}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-tint text-amber-fg border border-amber-border/70 hover:brightness-95 transition-all whitespace-nowrap"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{t('Cek IPK', 'GPA Tracker')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('notes')}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-teal-tint text-teal-fg border border-teal-border/70 hover:brightness-95 transition-all whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t('Catatan Kuliah', 'Course Notes')}</span>
            </button>
          </div>
        </div>

        {/* 4 Colorful Bento Task Status Cards */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setSelectedKpiFilter('All')}
            className="group text-left bg-surface border border-line hover:border-sky-border rounded-[20px] p-4 sm:p-5 transition-all hover:-translate-y-0.5 shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-dot"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-fg">
                {t('Total Tugas', 'Total Tasks')}
              </span>
              <span className="w-9 h-9 rounded-xl bg-sky-tint text-sky-fg flex items-center justify-center">
                <ListTodo className="w-4 h-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl sm:text-3xl font-display font-extrabold text-ink tabular-nums">
              {stats.total}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span className="truncate">{t('Lihat semua', 'View all')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-sky-fg shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedKpiFilter('Completed')}
            className="group text-left bg-surface border border-line hover:border-teal-border rounded-[20px] p-4 sm:p-5 transition-all hover:-translate-y-0.5 shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-dot"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-fg">
                {t('Tugas Selesai', 'Completed')}
              </span>
              <span className="w-9 h-9 rounded-xl bg-teal-tint text-teal-fg flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl sm:text-3xl font-display font-extrabold text-teal-fg tabular-nums">
              {stats.completed}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted tabular-nums">
              <span>
                {stats.completionRate}% {t('tuntas', 'done')}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-teal-fg shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedKpiFilter('In Progress')}
            className="group text-left bg-surface border border-line hover:border-violet-border rounded-[20px] p-4 sm:p-5 transition-all hover:-translate-y-0.5 shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-dot"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-violet-fg">
                {t('Sedang Dikerjakan', 'In Progress')}
              </span>
              <span className="w-9 h-9 rounded-xl bg-violet-tint text-violet-fg flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl sm:text-3xl font-display font-extrabold text-violet-fg tabular-nums">
              {stats.inProgress}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>{t('Dalam proses', 'Active work')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-violet-fg shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedKpiFilter('To Do')}
            className="group text-left bg-surface border border-line hover:border-coral-border rounded-[20px] p-4 sm:p-5 transition-all hover:-translate-y-0.5 shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-dot"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-coral-fg">
                {t('Belum Dikerjakan', 'To Do')}
              </span>
              <span className="w-9 h-9 rounded-xl bg-coral-tint text-coral-fg flex items-center justify-center">
                <CalendarClock className="w-4 h-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl sm:text-3xl font-display font-extrabold text-coral-fg tabular-nums">
              {stats.todo}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>{t('Menunggu dimulai', 'Queued')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-coral-fg shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      </section>

      {/* 2. Ringkasan Deadline Terdekat & Smart Reminder */}
      <section className="tasku-card rounded-[20px] p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-line">
          <div className="flex items-start gap-3">
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                reminderEvaluation.overdueTasks.length > 0
                  ? 'bg-danger-tint text-danger-fg'
                  : 'bg-amber-tint text-amber-fg'
              }`}
            >
              {reminderEvaluation.overdueTasks.length > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <BellRing className="w-5 h-5" />
              )}
            </span>
            <div>
              <h3 className="text-base font-display font-bold text-ink">
                {t(
                  'Tugas Hari Ini & Ringkasan Deadline Terdekat',
                  "Today's Tasks & Upcoming Deadlines",
                )}
              </h3>
              <p className="text-xs text-muted mt-0.5 tabular-nums">
                <span className="text-teal-fg font-semibold">
                  {reminderEvaluation.dueTodayTasks.length} {t('tugas hari ini', 'due today')}
                </span>{' '}
                ·{' '}
                <span className="text-danger-fg font-semibold">
                  {reminderEvaluation.overdueTasks.length} {t('terlambat', 'overdue')}
                </span>{' '}
                ·{' '}
                <span className="text-coral-fg font-semibold">
                  {reminderEvaluation.dueSoonTasks.length} {t('segera tiba', 'due soon')}
                </span>{' '}
                · {reminderEvaluation.h1Tasks.length} H-1 · {reminderEvaluation.h3Tasks.length} H-3
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={requestRemindersPermission}
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-amber-fg bg-amber-tint border border-amber-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap"
              >
                {t('Aktifkan Notifikasi', 'Enable Notifications')}
              </button>
            )}
            {notificationPermission === 'granted' && (
              <button
                type="button"
                onClick={sendTestReminderNotification}
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-teal-fg bg-teal-tint border border-teal-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap"
              >
                {t('Uji Notifikasi', 'Test Notification')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActivePage('profile')}
              className="tasku-btn-secondary min-h-[40px] px-3.5 py-2 text-xs font-semibold"
            >
              {t('Atur Pengingat', 'Reminder Settings')}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('tasks')}
              className="min-h-[40px] px-3 py-2 text-xs font-semibold text-violet-fg hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('Kelola Tugas', 'Manage Tasks')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {nearestDeadlines.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-line rounded-2xl flex flex-col items-center">
            <PipuMascot mood="deadline" size="sm" className="mb-2" />
            <p className="text-sm font-semibold text-ink">
              {t(
                'Semua tugas sudah selesai atau belum ada deadline aktif',
                'All tasks are completed or no active deadlines yet',
              )}
            </p>
            <p className="text-xs text-muted mt-1 max-w-md">
              {t(
                'Tambahkan tugas kuliah untuk mulai dipantau oleh Smart Deadline Reminder (H-3, H-1, & jatuh tempo).',
                'Add an assignment to let Smart Deadline Reminder track H-3, H-1, and due alerts.',
              )}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {nearestDeadlines.map((task) => {
              const meta = getDeadlineDisplayMetaLocalized(task, nowMs, leadMinutes, language);

              return (
                <div
                  key={task.id}
                  className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs font-bold ${meta.textColorClass}`}>
                        {meta.badgeLabel}
                      </span>
                      {meta.isDueToday && (
                        <span className="text-xs font-semibold text-coral-fg">
                          · {t('Jatuh tempo hari ini', 'Due today')}
                        </span>
                      )}
                      <span className="text-line-strong" aria-hidden="true">
                        ·
                      </span>
                      <p
                        className={`text-sm font-semibold truncate ${
                          meta.isOverdue ? 'text-danger-fg' : 'text-ink'
                        }`}
                      >
                        {task.title}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-muted truncate">
                      {task.course} · {t('Prioritas', 'Priority')} {task.priority} · Status {task.status}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-mono text-ink tabular-nums">
                        {formatDateLocalized(task.deadline, language, true)}
                      </p>
                      <p className={`text-[11px] font-medium ${meta.textColorClass}`}>
                        {meta.relativeText}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateTask(task.id, { status: 'Completed' })}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-teal-fg bg-teal-tint border border-teal-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap"
                    >
                      {t('Selesai', 'Done')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Main 2-Column Split: Jadwal Kuliah Hari Ini + Progres Akademik */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 tasku-card rounded-[20px] p-5 sm:p-6 flex flex-col shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-sky-tint text-sky-fg flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-base font-display font-bold text-ink">
                  {t('Jadwal Kuliah Hari Ini', "Today's Class Schedule")}
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  {t(
                    'Agenda kelas dan kegiatan akademik pada tanggal hari ini',
                    'Classes and campus events scheduled for today',
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('calendar')}
              className="text-xs font-semibold text-sky-fg hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{t('Buka Kalender', 'Open Calendar')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayClasses.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 border border-dashed border-line rounded-2xl">
              <PipuMascot mood="calendar" size="sm" className="mb-2" />
              <p className="text-sm font-semibold text-ink">
                {t('Tidak ada jadwal kuliah hari ini', 'No classes scheduled today')}
              </p>
              <p className="text-xs text-muted mt-1 max-w-xs">
                {t(
                  'Tambahkan jadwal kuliah mingguan atau agenda kampus Anda melalui Kalender Akademik.',
                  'Add your weekly classes or campus events via Academic Calendar.',
                )}
              </p>
              <button
                type="button"
                onClick={() => setActivePage('calendar')}
                className="mt-4 min-h-[40px] px-4 py-2 text-xs font-semibold text-sky-fg bg-sky-tint border border-sky-border rounded-xl hover:brightness-95 transition-all"
              >
                {t('Atur Jadwal di Kalender', 'Manage in Calendar')}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {todayClasses.map((evt) => {
                const categoryLabel =
                  evt.category === 'class'
                    ? t('Kuliah', 'Class')
                    : evt.category === 'deadline'
                      ? 'Deadline'
                      : t('Kegiatan', 'Event');
                const catColor =
                  evt.category === 'class'
                    ? 'text-sky-fg'
                    : evt.category === 'deadline'
                      ? 'text-coral-fg'
                      : 'text-violet-fg';

                return (
                  <div key={evt.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{evt.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                          <span className={`font-semibold ${catColor}`}>{categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {evt.startTime} – {evt.endTime}
                          </span>
                          {evt.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{evt.location}</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Academic Progress & Productivity */}
        <section className="lg:col-span-6 tasku-card rounded-[20px] p-5 sm:p-6 flex flex-col justify-between space-y-5 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-violet-tint text-violet-fg flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-display font-bold text-ink">
                    {t('Progres Akademik & Produktivitas', 'Academic Progress & Productivity')}
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    {t(
                      'IPK kumulatif, waktu fokus minggu ini, dan distribusi penyelesaian tugas',
                      'Cumulative GPA, weekly focus minutes, and task completion breakdown',
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('insights')}
                className="text-xs font-semibold text-violet-fg hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Insights</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-line">
              <div className="p-3 rounded-2xl bg-amber-tint border border-amber-border/75">
                <p className="text-[11px] font-semibold text-amber-fg">
                  {t('IPK Kumulatif', 'Cumulative GPA')}
                </p>
                <p className="mt-0.5 text-xl font-mono font-bold text-ink tabular-nums">
                  {gpaSummary.ipk.toFixed(2)}
                </p>
                <p
                  className={`text-[11px] font-medium tabular-nums ${
                    gpaDelta >= 0 ? 'text-teal-fg' : 'text-coral-fg'
                  }`}
                >
                  Target {targetGpa.toFixed(2)}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-violet-tint border border-violet-border/75">
                <p className="text-[11px] font-semibold text-violet-fg">
                  {t('Fokus Minggu Ini', 'Weekly Focus')}
                </p>
                <p className="mt-0.5 text-xl font-mono font-bold text-ink tabular-nums">
                  {weeklyFocus.totalWeekMinutes}m
                </p>
                <p className="text-[11px] text-muted tabular-nums">
                  {weeklyFocus.totalWeekSessions} {t('sesi selesai', 'sessions')}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-teal-tint border border-teal-border/75">
                <p className="text-[11px] font-semibold text-teal-fg">
                  {t('Tugas Tuntas', 'Completion')}
                </p>
                <p className="mt-0.5 text-xl font-mono font-bold text-teal-fg tabular-nums">
                  {stats.completionRate}%
                </p>
                <p className="text-[11px] text-muted tabular-nums">
                  {stats.completed}/{stats.total} {t('tugas', 'tasks')}
                </p>
              </div>
            </div>

            <div className="pt-4">
              <div className="flex items-center justify-between text-xs text-muted mb-1.5">
                <span>
                  {t('Capaian IPK terhadap skala 4.00', 'GPA progress toward 4.00 scale')}
                </span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {gpaSummary.totalSks} SKS · {semesters.length} {t('Semester', 'Semesters')}
                </span>
              </div>
              <div className="h-2.5 w-full bg-surface-subtle border border-line rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-brand via-sky-brand to-teal-brand rounded-full transition-all duration-300"
                  style={{ width: `${gpaProgressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <ChartCanvas
            config={chartConfig}
            heightClass="h-44"
            ariaLabel={t(
              'Grafik penyelesaian tugas berdasarkan prioritas',
              'Task completion chart by priority',
            )}
          />
        </section>
      </div>

      {/* Interactive Modal when clicking any of the 4 KPI Task Cards */}
      <Modal
        isOpen={Boolean(kpiModalMeta)}
        onClose={() => setSelectedKpiFilter(null)}
        title={kpiModalMeta?.title ?? t('Daftar Tugas', 'Task List')}
        subtitle={kpiModalMeta?.subtitle}
        maxWidthClass="max-w-2xl"
      >
        {kpiModalMeta && (
          <div className="space-y-4">
            {kpiModalMeta.tasks.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-line rounded-2xl flex flex-col items-center">
                <PipuMascot mood="cheer" size="sm" label={t('Belum ada tugas', 'No tasks yet')} />
                <p className="mt-3 text-sm font-semibold text-ink">
                  {t('Belum ada tugas pada kategori ini', 'No tasks in this category yet')}
                </p>
                <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
                  {t(
                    'Tambahkan tugas baru untuk mulai mengisi daftar ini dan memantau progres Anda.',
                    'Add a new task to populate this list and start tracking your progress.',
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKpiFilter(null);
                    setIsQuickTaskOpen(true);
                  }}
                  className="tasku-btn-primary mt-4 min-h-[38px] px-4 py-2 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Tambah Tugas Baru', 'Add New Task')}</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {kpiModalMeta.tasks.map((task) => {
                  const isCompleted = task.status === 'Completed';
                  const urgency = getDeadlineDisplayMetaLocalized(
                    task,
                    nowMs,
                    leadMinutes,
                    language,
                  );
                  const priorityColor =
                    task.priority === 'High'
                      ? 'text-danger-fg'
                      : task.priority === 'Medium'
                        ? 'text-amber-fg'
                        : 'text-muted';

                  return (
                    <div
                      key={task.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateTask(task.id, {
                              status: isCompleted ? 'To Do' : 'Completed',
                            })
                          }
                          aria-label={
                            isCompleted
                              ? t('Tandai belum selesai', 'Mark incomplete')
                              : t('Tandai tugas selesai', 'Mark completed')
                          }
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isCompleted
                              ? 'bg-teal-brand border-teal-border text-white'
                              : 'border-line-strong hover:border-violet-brand text-transparent bg-surface-elevated'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              isCompleted ? 'line-through text-muted' : 'text-ink'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                            <span>{task.course}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${priorityColor}`}>
                              {t('Prioritas', 'Priority')} {task.priority}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDateLocalized(task.deadline, language, true)}
                            </span>
                            {!isCompleted && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className={`font-semibold ${urgency.textColorClass}`}>
                                  {urgency.badgeLabel} ({urgency.relativeText})
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <select
                        aria-label={t(`Ubah status ${task.title}`, `Change status ${task.title}`)}
                        value={task.status}
                        onChange={(e) =>
                          updateTask(task.id, { status: e.target.value as TaskStatus })
                        }
                        className="tasku-input w-auto px-2.5 py-2 text-xs font-medium shrink-0 self-end sm:self-center"
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
              <span className="text-xs text-muted font-mono tabular-nums">
                {t(`Menampilkan ${kpiModalMeta.tasks.length} tugas`, `Showing ${kpiModalMeta.tasks.length} tasks`)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedKpiFilter(null)}
                  className="tasku-btn-secondary min-h-[38px] px-3.5 py-2 text-xs"
                >
                  {t('Tutup', 'Close')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = kpiModalMeta.filter;
                    setSelectedKpiFilter(null);
                    openTasksWithFilter(target);
                  }}
                  className="tasku-btn-primary min-h-[38px] px-3.5 py-2 text-xs"
                >
                  {t('Kelola di My Tasks', 'Open in My Tasks')}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
