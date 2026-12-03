import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Coffee,
  History,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { PipuMascot } from '../components/brand/PipuMascot';
import { TaskuLogo } from '../components/brand/TaskuLogo';
import { calculateWeeklyFocusBreakdown } from '../types/academic';
import { formatDateLocalized } from '../utils/i18n';

type FocusModeType = 'focus' | 'shortBreak' | 'longBreak';

const MODE_CONFIG: Record<
  FocusModeType,
  {
    labelId: string;
    labelEn: string;
    minutes: number;
    accentClass: string;
    lightStroke: string;
    darkStroke: string;
  }
> = {
  focus: {
    labelId: 'Sesi Fokus',
    labelEn: 'Focus Session',
    minutes: 25,
    accentClass: 'text-violet-fg',
    lightStroke: '#7054DF',
    darkStroke: '#A88AF7',
  },
  shortBreak: {
    labelId: 'Istirahat Singkat',
    labelEn: 'Short Break',
    minutes: 5,
    accentClass: 'text-sky-fg',
    lightStroke: '#3897E8',
    darkStroke: '#6BB8FF',
  },
  longBreak: {
    labelId: 'Istirahat Panjang',
    labelEn: 'Long Break',
    minutes: 15,
    accentClass: 'text-teal-fg',
    lightStroke: '#42BFA9',
    darkStroke: '#42BFA9',
  },
};

const EN_WEEKDAY_MAP: Record<string, string> = {
  Sen: 'Mon',
  Sel: 'Tue',
  Rab: 'Wed',
  Kam: 'Thu',
  Jum: 'Fri',
  Sab: 'Sat',
  Min: 'Sun',
};

function playCompletionTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore browser audio autoplay restrictions
  }
}

export function FocusPage() {
  const { tasks, focusStats, recordCompletedFocusSession, showToast } = useApp();
  const { resolvedTheme } = useTheme();
  const { language, locale, t } = useLanguage();
  const isDark = resolvedTheme === 'dark';

  const [mode, setMode] = useState<FocusModeType>('focus');
  const totalSeconds = MODE_CONFIG[mode].minutes * 60;

  const [secondsLeft, setSecondsLeft] = useState<number>(totalSeconds);
  const [status, setStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [minimalView, setMinimalView] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');

  const endTimestampRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const activeTasks = useMemo(() => tasks.filter((item) => item.status !== 'Completed'), [tasks]);

  const selectedTaskTitle = useMemo(() => {
    if (!selectedTaskId) return undefined;
    return activeTasks.find((item) => item.id === selectedTaskId)?.title;
  }, [activeTasks, selectedTaskId]);

  const weeklyFocus = useMemo(
    () => calculateWeeklyFocusBreakdown(focusStats.sessions ?? []),
    [focusStats.sessions],
  );

  const maxDailyMinutes = useMemo(
    () => Math.max(30, ...weeklyFocus.days.map((d) => d.minutes)),
    [weeklyFocus.days],
  );

  const switchMode = (nextMode: FocusModeType) => {
    setMode(nextMode);
    setStatus('idle');
    endTimestampRef.current = null;
    completedRef.current = false;
    setSecondsLeft(MODE_CONFIG[nextMode].minutes * 60);
  };

  useEffect(() => {
    if (status !== 'running') return;

    const tick = () => {
      if (!endTimestampRef.current) return;
      const remainingMs = endTimestampRef.current - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft(remainingSec);

      if (remainingSec <= 0 && !completedRef.current) {
        completedRef.current = true;
        endTimestampRef.current = null;
        setStatus('idle');
        playCompletionTone();

        if (mode === 'focus') {
          recordCompletedFocusSession(MODE_CONFIG.focus.minutes, selectedTaskTitle);
        } else {
          const modeLabel = language === 'en' ? MODE_CONFIG[mode].labelEn : MODE_CONFIG[mode].labelId;
          showToast(
            'info',
            t(`${modeLabel} selesai!`, `${modeLabel} complete!`),
            t('Siap memulai sesi fokus berikutnya.', 'Ready to start your next focus session.'),
          );
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [status, mode, selectedTaskTitle, recordCompletedFocusSession, showToast, language, t]);

  const handleStartOrResume = () => {
    const activeRemaining = secondsLeft > 0 ? secondsLeft : totalSeconds;
    if (secondsLeft <= 0) {
      setSecondsLeft(totalSeconds);
    }
    completedRef.current = false;
    endTimestampRef.current = Date.now() + activeRemaining * 1000;
    setStatus('running');
  };

  const handlePause = () => {
    if (endTimestampRef.current) {
      const remainingSec = Math.max(
        0,
        Math.ceil((endTimestampRef.current - Date.now()) / 1000),
      );
      setSecondsLeft(remainingSec);
    }
    endTimestampRef.current = null;
    setStatus('paused');
  };

  const handleReset = () => {
    endTimestampRef.current = null;
    completedRef.current = false;
    setStatus('idle');
    setSecondsLeft(totalSeconds);
  };

  const minutesStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secondsStr = String(secondsLeft % 60).padStart(2, '0');

  const progressRatio = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);
  const currentStroke =
    isDark || minimalView ? MODE_CONFIG[mode].darkStroke : MODE_CONFIG[mode].lightStroke;
  const trackStroke = minimalView ? '#2B354C' : isDark ? '#2B354C' : '#E6EAF2';

  const sessionsHistory = focusStats.sessions ?? [];
  const activeModeLabel =
    language === 'en' ? MODE_CONFIG[mode].labelEn : MODE_CONFIG[mode].labelId;

  const timerCard = (
    <div
      className={`rounded-[20px] p-5 sm:p-8 flex flex-col items-center text-center border transition-colors ${
        minimalView
          ? 'w-full max-w-xl bg-dark-surface border-[#2B354C] shadow-2xl text-dark-text'
          : 'tasku-card shadow-xs'
      }`}
    >
      {/* Mode Switcher */}
      <div
        className={`flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl w-full sm:w-auto border ${
          minimalView ? 'bg-dark-bg border-[#2B354C]' : 'bg-surface-subtle border-line'
        }`}
      >
        {(Object.keys(MODE_CONFIG) as FocusModeType[]).map((key) => {
          const itemLabel = language === 'en' ? MODE_CONFIG[key].labelEn : MODE_CONFIG[key].labelId;
          return (
            <button
              key={key}
              type="button"
              onClick={() => switchMode(key)}
              className={`min-h-[40px] flex-1 sm:flex-initial px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                mode === key
                  ? minimalView
                    ? 'bg-violet-brand text-white shadow-xs'
                    : 'bg-primary-bg text-primary-ink shadow-xs'
                  : minimalView
                    ? 'text-[#A8B1C6] hover:text-dark-text'
                    : 'text-muted hover:text-ink'
              }`}
            >
              {itemLabel} ({MODE_CONFIG[key].minutes}m)
            </button>
          );
        })}
      </div>

      {/* Optional Task Selector */}
      {mode === 'focus' && (
        <div className="mt-4 w-full max-w-sm">
          <label htmlFor="focus-task-select" className="sr-only">
            {t('Pilih tugas yang sedang dikerjakan', 'Select task to focus on')}
          </label>
          <select
            id="focus-task-select"
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className={
              minimalView
                ? 'w-full min-h-[42px] px-3.5 py-2 text-xs font-medium rounded-xl border bg-dark-bg border-[#2B354C] text-dark-text focus:outline-none focus:ring-2 focus:ring-violet-brand/40 focus:border-violet-brand'
                : 'tasku-input min-h-[42px] px-3.5 py-2 text-xs font-medium'
            }
          >
            <option value="">
              {t('Fokus Umum (tanpa menautkan tugas tertentu)', 'General Focus (no specific task linked)')}
            </option>
            {activeTasks.map((item) => (
              <option key={item.id} value={item.id}>
                {t('Tugas:', 'Task:')} {item.title} ({item.course})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Circular Progress Ring & Countdown */}
      <div className="relative mt-6 mb-6 w-52 h-52 sm:w-64 sm:h-64 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 256 256" aria-hidden="true">
          <circle cx="128" cy="128" r={radius} fill="none" stroke={trackStroke} strokeWidth="10" />
          <circle
            cx="128"
            cy="128"
            r={radius}
            fill="none"
            stroke={currentStroke}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
          <span
            className={`text-xs font-bold ${
              minimalView ? 'text-[#A88AF7]' : MODE_CONFIG[mode].accentClass
            }`}
          >
            {activeModeLabel}
          </span>
          <span
            className={`mt-1 text-4xl sm:text-5xl font-mono font-bold tabular-nums tracking-tight ${
              minimalView ? 'text-dark-text' : 'text-ink'
            }`}
          >
            {minutesStr}:{secondsStr}
          </span>
          <span className={`mt-2 text-xs tabular-nums ${minimalView ? 'text-[#A8B1C6]' : 'text-muted'}`}>
            {Math.round(progressRatio * 100)}% {t('selesai', 'complete')}
          </span>
        </div>
      </div>

      {/* Controls — All >=44px touch targets */}
      <div className="flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
        {status === 'running' ? (
          <button
            type="button"
            onClick={handlePause}
            className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-amber-fg bg-amber-tint border border-amber-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap"
          >
            <Pause className="w-4 h-4" />
            <span>{t('Jeda', 'Pause')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStartOrResume}
            className={`min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl shadow-xs transition-all whitespace-nowrap ${
              minimalView
                ? 'bg-violet-brand text-white hover:brightness-110'
                : 'tasku-btn-primary px-6'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>{status === 'paused' ? t('Lanjut', 'Resume') : t('Mulai', 'Start')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          className={
            minimalView
              ? 'min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium border rounded-xl transition-colors whitespace-nowrap text-dark-text bg-dark-elevated border-[#2B354C] hover:bg-[#2F3B54]'
              : 'tasku-btn-secondary min-h-[44px]'
          }
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={() => setMinimalView((v) => !v)}
          className={
            minimalView
              ? 'min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-colors whitespace-nowrap text-[#A88AF7] bg-dark-bg border border-[#2B354C] hover:bg-dark-elevated'
              : 'tasku-btn-secondary min-h-[44px] bg-surface-subtle'
          }
        >
          {minimalView ? (
            <>
              <Minimize2 className="w-4 h-4" />
              <span>{t('Keluar Mode Fokus', 'Exit Fullscreen')}</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-4 h-4" />
              <span>{t('Layar Penuh', 'Fullscreen')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  if (minimalView) {
    return (
      <div className="fixed inset-0 z-50 bg-dark-bg flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="mb-6 flex flex-col items-center text-center text-dark-text">
          <TaskuLogo variant="horizontal" tone="light" size="sm" />
          <p className="font-display font-bold text-base tracking-tight mt-3">Focus Mode</p>
          <p className="text-xs text-[#A8B1C6] mt-1 max-w-md">
            {selectedTaskTitle
              ? `${t('Fokus aktif:', 'Active focus:')} ${selectedTaskTitle}`
              : t(
                  'Singkirkan distraksi dan selesaikan satu target belajar dalam satu waktu.',
                  'Eliminate distractions and finish one study milestone at a time.',
                )}
          </p>
        </div>
        {timerCard}
      </div>
    );
  }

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
            <PipuMascot mood="focus" size="sm" />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-ink">
              {t('Pomodoro Focus Mode', 'Pomodoro Focus Mode')}
            </h2>
            <p className="text-sm text-muted mt-0.5">
              {t(
                'Bangun kebiasaan belajar terstruktur, pantau total fokus mingguan, dan catat riwayat setiap sesi.',
                'Build structured study habits, monitor weekly focus minutes, and log every completed session.',
              )}
            </p>
          </div>
        </div>
        <div className="relative z-10 flex items-center gap-3 text-xs tabular-nums shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-teal-tint border border-teal-border">
            <span className="text-muted">{t('Minggu Ini:', 'This Week:')} </span>
            <strong className="font-mono text-teal-fg">
              {weeklyFocus.totalWeekMinutes} {t('menit', 'min')}
            </strong>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-violet-tint border border-violet-border">
            <span className="text-muted">{t('Total:', 'Total:')} </span>
            <strong className="font-mono text-violet-fg">
              {focusStats.completedSessions} {t('sesi', 'sessions')}
            </strong>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {timerCard}

          {/* Weekly Focus Breakdown */}
          <section className="tasku-card rounded-[20px] p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-violet-fg" />
                  <h3 className="text-base font-display font-bold text-ink">
                    {t('Total Waktu Fokus Minggu Ini', 'Weekly Focus Time Breakdown')}
                  </h3>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  {t(
                    'Akumulasi menit belajar fokus Senin – Minggu pekan berjalan',
                    'Accumulated focus study minutes Monday – Sunday for the current week',
                  )}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-lg font-mono font-bold text-violet-fg">
                  {weeklyFocus.totalWeekMinutes} {t('mnt', 'min')}
                </p>
                <p className="text-[11px] text-muted">
                  {weeklyFocus.totalWeekSessions} {t('sesi minggu ini', 'sessions this week')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end pt-2 h-36">
              {weeklyFocus.days.map((day) => {
                const heightPct =
                  day.minutes > 0
                    ? Math.max(14, Math.round((day.minutes / maxDailyMinutes) * 100))
                    : 6;
                const dayLabel =
                  language === 'en' ? (EN_WEEKDAY_MAP[day.label] ?? day.label) : day.label;
                return (
                  <div key={day.iso} className="flex flex-col items-center justify-end h-full gap-1.5">
                    <span className="text-[10px] font-mono text-muted tabular-nums">
                      {day.minutes > 0 ? `${day.minutes}m` : '-'}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        title={`${dayLabel} (${day.iso}): ${day.minutes} ${t('menit', 'min')}`}
                        className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                          day.minutes > 0
                            ? 'bg-gradient-to-t from-violet-brand to-teal-brand'
                            : 'bg-surface-subtle'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-muted">{dayLabel}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Session Counter, History & Tips */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-fg">
                {t('Akumulasi Keseluruhan', 'All-Time Summary')}
              </span>
              <Timer className="w-4 h-4 text-teal-fg" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div className="p-3 rounded-2xl bg-teal-tint border border-teal-border/75">
                <p className="text-3xl font-mono font-bold text-ink tabular-nums">
                  {focusStats.completedSessions}
                </p>
                <p className="text-xs text-muted mt-0.5">
                  {t('Sesi selesai', 'Sessions completed')}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-violet-tint border border-violet-border/75">
                <p className="text-3xl font-mono font-bold text-violet-fg tabular-nums">
                  {focusStats.totalFocusMinutes}
                </p>
                <p className="text-xs text-muted mt-0.5">
                  {t('Total menit fokus', 'Total focus minutes')}
                </p>
              </div>
            </div>
          </div>

          {/* Session History */}
          <div className="tasku-card rounded-[20px] p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-violet-fg" />
                <h3 className="text-sm font-display font-bold text-ink">
                  {t('Riwayat Sesi Fokus', 'Focus Session History')}
                </h3>
              </div>
              <span className="text-xs font-mono text-muted tabular-nums">
                {sessionsHistory.length} {t('catatan', 'logs')}
              </span>
            </div>

            {sessionsHistory.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted border border-dashed border-line rounded-xl">
                {t(
                  'Belum ada riwayat sesi selesai. Tekan Mulai untuk memulai sesi 25 menit pertama Anda.',
                  'No completed session history yet. Press Start to begin your first 25-minute focus session.',
                )}
              </p>
            ) : (
              <div className="divide-y divide-line max-h-72 overflow-y-auto pr-1">
                {sessionsHistory.slice(0, 15).map((item) => {
                  const timeStr = new Date(item.startedAt).toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <div
                      key={item.id}
                      className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">
                          {item.taskTitle || t('Sesi Belajar Fokus', 'Focused Study Session')}
                        </p>
                        <p className="text-[11px] text-muted font-mono tabular-nums mt-0.5">
                          {formatDateLocalized(item.date, language)} · {timeStr}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-mono font-semibold text-teal-fg bg-teal-tint border border-teal-border/60 rounded-md shrink-0 tabular-nums">
                        +{item.minutes} {t('mnt', 'min')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="tasku-card-subtle rounded-[20px] p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-ink font-display font-bold text-sm">
                <Coffee className="w-4 h-4 text-violet-fg" />
                <span>{t('Ritme Belajar Disarankan', 'Recommended Study Rhythm')}</span>
              </div>
              <PipuMascot mood="focus" size="xs" />
            </div>
            <ol className="mt-3 space-y-2 text-xs text-muted leading-relaxed list-decimal list-inside">
              <li>
                {t(
                  'Pilih tugas spesifik di atas sebelum menekan Mulai.',
                  'Pick a specific task above before pressing Start.',
                )}
              </li>
              <li>
                {t(
                  'Fokus penuh selama 25 menit tanpa membuka media sosial.',
                  'Stay deeply focused for 25 minutes away from social media.',
                )}
              </li>
              <li>
                {t(
                  'Ambil Short Break 5 menit untuk meregangkan tubuh.',
                  'Take a 5-minute Short Break to stretch and hydrate.',
                )}
              </li>
              <li>
                {t(
                  'Setelah 4 sesi fokus, ambil Long Break 15 menit.',
                  'After 4 focus rounds, take a 15-minute Long Break.',
                )}
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
