import React, { useEffect, useMemo, useState } from 'react';
import { ChartConfiguration } from 'chart.js';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  GraduationCap,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { ChartCanvas } from '../components/ui/ChartCanvas';
import { Modal } from '../components/ui/Modal';
import { NumericInput } from '../components/ui/NumericInput';
import { PipuMascot } from '../components/brand/PipuMascot';
import {
  CourseGrade,
  GRADE_LETTERS,
  GRADE_SCALE,
  GradeLetter,
  calculateCumulativeGpa,
  calculatePredictedGpa,
  calculateRequiredIpsForTarget,
  calculateSemesterSummary,
} from '../types/academic';
import {
  validateCourseSksLocalized,
  validateSimulatedSemesterSksLocalized,
} from '../utils/i18n';

export function GpaPage() {
  const {
    user,
    semesters,
    setActivePage,
    addSemester,
    deleteSemester,
    addCourseToSemester,
    updateCourseInSemester,
    deleteCourseFromSemester,
    requestConfirm,
  } = useApp();
  const { language, t } = useLanguage();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const sortedSemesters = useMemo(
    () => [...semesters].sort((a, b) => a.order - b.order),
    [semesters],
  );

  const [selectedSemesterId, setSelectedSemesterId] = useState<string>(
    () => sortedSemesters[sortedSemesters.length - 1]?.id ?? '',
  );

  useEffect(() => {
    if (sortedSemesters.length === 0) {
      setSelectedSemesterId('');
      return;
    }
    const stillExists = sortedSemesters.some((s) => s.id === selectedSemesterId);
    if (!stillExists) {
      setSelectedSemesterId(sortedSemesters[sortedSemesters.length - 1].id);
    }
  }, [sortedSemesters, selectedSemesterId]);

  const activeSemester =
    sortedSemesters.find((s) => s.id === selectedSemesterId) ?? sortedSemesters[0] ?? null;

  const gpaSummary = useMemo(() => calculateCumulativeGpa(sortedSemesters), [sortedSemesters]);
  const activeSummary = useMemo(
    () => calculateSemesterSummary(activeSemester?.courses ?? []),
    [activeSemester],
  );

  const cumulativePoints = useMemo(() => {
    return sortedSemesters.reduce(
      (sum, sem) => sum + calculateSemesterSummary(sem.courses).totalPoints,
      0,
    );
  }, [sortedSemesters]);

  const [simSksInput, setSimSksInput] = useState<string>('18');
  const [simGrade, setSimGrade] = useState<GradeLetter>('A-');
  const simSksValidation = useMemo(
    () => validateSimulatedSemesterSksLocalized(simSksInput, language),
    [simSksInput, language],
  );
  const quickPrediction = useMemo(
    () =>
      simSksValidation.ok
        ? calculatePredictedGpa(sortedSemesters, [
            { sks: simSksValidation.value, gradeLetter: simGrade },
          ])
        : null,
    [sortedSemesters, simSksValidation, simGrade],
  );

  const [semModalOpen, setSemModalOpen] = useState(false);
  const [newSemName, setNewSemName] = useState('');
  const [semError, setSemError] = useState('');
  const [savingSem, setSavingSem] = useState(false);

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseGrade | null>(null);
  const [courseName, setCourseName] = useState('');
  const [courseSksInput, setCourseSksInput] = useState<string>('3');
  const [courseSksError, setCourseSksError] = useState<string | undefined>(undefined);
  const [courseGrade, setCourseGrade] = useState<GradeLetter>('A');
  const [courseError, setCourseError] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  useEffect(() => {
    setSimSksInput('18');
    setCourseModalOpen(false);
    setSemModalOpen(false);
  }, [user?.id]);

  const chartConfig = useMemo<ChartConfiguration<'line'>>(() => {
    const labels = gpaSummary.progression.map((p) => p.semesterName);
    const ipsData = gpaSummary.progression.map((p) => p.ips);
    const ipkData = gpaSummary.progression.map((p) => p.cumulativeIpk);

    const tickColor = isDark ? '#A5B2C8' : '#5C6980';
    const gridColor = isDark ? '#2D344E' : '#E7E4F3';
    const ipkColor = '#42BFA9';
    const ipkFill = isDark ? 'rgba(66, 191, 169, 0.16)' : 'rgba(66, 191, 169, 0.20)';
    const ipsColor = isDark ? '#A88AF7' : '#7054DF';

    return {
      type: 'line',
      data: {
        labels: labels.length > 0 ? labels : [t('Belum ada data', 'No data yet')],
        datasets: [
          {
            label: t('IPS Semester', 'Semester GPA (IPS)'),
            data: ipsData.length > 0 ? ipsData : [0],
            borderColor: ipsColor,
            backgroundColor: ipsColor,
            tension: 0.32,
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
          },
          {
            label: t('IPK Kumulatif', 'Cumulative GPA (IPK)'),
            data: ipkData.length > 0 ? ipkData : [0],
            borderColor: ipkColor,
            backgroundColor: ipkFill,
            fill: true,
            tension: 0.32,
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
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
              font: { family: 'Plus Jakarta Sans', size: 12 },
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
            grid: { display: false },
            ticks: { color: tickColor, font: { family: 'Plus Jakarta Sans', size: 12 } },
          },
          y: {
            min: 0,
            max: 4.0,
            ticks: {
              stepSize: 0.5,
              color: tickColor,
              font: { family: 'JetBrains Mono', size: 11 },
              callback: (v) => Number(v).toFixed(2),
            },
            grid: { color: gridColor },
          },
        },
      },
    };
  }, [gpaSummary, isDark, t]);

  const handleOpenCreateSemester = () => {
    setNewSemName(`Semester ${sortedSemesters.length + 1}`);
    setSemError('');
    setSemModalOpen(true);
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setSemError('');
    if (!newSemName.trim()) {
      setSemError(t('Nama semester wajib diisi.', 'Semester name is required.'));
      return;
    }
    setSavingSem(true);
    try {
      const res = await addSemester(newSemName);
      if (!res.ok) {
        setSemError(res.error ?? t('Gagal menambahkan semester.', 'Failed to add semester.'));
        return;
      }
      if (res.semester) {
        setSelectedSemesterId(res.semester.id);
      }
      setSemModalOpen(false);
    } finally {
      setSavingSem(false);
    }
  };

  const handleDeleteSemester = () => {
    if (!activeSemester) return;
    requestConfirm({
      title: t(`Hapus ${activeSemester.name}?`, `Delete ${activeSemester.name}?`),
      message: t(
        `Seluruh mata kuliah dan nilai di dalam ${activeSemester.name} akan dihapus dan IPK akan dihitung ulang.`,
        `All courses and grades inside ${activeSemester.name} will be deleted and your GPA will recalculate.`,
      ),
      confirmLabel: t('Hapus Semester', 'Delete Semester'),
      tone: 'danger',
      onConfirm: () => deleteSemester(activeSemester.id),
    });
  };

  const openAddCourse = () => {
    setEditingCourse(null);
    setCourseName('');
    setCourseSksInput('3');
    setCourseSksError(undefined);
    setCourseGrade('A');
    setCourseError('');
    setCourseModalOpen(true);
  };

  const openEditCourse = (course: CourseGrade) => {
    setEditingCourse(course);
    setCourseName(course.name);
    setCourseSksInput(String(course.sks));
    setCourseSksError(undefined);
    setCourseGrade(course.gradeLetter);
    setCourseError('');
    setCourseModalOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourseError('');
    setCourseSksError(undefined);
    if (!activeSemester) return;
    if (!courseName.trim()) {
      setCourseError(t('Nama mata kuliah wajib diisi.', 'Course name is required.'));
      return;
    }

    const sksValidation = validateCourseSksLocalized(courseSksInput, language);
    if (!sksValidation.ok) {
      setCourseSksError(sksValidation.error);
      setCourseError(sksValidation.error);
      return;
    }

    setSavingCourse(true);
    try {
      const res = editingCourse
        ? await updateCourseInSemester(activeSemester.id, editingCourse.id, {
            name: courseName.trim(),
            sks: sksValidation.value,
            gradeLetter: courseGrade,
          })
        : await addCourseToSemester(activeSemester.id, {
            name: courseName.trim(),
            sks: sksValidation.value,
            gradeLetter: courseGrade,
          });

      if (!res.ok) {
        setCourseError(res.error ?? t('Gagal menyimpan mata kuliah.', 'Failed to save course.'));
        return;
      }
      setCourseModalOpen(false);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = (course: CourseGrade) => {
    if (!activeSemester) return;
    requestConfirm({
      title: t('Hapus Mata Kuliah?', 'Delete Course?'),
      message: t(
        `Mata kuliah "${course.name}" (${course.sks} SKS · Nilai ${course.gradeLetter}) akan dihapus dari ${activeSemester.name}.`,
        `Course "${course.name}" (${course.sks} SKS · Grade ${course.gradeLetter}) will be removed from ${activeSemester.name}.`,
      ),
      confirmLabel: t('Hapus', 'Delete'),
      tone: 'danger',
      onConfirm: () => deleteCourseFromSemester(activeSemester.id, course.id),
    });
  };

  const targetGpa = user?.targetGpa ?? 3.8;
  const gpaDelta = gpaSummary.ipk - targetGpa;
  const requiredIps = useMemo(
    () =>
      simSksValidation.ok
        ? calculateRequiredIpsForTarget(
            gpaSummary.totalSks,
            cumulativePoints,
            simSksValidation.value,
            targetGpa,
          )
        : null,
    [gpaSummary.totalSks, cumulativePoints, simSksValidation, targetGpa],
  );
  const courseSksPreview = useMemo(
    () => validateCourseSksLocalized(courseSksInput, language),
    [courseSksInput, language],
  );

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-teal-border/80 rounded-[20px] p-4 sm:p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-teal-fg">
              {t('IPK Kumulatif', 'Cumulative GPA')}
            </span>
            <span className="w-8 h-8 rounded-xl bg-teal-tint text-teal-fg border border-teal-border/70 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-ink tabular-nums">
            {gpaSummary.ipk.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {cumulativePoints.toFixed(2)} {t('mutu', 'pts')} ÷ {gpaSummary.totalSks} SKS
          </p>
        </div>

        <div className="bg-surface border border-amber-border/80 rounded-[20px] p-4 sm:p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-fg truncate">
              IPS ({activeSemester?.name ?? '-'})
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-tint text-amber-fg border border-amber-border/70 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-amber-fg tabular-nums">
            {activeSummary.ips.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {activeSummary.totalPoints.toFixed(2)} {t('mutu', 'pts')} ÷ {activeSummary.totalSks} SKS
          </p>
        </div>

        <div className="bg-surface border border-sky-border/80 rounded-[20px] p-4 sm:p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-fg">
              {t('Total SKS Tercatat', 'Total Credits')}
            </span>
            <span className="w-8 h-8 rounded-xl bg-sky-tint text-sky-fg border border-sky-border/70 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-ink tabular-nums">
            {gpaSummary.totalSks}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {t(
              `Dari ${sortedSemesters.length} semester terdaftar`,
              `Across ${sortedSemesters.length} semesters`,
            )}
          </p>
        </div>

        <div className="bg-surface border border-violet-border/80 rounded-[20px] p-4 sm:p-5 shadow-xs transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-violet-fg">Target IPK</span>
            <span className="w-8 h-8 rounded-xl bg-violet-tint text-violet-fg border border-violet-border/70 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-mono font-bold text-ink tabular-nums">
            {targetGpa.toFixed(2)}
          </p>
          <p
            className={`mt-1 text-xs font-semibold tabular-nums ${
              gpaDelta >= 0 ? 'text-teal-fg' : 'text-coral-fg'
            }`}
          >
            {gpaDelta >= 0
              ? t(
                  `Melampaui target (+${gpaDelta.toFixed(2)})`,
                  `Above target (+${gpaDelta.toFixed(2)})`,
                )
              : t(
                  `Selisih ${gpaDelta.toFixed(2)} dari target`,
                  `${gpaDelta.toFixed(2)} vs target`,
                )}
          </p>
        </div>
      </section>

      {/* Formula Detail & Quick IPK Simulator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 tasku-card rounded-[20px] p-5 sm:p-6 space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-amber-fg" />
            <h3 className="text-base font-display font-bold text-ink">
              {t('Detail Rumus Perhitungan IPS & IPK', 'Term & Cumulative GPA Formula')}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-teal-tint border border-teal-border/75 space-y-1">
              <p className="font-bold text-teal-fg">
                {t('Perhitungan IPK Kumulatif', 'Cumulative GPA (IPK)')}
              </p>
              <p className="font-mono text-ink tabular-nums">
                Σ(SKS × {t('Bobot', 'Weight')}) ÷ Total SKS = {cumulativePoints.toFixed(2)} ÷{' '}
                {gpaSummary.totalSks}
              </p>
              <p className="font-mono font-bold text-sm text-teal-fg tabular-nums">
                = {gpaSummary.ipk.toFixed(2)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-tint border border-amber-border/75 space-y-1">
              <p className="font-bold text-amber-fg">
                {t('Perhitungan IPS', 'Term GPA')} ({activeSemester?.name ?? 'Semester'})
              </p>
              <p className="font-mono text-ink tabular-nums">
                {t('Mutu Semester', 'Term Points')} ÷ SKS = {activeSummary.totalPoints.toFixed(2)} ÷{' '}
                {activeSummary.totalSks}
              </p>
              <p className="font-mono font-bold text-sm text-amber-fg tabular-nums">
                = {activeSummary.ips.toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 tasku-card rounded-[20px] p-5 sm:p-6 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-display font-bold text-ink">
              {t('Simulasi Cepat Prediksi IPK', 'Quick GPA Projection')}
            </h3>
            <button
              type="button"
              onClick={() => setActivePage('insights')}
              className="text-xs font-semibold text-violet-fg hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('Simulasi Detail', 'Detailed Simulator')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 items-start">
            <div>
              <label htmlFor="sim-sks" className="block text-[11px] font-semibold text-muted mb-1">
                {t('SKS Semester Depan (1 – 30)', 'Next Term Credits (1 – 30)')}
              </label>
              <NumericInput
                id="sim-sks"
                value={simSksInput}
                onValueChange={setSimSksInput}
                error={simSksValidation.ok ? undefined : simSksValidation.error}
                placeholder="18"
                className="px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="sim-grade" className="block text-[11px] font-semibold text-muted mb-1">
                {t('Rata-rata Nilai Target', 'Target Average Grade')}
              </label>
              <select
                id="sim-grade"
                value={simGrade}
                onChange={(e) => setSimGrade(e.target.value as GradeLetter)}
                className="tasku-input px-3 py-2 text-sm font-mono"
              >
                {GRADE_LETTERS.map((g) => (
                  <option key={g} value={g}>
                    {g} ({GRADE_SCALE[g].toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 tabular-nums">
            <span className="text-muted">
              {t('Proyeksi IPK:', 'Projected GPA:')}{' '}
              <strong className="font-mono text-teal-fg">
                {quickPrediction ? quickPrediction.projectedIpk.toFixed(2) : '-'}
              </strong>
            </span>
            <span className="text-muted">
              {t('IPS Min. Target', 'Min. Required IPS')} {targetGpa.toFixed(2)}:{' '}
              <strong
                className={
                  requiredIps
                    ? requiredIps.achievable
                      ? 'text-teal-fg'
                      : 'text-danger-fg'
                    : 'text-muted'
                }
              >
                {requiredIps ? requiredIps.requiredIps.toFixed(2) : '-'}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Chart + Grade Weight Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-display font-bold text-ink">
              {t('Grafik Perkembangan IPS & IPK', 'Semester & Cumulative GPA Progression')}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {t(
                'Tren indeks prestasi semester dibandingkan IPK kumulatif dari waktu ke waktu',
                'Semester GPA trend compared against cumulative GPA over time',
              )}
            </p>
          </div>
          <ChartCanvas
            config={chartConfig}
            heightClass="h-64"
            ariaLabel={t(
              'Grafik perkembangan IPS dan IPK per semester',
              'GPA progression chart per semester',
            )}
          />
        </section>

        <section className="lg:col-span-4 tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
          <h3 className="text-base font-display font-bold text-ink">
            {t('Tabel Bobot Nilai', 'Grade Point Scale')}
          </h3>
          <p className="text-xs text-muted mt-0.5 mb-4">
            {t('Standar konversi nilai huruf ke bobot mutu', 'Standard letter grade to point conversion')}
          </p>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {GRADE_LETTERS.map((letter) => (
              <div
                key={letter}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-subtle border border-line"
              >
                <span className="font-bold text-ink">{letter}</span>
                <span className="font-mono text-muted tabular-nums">
                  {GRADE_SCALE[letter].toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Active Semester Switcher & Courses Table */}
      <section className="tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-line">
          <div className="flex flex-wrap items-center gap-1.5">
            {sortedSemesters.map((sem) => {
              const isSelected = activeSemester?.id === sem.id;
              return (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() => setSelectedSemesterId(sem.id)}
                  className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-violet-tint text-violet-fg border-violet-border shadow-xs'
                      : 'bg-surface-subtle text-muted border-transparent hover:text-ink hover:bg-surface-hover'
                  }`}
                >
                  {sem.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleOpenCreateSemester}
              className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-amber-fg bg-amber-tint/75 border border-amber-border/80 hover:bg-amber-tint rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Semester Baru', 'New Semester')}</span>
            </button>
          </div>

          {activeSemester && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {sortedSemesters.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteSemester}
                  className="min-h-[40px] px-3 py-2 text-xs font-semibold text-danger-fg bg-surface-elevated border border-danger-border hover:bg-danger-tint rounded-xl transition-colors whitespace-nowrap"
                >
                  {t('Hapus Semester', 'Delete Semester')}
                </button>
              )}
              <button
                type="button"
                onClick={openAddCourse}
                className="tasku-btn-primary min-h-[40px] px-4 py-2 text-xs shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Tambah Mata Kuliah', 'Add Course')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Courses Table */}
        {!activeSemester || activeSemester.courses.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center">
            <PipuMascot mood="gpa" size="md" className="mb-3" />
            <h4 className="text-sm font-bold text-ink">
              {activeSemester
                ? t(
                    `Belum ada mata kuliah di ${activeSemester.name}`,
                    `No courses in ${activeSemester.name} yet`,
                  )
                : t('Belum ada semester tercatat', 'No semesters recorded yet')}
            </h4>
            <p className="text-xs text-muted mt-1 max-w-md">
              {activeSemester
                ? t(
                    'Tambahkan mata kuliah beserta jumlah SKS dan nilai huruf untuk menghitung IPS otomatis.',
                    'Add courses with credits (SKS) and letter grades to calculate semester GPA automatically.',
                  )
                : t(
                    'Buat semester pertama Anda untuk mulai mencatat mata kuliah dan menghitung IPS/IPK.',
                    'Create your first semester to start logging courses and calculating your GPA.',
                  )}
            </p>
            {activeSemester ? (
              <button type="button" onClick={openAddCourse} className="tasku-btn-primary mt-4 text-xs">
                {t('Tambah Mata Kuliah Pertama', 'Add First Course')}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenCreateSemester}
                className="tasku-btn-primary mt-4 text-xs"
              >
                {t('Buat Semester 1', 'Create Semester 1')}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted">
                  <th className="py-2.5 pr-4">{t('Nama Mata Kuliah', 'Course Name')}</th>
                  <th className="py-2.5 px-4 text-right">SKS</th>
                  <th className="py-2.5 px-4 text-center">{t('Nilai Huruf', 'Grade')}</th>
                  <th className="py-2.5 px-4 text-right">{t('Bobot', 'Points')}</th>
                  <th className="py-2.5 px-4 text-right">
                    {t('Mutu (SKS × Bobot)', 'Quality Points')}
                  </th>
                  <th className="py-2.5 pl-4 text-right">{t('Aksi', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {activeSemester.courses.map((course) => {
                  const weight = GRADE_SCALE[course.gradeLetter];
                  const qualityPoints = course.sks * weight;
                  const gradeColor =
                    weight >= 3.7
                      ? 'text-teal-fg'
                      : weight >= 3.0
                        ? 'text-sky-fg'
                        : weight >= 2.0
                          ? 'text-amber-fg'
                          : 'text-danger-fg';

                  return (
                    <tr
                      key={course.id}
                      className="hover:bg-surface-subtle/75 transition-colors"
                    >
                      <td className="py-3 pr-4 font-semibold text-ink">{course.name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-ink">
                        {course.sks}
                      </td>
                      <td className={`py-3 px-4 text-center font-mono font-bold ${gradeColor}`}>
                        {course.gradeLetter}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-muted">
                        {weight.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-ink">
                        {qualityPoints.toFixed(2)}
                      </td>
                      <td className="py-3 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditCourse(course)}
                          aria-label={`Edit ${course.name}`}
                          className="p-2 text-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCourse(course)}
                          aria-label={t(`Hapus ${course.name}`, `Delete ${course.name}`)}
                          className="p-2 text-muted hover:text-danger-fg hover:bg-danger-tint rounded-lg transition-colors ml-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-amber-tint/45 text-xs font-semibold text-ink">
                  <td className="py-3 pr-4 pl-2">
                    {t('Ringkasan', 'Summary')} {activeSemester.name}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {activeSummary.totalSks} SKS
                  </td>
                  <td className="py-3 px-4 text-center text-muted">IPS</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-fg">
                    {activeSummary.ips.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {activeSummary.totalPoints.toFixed(2)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Semester History */}
      {sortedSemesters.length > 0 && (
        <section className="tasku-card rounded-[20px] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-ink">
                {t('Riwayat Lengkap Semua Semester', 'Complete Semester History')}
              </h3>
              <p className="text-xs text-muted mt-0.5">
                {t(
                  'Rincian mata kuliah, SKS, nilai, IPS semester, dan perkembangan IPK kumulatif pada setiap periode',
                  'Breakdown of courses, credits, grades, term GPA, and cumulative GPA across every period',
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-teal-fg font-semibold">
              <PipuMascot mood="gpa" size="xs" />
              <span>{t('Pertahankan progres belajarmu!', 'Keep your study streak going!')}</span>
            </div>
          </div>

          <div className="space-y-4">
            {sortedSemesters.map((sem) => {
              const semSummary = calculateSemesterSummary(sem.courses);
              const prog = gpaSummary.progression.find((p) => p.semesterId === sem.id);
              const isSelected = activeSemester?.id === sem.id;

              return (
                <div
                  key={sem.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-violet-border bg-violet-tint/35'
                      : 'border-line bg-surface-subtle/75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                    <div>
                      <h4 className="text-sm font-bold text-ink">{sem.name}</h4>
                      <p className="text-xs text-muted tabular-nums">
                        {sem.courses.length} {t('mata kuliah', 'courses')} · {semSummary.totalSks}{' '}
                        SKS · {t('Mutu', 'Pts')} {semSummary.totalPoints.toFixed(2)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="text-muted">
                        IPS:{' '}
                        <strong className="font-mono text-amber-fg">
                          {semSummary.ips.toFixed(2)}
                        </strong>
                      </span>
                      <span className="text-muted">
                        {t('IPK s.d.', 'Cum. GPA thru')} {sem.name}:{' '}
                        <strong className="font-mono text-teal-fg">
                          {(prog?.cumulativeIpk ?? 0).toFixed(2)}
                        </strong>
                      </span>
                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => setSelectedSemesterId(sem.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border hover:brightness-95 rounded-lg transition-all"
                        >
                          {t('Kelola', 'Manage')}
                        </button>
                      )}
                    </div>
                  </div>

                  {sem.courses.length === 0 ? (
                    <p className="pt-3 text-xs text-muted">
                      {t(
                        'Belum ada mata kuliah tercatat pada semester ini.',
                        'No courses recorded for this semester yet.',
                      )}
                    </p>
                  ) : (
                    <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {sem.courses.map((course) => {
                        const weight = GRADE_SCALE[course.gradeLetter];
                        const mutu = course.sks * weight;
                        return (
                          <div
                            key={course.id}
                            className="px-3 py-2 rounded-xl bg-surface border border-line flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-ink truncate">{course.name}</p>
                              <p className="text-[11px] text-muted font-mono tabular-nums">
                                {course.sks} SKS · {t('Mutu', 'Pts')} {mutu.toFixed(1)}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-teal-fg shrink-0">
                              {course.gradeLetter}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal Add Semester */}
      <Modal
        isOpen={semModalOpen}
        onClose={() => setSemModalOpen(false)}
        title={t('Tambah Semester Baru', 'Add New Semester')}
        subtitle={t(
          'Tambahkan periode semester untuk mencatat mata kuliah dan IPS.',
          'Add a semester period to track courses and term GPA.',
        )}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveSemester} className="space-y-4">
          {semError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-danger-tint border border-danger-border text-xs font-medium text-danger-fg">
              {semError}
            </div>
          )}
          <div>
            <label htmlFor="sem-name" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Nama Semester', 'Semester Name')}
            </label>
            <input
              id="sem-name"
              type="text"
              value={newSemName}
              onChange={(e) => setNewSemName(e.target.value)}
              placeholder={t('Contoh: Semester 5', 'Example: Semester 5')}
              className="tasku-input"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setSemModalOpen(false)}
              disabled={savingSem}
              className="tasku-btn-secondary"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button type="submit" disabled={savingSem} className="tasku-btn-primary">
              {savingSem
                ? t('Menyimpan...', 'Saving...')
                : t('Simpan Semester', 'Save Semester')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Add / Edit Course */}
      <Modal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={
          editingCourse
            ? t('Edit Nilai Mata Kuliah', 'Edit Course Grade')
            : t('Tambah Mata Kuliah', 'Add Course')
        }
        subtitle={`${t('Dicatat pada', 'Recorded under')} ${activeSemester?.name ?? ''}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          {courseError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-danger-tint border border-danger-border text-xs font-medium text-danger-fg">
              {courseError}
            </div>
          )}

          <div>
            <label htmlFor="course-name" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Nama Mata Kuliah', 'Course Name')}
            </label>
            <input
              id="course-name"
              type="text"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder={t('Contoh: Sistem Terdistribusi', 'Example: Distributed Systems')}
              className="tasku-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 items-start">
            <div>
              <label htmlFor="course-sks" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Jumlah SKS (1 – 12)', 'Credits / SKS (1 – 12)')}
              </label>
              <NumericInput
                id="course-sks"
                value={courseSksInput}
                onValueChange={(next) => {
                  setCourseSksInput(next);
                  if (courseSksError) setCourseSksError(undefined);
                }}
                error={courseSksError}
                hideErrorMessage
                placeholder="3"
                className="px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="course-grade" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Nilai Huruf', 'Letter Grade')}
              </label>
              <select
                id="course-grade"
                value={courseGrade}
                onChange={(e) => setCourseGrade(e.target.value as GradeLetter)}
                className="tasku-input"
              >
                {GRADE_LETTERS.map((g) => (
                  <option key={g} value={g}>
                    {g} ({GRADE_SCALE[g].toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-tint/55 border border-amber-border/75 flex items-center justify-between text-xs">
            <span className="text-muted">
              {t('Estimasi Bobot Mutu:', 'Estimated Quality Points:')}
            </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {courseSksPreview.ok
                ? `${(courseSksPreview.value * GRADE_SCALE[courseGrade]).toFixed(2)} ${t('poin', 'pts')}`
                : '-'}
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              disabled={savingCourse}
              className="tasku-btn-secondary"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button type="submit" disabled={savingCourse} className="tasku-btn-primary">
              {savingCourse
                ? t('Menyimpan...', 'Saving...')
                : editingCourse
                  ? t('Simpan Perubahan', 'Save Changes')
                  : t('Tambahkan', 'Add Course')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
