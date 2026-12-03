import { useEffect, useMemo, useState } from 'react';
import { ChartConfiguration } from 'chart.js';
import {
  BarChart3,
  CheckCircle2,
  GraduationCap,
  Plus,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { ChartCanvas } from '../components/ui/ChartCanvas';
import { NumericInput } from '../components/ui/NumericInput';
import { PipuMascot } from '../components/brand/PipuMascot';
import {
  GRADE_LETTERS,
  GRADE_SCALE,
  GradeLetter,
  calculateCumulativeGpa,
  calculatePredictedGpa,
  calculateRequiredIpsForTarget,
  calculateWeeklyFocusBreakdown,
} from '../types/academic';
import { classifySmartReminderTier } from '../services/reminders';
import { validateCourseSksLocalized } from '../utils/i18n';

interface PlannedCourse {
  id: string;
  name: string;
  customName: boolean;
  defaultIndex: number;
  sksInput: string;
  gradeLetter: GradeLetter;
}

const DEFAULT_PLANNED_COURSES: PlannedCourse[] = [
  { id: 'plan-1', name: '', customName: false, defaultIndex: 1, sksInput: '3', gradeLetter: 'A' },
  { id: 'plan-2', name: '', customName: false, defaultIndex: 2, sksInput: '3', gradeLetter: 'A-' },
  { id: 'plan-3', name: '', customName: false, defaultIndex: 3, sksInput: '3', gradeLetter: 'B+' },
];

const EN_WEEKDAY_MAP: Record<string, string> = {
  Sen: 'Mon',
  Sel: 'Tue',
  Rab: 'Wed',
  Kam: 'Thu',
  Jum: 'Fri',
  Sab: 'Sat',
  Min: 'Sun',
};

export function InsightsPage() {
  const { user, semesters, tasks, focusStats, setActivePage } = useApp();
  const { resolvedTheme } = useTheme();
  const { language, t } = useLanguage();
  const isDark = resolvedTheme === 'dark';

  const gpaSummary = useMemo(() => calculateCumulativeGpa(semesters), [semesters]);
  const targetGpa = user?.targetGpa ?? 3.75;

  const [plannedCourses, setPlannedCourses] = useState<PlannedCourse[]>(DEFAULT_PLANNED_COURSES);

  useEffect(() => {
    setPlannedCourses(DEFAULT_PLANNED_COURSES);
  }, [user?.id]);

  const rowValidations = useMemo(
    () =>
      plannedCourses.map((course) => ({
        course,
        sksValidation: validateCourseSksLocalized(course.sksInput, language),
      })),
    [plannedCourses, language],
  );

  const validPlannedCourses = useMemo(
    () =>
      rowValidations
        .filter(
          (item): item is { course: PlannedCourse; sksValidation: { ok: true; value: number } } =>
            item.sksValidation.ok,
        )
        .map((item) => ({
          sks: item.sksValidation.value,
          gradeLetter: item.course.gradeLetter,
        })),
    [rowValidations],
  );

  const prediction = useMemo(
    () => calculatePredictedGpa(semesters, validPlannedCourses),
    [semesters, validPlannedCourses],
  );

  const requiredIps = useMemo(
    () =>
      prediction.plannedSks > 0
        ? calculateRequiredIpsForTarget(
            prediction.currentTotalSks,
            prediction.currentTotalPoints,
            prediction.plannedSks,
            targetGpa,
          )
        : null,
    [prediction, targetGpa],
  );

  const taskStats = useMemo(() => {
    const now = Date.now();
    const lead = user?.reminderLeadMinutes ?? 60;
    const total = tasks.length;
    const completed = tasks.filter((item) => item.status === 'Completed').length;
    const inProgress = tasks.filter((item) => item.status === 'In Progress').length;
    const todo = tasks.filter((item) => item.status === 'To Do').length;
    const overdue = tasks.filter(
      (item) => classifySmartReminderTier(item, now, lead) === 'overdue',
    ).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, todo, overdue, completionRate };
  }, [tasks, user?.reminderLeadMinutes]);

  const weeklyFocus = useMemo(
    () => calculateWeeklyFocusBreakdown(focusStats.sessions ?? []),
    [focusStats.sessions],
  );

  // 1. IPS & IPK Line Chart
  const ipsChartConfig = useMemo<ChartConfiguration<'line'>>(() => {
    const labels = gpaSummary.progression.map((p) => p.semesterName);
    const ipsData = gpaSummary.progression.map((p) => p.ips);
    const ipkData = gpaSummary.progression.map((p) => p.cumulativeIpk);

    const tickColor = isDark ? '#A8B1C6' : '#64748B';
    const gridColor = isDark ? '#2B354C' : '#E6EAF2';
    const ipkColor = '#42BFA9';
    const ipkFill = isDark ? 'rgba(66, 191, 169, 0.16)' : 'rgba(66, 191, 169, 0.20)';
    const ipsColor = isDark ? '#A88AF7' : '#7054DF';

    return {
      type: 'line',
      data: {
        labels: labels.length > 0 ? labels : [t('Belum ada data', 'No data yet')],
        datasets: [
          {
            label: t('IPS Semester', 'Semester GPA'),
            data: ipsData.length > 0 ? ipsData : [0],
            borderColor: ipsColor,
            backgroundColor: ipsColor,
            tension: 0.32,
            borderWidth: 2.5,
            pointRadius: 4,
          },
          {
            label: t('IPK Kumulatif', 'Cumulative GPA'),
            data: ipkData.length > 0 ? ipkData : [0],
            borderColor: ipkColor,
            backgroundColor: ipkFill,
            fill: true,
            tension: 0.32,
            borderWidth: 2.5,
            pointRadius: 4,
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
              usePointStyle: true,
              color: tickColor,
              font: { family: 'Plus Jakarta Sans', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: '#263248',
            titleColor: '#F8FAFC',
            bodyColor: '#E6EAF2',
            padding: 10,
            cornerRadius: 10,
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor } },
          y: {
            min: 0,
            max: 4,
            ticks: { stepSize: 0.5, color: tickColor, callback: (v) => Number(v).toFixed(2) },
            grid: { color: gridColor },
          },
        },
      },
    };
  }, [gpaSummary, isDark, t]);

  // 2. Weekly Focus Bar Chart
  const focusBarConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const tickColor = isDark ? '#A8B1C6' : '#64748B';
    const gridColor = isDark ? '#2B354C' : '#E6EAF2';

    return {
      type: 'bar',
      data: {
        labels: weeklyFocus.days.map((d) =>
          language === 'en' ? (EN_WEEKDAY_MAP[d.label] ?? d.label) : d.label,
        ),
        datasets: [
          {
            label: t('Menit Fokus', 'Focus Minutes'),
            data: weeklyFocus.days.map((d) => d.minutes),
            backgroundColor: isDark ? '#A88AF7' : '#7054DF',
            borderRadius: 8,
            barPercentage: 0.55,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#263248',
            titleColor: '#F8FAFC',
            bodyColor: '#A88AF7',
            padding: 10,
            cornerRadius: 10,
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickColor } },
          y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor } },
        },
      },
    };
  }, [weeklyFocus, isDark, language, t]);

  // 3. Task Completion Doughnut Chart
  const taskChartConfig = useMemo<ChartConfiguration<'doughnut'>>(() => {
    const hasData = taskStats.total > 0;
    const tickColor = isDark ? '#A8B1C6' : '#64748B';
    const emptyRing = isDark ? '#2B354C' : '#E6EAF2';

    return {
      type: 'doughnut',
      data: {
        labels: hasData
          ? [
              t('Selesai', 'Completed'),
              t('Sedang Dikerjakan', 'In Progress'),
              t('Belum Dikerjakan (Aktif)', 'To Do (Active)'),
              t('Terlambat', 'Overdue'),
            ]
          : [t('Belum Ada Tugas', 'No Tasks Yet')],
        datasets: [
          {
            data: hasData
              ? [
                  taskStats.completed,
                  taskStats.inProgress,
                  Math.max(0, taskStats.todo - taskStats.overdue),
                  taskStats.overdue,
                ]
              : [1],
            backgroundColor: hasData
              ? ['#42BFA9', '#7054DF', '#FFC75E', '#FF8277']
              : [emptyRing],
            borderColor: hasData ? (isDark ? '#1A2234' : '#FFFFFF') : undefined,
            borderWidth: hasData ? 2 : 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 10,
              usePointStyle: true,
              color: tickColor,
              font: { family: 'Plus Jakarta Sans', size: 11 },
            },
          },
          tooltip: {
            backgroundColor: '#263248',
            titleColor: '#F8FAFC',
            bodyColor: '#E6EAF2',
            padding: 10,
            cornerRadius: 10,
          },
        },
      },
    };
  }, [taskStats, isDark, t]);

  const addPlannedCourse = () => {
    setPlannedCourses((prev) => [
      ...prev,
      {
        id: `plan-${Date.now()}-${prev.length}`,
        name: '',
        customName: false,
        defaultIndex: prev.length + 1,
        sksInput: '3',
        gradeLetter: 'A-',
      },
    ]);
  };

  const getPlannedCourseDisplayName = (course: PlannedCourse) =>
    course.customName
      ? course.name
      : t(`Rencana Mata Kuliah ${course.defaultIndex}`, `Planned Course ${course.defaultIndex}`);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="relative overflow-hidden bg-surface border border-line rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs transition-colors">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-violet-brand/10 dark:bg-violet-brand/16 blur-2xl"
        />
        <div className="relative z-10 flex items-center gap-4">
          <div className="hidden sm:flex w-16 h-16 rounded-2xl bg-violet-tint border border-violet-border/75 items-center justify-center shrink-0">
            <PipuMascot mood="stats" size="sm" />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-ink">
              {t('Academic Insights', 'Academic Insights')}
            </h2>
            <p className="text-sm text-muted mt-0.5">
              {t(
                'Analisis perkembangan IPS, simulasi prediksi IPK, rasio penyelesaian tugas, dan rangkuman waktu belajar.',
                'Analyze semester GPA trends, simulate cumulative GPA projections, task completion ratios, and study time summaries.',
              )}
            </p>
          </div>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActivePage('gpa')}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-amber-fg bg-amber-tint border border-amber-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap"
          >
            {t('Kelola Nilai GPA', 'Manage GPA Grades')}
          </button>
          <button
            type="button"
            onClick={() => setActivePage('focus')}
            className="tasku-btn-primary min-h-[40px] px-4 py-2 text-xs shadow-xs"
          >
            {t('Buka Focus Mode', 'Open Focus Mode')}
          </button>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-teal-border/80 rounded-[20px] p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs font-bold text-teal-fg">
            <span>{t('IPK Saat Ini', 'Current GPA')}</span>
            <span className="w-7 h-7 rounded-lg bg-teal-tint text-teal-fg flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-ink tabular-nums">
            {gpaSummary.ipk.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {t('Target', 'Target')} {targetGpa.toFixed(2)} · {gpaSummary.totalSks}{' '}
            {t('SKS', 'Credits')}
          </p>
        </div>

        <div className="bg-surface border border-amber-border/80 rounded-[20px] p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs font-bold text-amber-fg">
            <span>{t('Prediksi IPK', 'Projected GPA')}</span>
            <span className="w-7 h-7 rounded-lg bg-amber-tint text-amber-fg flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-amber-fg tabular-nums">
            {prediction.projectedIpk.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            +{prediction.plannedSks}{' '}
            {t(
              `SKS simulasi (IPS ${prediction.plannedIps.toFixed(2)})`,
              `simulated credits (Term GPA ${prediction.plannedIps.toFixed(2)})`,
            )}
          </p>
        </div>

        <div className="bg-surface border border-sky-border/80 rounded-[20px] p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs font-bold text-sky-fg">
            <span>{t('Penyelesaian Tugas', 'Task Completion')}</span>
            <span className="w-7 h-7 rounded-lg bg-sky-tint text-sky-fg flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-sky-fg tabular-nums">
            {taskStats.completionRate}%
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {taskStats.completed}/{taskStats.total} {t('tuntas', 'done')} · {taskStats.overdue}{' '}
            {t('terlambat', 'overdue')}
          </p>
        </div>

        <div className="bg-surface border border-violet-border/80 rounded-[20px] p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs font-bold text-violet-fg">
            <span>{t('Belajar Minggu Ini', 'Weekly Study Time')}</span>
            <span className="w-7 h-7 rounded-lg bg-violet-tint text-violet-fg flex items-center justify-center">
              <Timer className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-ink tabular-nums">
            {weeklyFocus.totalWeekMinutes}{' '}
            <span className="text-sm font-normal">{t('mnt', 'min')}</span>
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {weeklyFocus.totalWeekSessions} {t('sesi minggu ini', 'sessions this week')} ·{' '}
            {t('Total', 'Total')} {focusStats.totalFocusMinutes} {t('mnt', 'min')}
          </p>
        </div>
      </section>

      {/* Row 1: IPS Progression + Weekly Focus Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-display font-bold text-ink">
                {t('Grafik Perkembangan IPS Setiap Semester', 'Semester GPA Progression Chart')}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t(
                  'Perbandingan IPS per semester dengan IPK kumulatif',
                  'Comparison of per-semester GPA against cumulative GPA',
                )}
              </p>
            </div>
            <BarChart3 className="w-4 h-4 text-violet-fg shrink-0" />
          </div>
          <ChartCanvas
            config={ipsChartConfig}
            heightClass="h-64"
            ariaLabel={t(
              'Grafik perkembangan IPS setiap semester',
              'Semester GPA progression chart',
            )}
          />
        </section>

        <section className="lg:col-span-5 tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-display font-bold text-ink">
              {t('Rangkuman Waktu Belajar Mingguan', 'Weekly Study Time Summary')}
            </h3>
            <p className="text-xs text-muted mt-0.5">
              {t(
                'Akumulasi menit sesi Focus Mode hari Senin hingga Minggu',
                'Accumulated Focus Mode minutes from Monday through Sunday',
              )}
            </p>
          </div>
          <ChartCanvas
            config={focusBarConfig}
            heightClass="h-64"
            ariaLabel={t(
              'Grafik waktu belajar Focus Mode minggu ini',
              'Weekly Focus Mode study time chart',
            )}
          />
        </section>
      </div>

      {/* Row 2: Interactive GPA Predictor + Task Completion Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 tasku-card rounded-[20px] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-ink">
                {t('Prediksi IPK Semester Berikutnya', 'Next Semester GPA Predictor')}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t(
                  'Masukkan estimasi SKS dan target nilai huruf untuk melihat proyeksi IPK kumulatif.',
                  'Enter estimated credits and target letter grades to preview your projected cumulative GPA.',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={addPlannedCourse}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border hover:brightness-95 rounded-xl whitespace-nowrap shrink-0 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Tambah Simulasi MK', 'Add Simulated Course')}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {rowValidations.map(({ course: item, sksValidation }, idx) => {
              const displayName = getPlannedCourseDisplayName(item);
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-2xl bg-surface-subtle border border-line space-y-1.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) =>
                        setPlannedCourses((prev) =>
                          prev.map((c) =>
                            c.id === item.id ? { ...c, name: e.target.value, customName: true } : c,
                          ),
                        )
                      }
                      aria-label={t(
                        `Nama mata kuliah simulasi ${idx + 1}`,
                        `Simulated course ${idx + 1} name`,
                      )}
                      className="tasku-input sm:col-span-6 min-h-[38px] px-3 py-1.5 text-xs"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <NumericInput
                        value={item.sksInput}
                        onValueChange={(next) =>
                          setPlannedCourses((prev) =>
                            prev.map((c) => (c.id === item.id ? { ...c, sksInput: next } : c)),
                          )
                        }
                        error={sksValidation.ok ? undefined : sksValidation.error}
                        hideErrorMessage
                        placeholder="3"
                        aria-label={t(
                          `SKS mata kuliah simulasi ${idx + 1}`,
                          `Simulated course ${idx + 1} credits`,
                        )}
                        className="min-h-[38px] px-2.5 py-1.5 text-xs"
                      />
                      <span className="text-[11px] text-muted shrink-0">
                        {t('SKS', 'Cr')}
                      </span>
                    </div>
                    <select
                      value={item.gradeLetter}
                      onChange={(e) =>
                        setPlannedCourses((prev) =>
                          prev.map((c) =>
                            c.id === item.id
                              ? { ...c, gradeLetter: e.target.value as GradeLetter }
                              : c,
                          ),
                        )
                      }
                      aria-label={t(
                        `Target nilai mata kuliah simulasi ${idx + 1}`,
                        `Simulated course ${idx + 1} target grade`,
                      )}
                      className="tasku-input sm:col-span-3 min-h-[38px] px-2.5 py-1.5 text-xs font-medium"
                    >
                      {GRADE_LETTERS.map((g) => (
                        <option key={g} value={g}>
                          {g} ({GRADE_SCALE[g].toFixed(2)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setPlannedCourses((prev) => prev.filter((c) => c.id !== item.id))
                      }
                      disabled={plannedCourses.length <= 1}
                      aria-label={t('Hapus simulasi mata kuliah', 'Remove simulated course')}
                      className="sm:col-span-1 min-h-[38px] flex items-center justify-center text-muted hover:text-danger-fg disabled:opacity-40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {!sksValidation.ok && (
                    <p role="alert" className="text-[11px] font-medium text-danger-fg px-0.5">
                      {displayName || t(`Mata kuliah ${idx + 1}`, `Course ${idx + 1}`)}:{' '}
                      {sksValidation.error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-muted">
              {t('Total SKS pasca-simulasi:', 'Projected total credits:')}{' '}
              <strong className="text-ink font-mono tabular-nums">
                {prediction.projectedTotalSks} {t('SKS', 'Credits')}
              </strong>
            </span>
            <span className="text-muted">
              {t('Untuk mencapai Target IPK', 'To reach Target GPA')}{' '}
              <strong className="font-mono text-ink">{targetGpa.toFixed(2)}</strong>{' '}
              {t('dengan', 'with')} {prediction.plannedSks}{' '}
              {t('SKS butuh minimal IPS:', 'credits, minimum term GPA needed:')}{' '}
              <strong
                className={`font-mono tabular-nums ${
                  requiredIps
                    ? requiredIps.achievable
                      ? 'text-teal-fg'
                      : 'text-danger-fg'
                    : 'text-muted'
                }`}
              >
                {requiredIps
                  ? requiredIps.achievable
                    ? requiredIps.requiredIps.toFixed(2)
                    : `${requiredIps.requiredIps.toFixed(2)} (> 4.00)`
                  : '-'}
              </strong>
            </span>
          </div>
        </section>

        <section className="lg:col-span-5 tasku-card rounded-[20px] p-5 sm:p-6 flex flex-col justify-between shadow-xs">
          <div>
            <h3 className="text-base font-display font-bold text-ink">
              {t('Statistik Penyelesaian Tugas', 'Task Completion Statistics')}
            </h3>
            <p className="text-xs text-muted mt-0.5 mb-4">
              {t(
                'Proporsi tugas tuntas, aktif, dan terlambat',
                'Share of completed, active, and overdue tasks',
              )}
            </p>
            <ChartCanvas
              config={taskChartConfig}
              heightClass="h-56"
              ariaLabel={t('Statistik penyelesaian tugas', 'Task completion statistics chart')}
            />
          </div>

          <div className="mt-4 pt-3 border-t border-line grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
            <div>
              <span className="text-muted block">{t('Tuntas', 'Done')}</span>
              <span className="font-mono font-bold text-teal-fg text-sm">
                {taskStats.completed}
              </span>
            </div>
            <div>
              <span className="text-muted block">{t('Aktif', 'Active')}</span>
              <span className="font-mono font-bold text-amber-fg text-sm">
                {taskStats.inProgress + Math.max(0, taskStats.todo - taskStats.overdue)}
              </span>
            </div>
            <div>
              <span className="text-muted block">{t('Terlambat', 'Overdue')}</span>
              <span className="font-mono font-bold text-coral-fg text-sm">{taskStats.overdue}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
