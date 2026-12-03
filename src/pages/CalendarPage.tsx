import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { Modal } from '../components/ui/Modal';
import { PipuMascot } from '../components/brand/PipuMascot';
import {
  DeadlineDisplayMeta,
  formatDeadlineShortTime,
  getDeadlineLocalDateISO,
} from '../services/reminders';
import { getDeadlineDisplayMetaLocalized } from '../utils/i18n';
import {
  CalendarEvent,
  EventCategory,
  formatLocalDateISO,
} from '../types/academic';

type CalendarViewMode = 'month' | 'week' | 'day';

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CATEGORY_META: Record<
  EventCategory,
  { labelId: string; labelEn: string; dotClass: string; textClass: string; surfaceClass: string }
> = {
  class: {
    labelId: 'Jadwal Kuliah',
    labelEn: 'Class Schedule',
    dotClass: 'bg-sky-dot',
    textClass: 'text-sky-fg',
    surfaceClass: 'bg-sky-tint text-sky-fg',
  },
  deadline: {
    labelId: 'Deadline Tugas',
    labelEn: 'Task Deadline',
    dotClass: 'bg-coral-dot',
    textClass: 'text-coral-fg',
    surfaceClass: 'bg-coral-tint text-coral-fg',
  },
  event: {
    labelId: 'Kegiatan Akademik',
    labelEn: 'Campus Event',
    dotClass: 'bg-violet-dot',
    textClass: 'text-violet-fg',
    surfaceClass: 'bg-violet-tint text-violet-fg',
  },
};

interface CombinedAgendaItem {
  id: string;
  source: 'event' | 'task';
  title: string;
  category: EventCategory;
  date: string;
  timeLabel: string;
  sortTime: string;
  location: string;
  notes: string;
  rawEvent?: CalendarEvent;
  deadlineMeta?: DeadlineDisplayMeta;
}

export function CalendarPage() {
  const { user, nowMs, events, tasks, addEvent, updateEvent, deleteEvent, requestConfirm, setActivePage } =
    useApp();
  const { language, locale, t } = useLanguage();

  const today = useMemo(() => new Date(nowMs), [nowMs]);
  const todayISO = useMemo(() => formatLocalDateISO(today), [today]);
  const leadMinutes = user?.reminderLeadMinutes ?? 60;
  const weekdayLabels = language === 'en' ? WEEKDAYS_EN : WEEKDAYS_ID;

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayISO);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<EventCategory>('class');
  const [formDate, setFormDate] = useState(todayISO);
  const [formStartTime, setFormStartTime] = useState('08:00');
  const [formEndTime, setFormEndTime] = useState('10:00');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  const combinedByDate = useMemo(() => {
    const map = new Map<string, CombinedAgendaItem[]>();

    const pushItem = (item: CombinedAgendaItem) => {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    };

    for (const evt of events) {
      pushItem({
        id: evt.id,
        source: 'event',
        title: evt.title,
        category: evt.category,
        date: evt.date,
        timeLabel: `${evt.startTime} – ${evt.endTime}`,
        sortTime: evt.startTime,
        location: evt.location,
        notes: evt.notes,
        rawEvent: evt,
      });
    }

    for (const task of tasks) {
      const datePart = getDeadlineLocalDateISO(task.deadline);
      const timePart = formatDeadlineShortTime(task.deadline);
      const deadlineMeta = getDeadlineDisplayMetaLocalized(task, nowMs, leadMinutes, language);
      pushItem({
        id: `task-sync-${task.id}`,
        source: 'task',
        title: task.title,
        category: 'deadline',
        date: datePart,
        timeLabel: `${t('Batas', 'Due')} ${timePart}`,
        sortTime: timePart,
        location: task.course,
        notes: `Status: ${task.status} · ${t('Prioritas', 'Priority')} ${task.priority}`,
        deadlineMeta,
      });
    }

    for (const [key, list] of map.entries()) {
      list.sort((a, b) => a.sortTime.localeCompare(b.sortTime));
      map.set(key, list);
    }

    return map;
  }, [events, tasks, nowMs, leadMinutes, language, t]);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ iso: string; dayNumber: number; inCurrentMonth: boolean }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      cells.push({
        iso: formatLocalDateISO(d),
        dayNumber: d.getDate(),
        inCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({
        iso: formatLocalDateISO(d),
        dayNumber: day,
        inCurrentMonth: true,
      });
    }

    const remaining = 42 - cells.length;
    for (let nextDay = 1; nextDay <= remaining; nextDay++) {
      const d = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({
        iso: formatLocalDateISO(d),
        dayNumber: nextDay,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const weekDays = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const mondayOffset = (base.getDay() + 6) % 7;
    const monday = new Date(base);
    monday.setDate(base.getDate() - mondayOffset);

    return weekdayLabels.map((weekdayLabel, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const iso = formatLocalDateISO(d);
      return {
        iso,
        weekdayLabel,
        dayNumber: d.getDate(),
        monthShort: d.toLocaleDateString(locale, { month: 'short' }),
        items: combinedByDate.get(iso) ?? [],
      };
    });
  }, [selectedDate, combinedByDate, weekdayLabels, locale]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
  });

  const selectedDateFormatted = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const weekRangeLabel = useMemo(() => {
    if (weekDays.length === 0) return monthLabel;
    const first = new Date(`${weekDays[0].iso}T00:00:00`);
    const last = new Date(`${weekDays[6].iso}T00:00:00`);
    return `${first.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${last.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [weekDays, monthLabel, locale]);

  const activeHeaderTitle =
    viewMode === 'month'
      ? monthLabel
      : viewMode === 'week'
        ? weekRangeLabel
        : selectedDateFormatted;

  const shiftSelectedDate = (deltaDays: number) => {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + deltaDays);
    setSelectedDate(formatLocalDateISO(d));
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handlePrevPeriod = () => {
    if (viewMode === 'week') {
      shiftSelectedDate(-7);
      return;
    }
    if (viewMode === 'day') {
      shiftSelectedDate(-1);
      return;
    }
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'week') {
      shiftSelectedDate(7);
      return;
    }
    if (viewMode === 'day') {
      shiftSelectedDate(1);
      return;
    }
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayISO);
  };

  const openCreateEvent = (defaultCategory: EventCategory = 'class', dateOverride?: string) => {
    const targetDate = dateOverride ?? selectedDate;
    setSelectedDate(targetDate);
    setEditingEvent(null);
    setFormTitle('');
    setFormCategory(defaultCategory);
    setFormDate(targetDate);
    setFormStartTime('09:00');
    setFormEndTime('10:30');
    setFormLocation('');
    setFormNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditEvent = (evt: CalendarEvent) => {
    setEditingEvent(evt);
    setFormTitle(evt.title);
    setFormCategory(evt.category);
    setFormDate(evt.date);
    setFormStartTime(evt.startTime);
    setFormEndTime(evt.endTime);
    setFormLocation(evt.location);
    setFormNotes(evt.notes);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formTitle.trim()) {
      setFormError(
        t('Judul jadwal atau kegiatan wajib diisi.', 'Schedule or event title is required.'),
      );
      return;
    }
    if (!formDate) {
      setFormError(t('Tanggal wajib dipilih.', 'Date is required.'));
      return;
    }

    const payload = {
      title: formTitle.trim(),
      category: formCategory,
      date: formDate,
      startTime: formStartTime || '08:00',
      endTime: formEndTime || '09:00',
      location: formLocation.trim(),
      notes: formNotes.trim(),
    };

    setSavingEvent(true);
    try {
      const res = editingEvent
        ? await updateEvent(editingEvent.id, payload)
        : await addEvent(payload);

      if (!res.ok) {
        setFormError(
          res.error ?? t('Gagal menyimpan agenda kalender.', 'Failed to save calendar event.'),
        );
        return;
      }

      setSelectedDate(formDate);
      const parsed = new Date(`${formDate}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        setViewYear(parsed.getFullYear());
        setViewMonth(parsed.getMonth());
      }
      setModalOpen(false);
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = (evt: CalendarEvent) => {
    requestConfirm({
      title: t('Hapus Agenda Kalender?', 'Delete Calendar Event?'),
      message: t(
        `Agenda "${evt.title}" pada ${evt.date} akan dihapus dari kalender Anda.`,
        `Event "${evt.title}" on ${evt.date} will be removed from your calendar.`,
      ),
      confirmLabel: t('Hapus Agenda', 'Delete Event'),
      tone: 'danger',
      onConfirm: () => deleteEvent(evt.id),
    });
  };

  const selectedDayItems = combinedByDate.get(selectedDate) ?? [];

  const renderAgendaItemCard = (item: CombinedAgendaItem) => {
    const meta = CATEGORY_META[item.category];
    const deadlineMeta = item.deadlineMeta;
    const categoryLabel = language === 'en' ? meta.labelEn : meta.labelId;
    const headerLabel = deadlineMeta
      ? `${t('Tugas', 'Task')} · ${deadlineMeta.badgeLabel} (${deadlineMeta.relativeText})`
      : categoryLabel;
    const headerColorClass = deadlineMeta ? deadlineMeta.textColorClass : meta.textClass;

    return (
      <div
        key={item.id}
        className={`p-3.5 rounded-2xl border transition-colors ${
          deadlineMeta?.isOverdue
            ? 'border-danger-border bg-danger-tint/45'
            : 'border-line bg-surface-subtle hover:bg-surface-elevated'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className={`text-[11px] font-bold ${headerColorClass}`}>{headerLabel}</span>
            <h4
              className={`text-sm font-semibold mt-0.5 ${
                deadlineMeta?.isCompleted
                  ? 'line-through text-muted'
                  : deadlineMeta?.isOverdue
                    ? 'text-danger-fg'
                    : 'text-ink'
              }`}
            >
              {item.source === 'task' ? `Deadline: ${item.title}` : item.title}
            </h4>
          </div>

          {item.source === 'event' && item.rawEvent ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openEditEvent(item.rawEvent!)}
                aria-label={`Edit ${item.title}`}
                className="p-2 text-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteEvent(item.rawEvent!)}
                aria-label={t(`Hapus ${item.title}`, `Delete ${item.title}`)}
                className="p-2 text-muted hover:text-danger-fg hover:bg-danger-tint rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setActivePage('tasks')}
              className="text-xs font-semibold text-sky-fg hover:underline shrink-0 py-1"
            >
              {t('Buka Tugas', 'Open Tasks')}
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Clock className="w-3 h-3" />
            {item.timeLabel}
          </span>
          {item.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {item.location}
            </span>
          )}
        </div>

        {item.notes && <p className="mt-2 text-xs text-muted leading-relaxed">{item.notes}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & View Mode Controls */}
      <section className="tasku-card rounded-[20px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-sky-tint border border-sky-border/75 items-center justify-center shrink-0">
            <PipuMascot
              mood="calendar"
              size="sm"
              label={t('PIPU kalender akademik', 'PIPU academic calendar')}
            />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-ink">
              {t('Kalender Akademik', 'Academic Calendar')}
            </h2>
            <p className="text-sm text-muted mt-0.5">
              {t(
                'Pantau jadwal kuliah, deadline tugas, dan agenda kampus dalam tampilan bulanan, mingguan, atau harian.',
                'Track class schedules, assignment deadlines, and campus events in month, week, or day view.',
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label={t('Mode tampilan kalender', 'Calendar view mode')}
            className="inline-flex p-1 bg-surface-subtle border border-line rounded-xl"
          >
            {(
              [
                { id: 'month', label: t('Bulanan', 'Month') },
                { id: 'week', label: t('Mingguan', 'Week') },
                { id: 'day', label: t('Harian', 'Day') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                onClick={() => setViewMode(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  viewMode === tab.id
                    ? 'bg-surface text-violet-fg border border-violet-border/80 shadow-2xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openCreateEvent('class')}
            className="tasku-btn-primary min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Tambah Agenda', 'Add Event')}</span>
          </button>
        </div>
      </section>

      {/* Period Toolbar + Legend */}
      <section className="tasku-card rounded-[20px] p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <h3 className="text-base sm:text-lg font-display font-bold text-ink capitalize">
            {activeHeaderTitle}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToday}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-sky-fg bg-sky-tint border border-sky-border rounded-xl hover:brightness-95 transition-all"
            >
              {t('Hari Ini', 'Today')}
            </button>
            <button
              type="button"
              onClick={handlePrevPeriod}
              aria-label={t('Periode sebelumnya', 'Previous period')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink bg-surface-subtle border border-line rounded-xl hover:bg-surface-hover transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextPeriod}
              aria-label={t('Periode berikutnya', 'Next period')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink bg-surface-subtle border border-line rounded-xl hover:bg-surface-hover transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => (
            <span key={cat} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${CATEGORY_META[cat].dotClass}`} />
              <span>
                {language === 'en' ? CATEGORY_META[cat].labelEn : CATEGORY_META[cat].labelId}
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 tasku-card rounded-[20px] p-4 sm:p-6 shadow-xs">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted pb-2 border-b border-line">
              {weekdayLabels.map((day) => (
                <div key={day} className="py-1.5">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 mt-1">
              {calendarDays.map((cell) => {
                const dayItems = combinedByDate.get(cell.iso) ?? [];
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayISO;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={`min-h-[60px] sm:min-h-[90px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-violet-border bg-violet-tint/55'
                        : 'border-line hover:border-sky-border bg-surface-elevated'
                    } ${!cell.inCurrentMonth ? 'opacity-45' : ''}`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-mono tabular-nums w-6 h-6 flex items-center justify-center rounded-lg ${
                          isToday
                            ? 'bg-primary-bg text-primary-ink font-bold'
                            : isSelected
                              ? 'text-violet-fg font-bold'
                              : 'text-ink'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {dayItems.length > 0 && (
                        <span className="text-[10px] font-mono text-sky-fg font-semibold tabular-nums sm:hidden">
                          {dayItems.length}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 space-y-1 w-full overflow-hidden">
                      <div className="flex items-center gap-1 sm:hidden">
                        {dayItems.slice(0, 3).map((item) => (
                          <span
                            key={item.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.deadlineMeta
                                ? item.deadlineMeta.dotClass
                                : CATEGORY_META[item.category].dotClass
                            }`}
                          />
                        ))}
                      </div>

                      <div className="hidden sm:flex flex-col gap-1">
                        {dayItems.slice(0, 2).map((item) => (
                          <div
                            key={item.id}
                            className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium truncate ${
                              item.deadlineMeta
                                ? item.deadlineMeta.surfaceClass
                                : CATEGORY_META[item.category].surfaceClass
                            } ${item.deadlineMeta?.isCompleted ? 'line-through opacity-75' : ''}`}
                          >
                            {item.source === 'task'
                              ? `${item.deadlineMeta?.isOverdue ? t('Terlambat: ', 'Overdue: ') : ''}${item.title}`
                              : item.title}
                          </div>
                        ))}
                        {dayItems.length > 2 && (
                          <span className="text-[10px] font-medium text-muted pl-1">
                            +{dayItems.length - 2} {t('lainnya', 'more')}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Day Detail Panel */}
          <section className="xl:col-span-4 tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-line">
              <div>
                <p className="text-xs font-bold text-sky-fg">
                  {t('Agenda Tanggal Dipilih', 'Selected Day Agenda')}
                </p>
                <h3 className="text-base font-display font-bold text-ink mt-0.5 capitalize">
                  {selectedDateFormatted}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openCreateEvent('class')}
                aria-label={t('Tambah agenda pada tanggal ini', 'Add event on this date')}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-sky-tint text-sky-fg border border-sky-border hover:brightness-95 transition-all shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {selectedDayItems.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center">
                <PipuMascot
                  mood="calendar"
                  size="md"
                  label={t('Tidak ada agenda tanggal ini', 'No events on this date')}
                />
                <p className="mt-3 text-sm font-semibold text-ink">
                  {t('Belum ada kegiatan', 'No scheduled items')}
                </p>
                <p className="text-xs text-muted mt-1">
                  {t(
                    'Tambahkan jadwal kuliah, deadline, atau kegiatan akademik pada tanggal ini.',
                    'Add a class schedule, deadline, or campus activity for this date.',
                  )}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openCreateEvent('class')}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-sky-fg bg-sky-tint border border-sky-border hover:brightness-95 rounded-xl transition-all"
                  >
                    + {t('Jadwal Kuliah', 'Class')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateEvent('event')}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border hover:brightness-95 rounded-xl transition-all"
                  >
                    + {t('Kegiatan', 'Event')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">{selectedDayItems.map(renderAgendaItemCard)}</div>
            )}
          </section>
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <section className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
            {weekDays.map((day) => {
              const isToday = day.iso === todayISO;
              const isSelected = day.iso === selectedDate;
              return (
                <div
                  key={day.iso}
                  className={`tasku-card rounded-[20px] p-4 flex flex-col justify-between ${
                    isSelected ? 'border-violet-border ring-1 ring-violet-border/60' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-line">
                      <button
                        type="button"
                        onClick={() => setSelectedDate(day.iso)}
                        className="text-left"
                      >
                        <p className="text-xs font-semibold text-muted">{day.weekdayLabel}</p>
                        <p
                          className={`text-sm font-display font-bold tabular-nums ${
                            isToday ? 'text-violet-fg' : 'text-ink'
                          }`}
                        >
                          {day.dayNumber} {day.monthShort}
                          {isToday && ` · ${t('Hari Ini', 'Today')}`}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateEvent('class', day.iso)}
                        aria-label={t(`Tambah agenda ${day.iso}`, `Add event ${day.iso}`)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-sky-tint text-sky-fg hover:brightness-95 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {day.items.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">
                        {t('Tidak ada agenda', 'No items')}
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {day.items.map((item) => {
                          const meta = CATEGORY_META[item.category];
                          const dMeta = item.deadlineMeta;
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-xl border space-y-1 ${
                                dMeta?.isOverdue
                                  ? 'border-danger-border bg-danger-tint/45'
                                  : 'border-line bg-surface-subtle'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`text-[10px] font-bold ${
                                    dMeta ? dMeta.textColorClass : meta.textClass
                                  }`}
                                >
                                  {dMeta
                                    ? `${t('Tugas', 'Task')} · ${dMeta.badgeLabel}`
                                    : language === 'en'
                                      ? meta.labelEn
                                      : meta.labelId}
                                </span>
                                {item.source === 'event' && item.rawEvent && (
                                  <button
                                    type="button"
                                    onClick={() => openEditEvent(item.rawEvent!)}
                                    aria-label={`Edit ${item.title}`}
                                    className="p-1 text-muted hover:text-ink"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <p
                                className={`text-xs font-semibold leading-snug ${
                                  dMeta?.isCompleted
                                    ? 'line-through text-muted'
                                    : dMeta?.isOverdue
                                      ? 'text-danger-fg'
                                      : 'text-ink'
                                }`}
                              >
                                {item.source === 'task' ? `Deadline: ${item.title}` : item.title}
                              </p>
                              <p className="text-[11px] font-mono text-muted tabular-nums">
                                {item.timeLabel}
                                {dMeta && !dMeta.isCompleted ? ` · ${dMeta.relativeText}` : ''}
                              </p>
                              {item.location && (
                                <p className="text-[11px] text-muted truncate">{item.location}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <section className="tasku-card rounded-[20px] p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
            <div>
              <p className="text-xs font-bold text-sky-fg">
                {t('Agenda Harian Lengkap', 'Full Daily Agenda')}
              </p>
              <h3 className="text-lg font-display font-bold text-ink capitalize mt-0.5">
                {selectedDateFormatted}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openCreateEvent('class', selectedDate)}
                className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-sky-fg bg-sky-tint border border-sky-border hover:brightness-95 rounded-xl transition-all"
              >
                + {t('Jadwal Kuliah', 'Class Schedule')}
              </button>
              <button
                type="button"
                onClick={() => openCreateEvent('deadline', selectedDate)}
                className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-coral-fg bg-coral-tint border border-coral-border hover:brightness-95 rounded-xl transition-all"
              >
                + {t('Deadline Khusus', 'Custom Deadline')}
              </button>
              <button
                type="button"
                onClick={() => openCreateEvent('event', selectedDate)}
                className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border hover:brightness-95 rounded-xl transition-all"
              >
                + {t('Kegiatan', 'Campus Event')}
              </button>
            </div>
          </div>

          {selectedDayItems.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-line rounded-2xl flex flex-col items-center">
              <PipuMascot
                mood="calendar"
                size="md"
                label={t('Tidak ada agenda harian', 'No daily agenda')}
              />
              <p className="mt-3 text-sm font-semibold text-ink">
                {t('Belum ada agenda pada tanggal ini', 'Nothing scheduled on this date')}
              </p>
              <p className="text-xs text-muted mt-1 max-w-md mx-auto">
                {t(
                  'Tambahkan jadwal kelas atau kegiatan akademik agar hari Anda terstruktur dan tersinkron dengan Dashboard.',
                  'Add class times or campus activities so your day stays synced with the Dashboard.',
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedDayItems.map(renderAgendaItemCard)}
            </div>
          )}
        </section>
      )}

      {/* Add / Edit Event Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingEvent
            ? t('Edit Agenda Kalender', 'Edit Calendar Event')
            : t('Tambah Agenda Kalender', 'Add Calendar Event')
        }
        subtitle={t(
          'Simpan jadwal kuliah, batas waktu khusus, atau kegiatan akademik Anda.',
          'Save class schedules, custom deadlines, or campus events.',
        )}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-danger-tint border border-danger-border text-xs font-medium text-danger-fg">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="evt-title" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Nama Mata Kuliah / Kegiatan', 'Course / Event Title')}
            </label>
            <input
              id="evt-title"
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={t(
                'Contoh: Kuliah Basis Data Lanjut',
                'Example: Advanced Databases Lecture',
              )}
              className="tasku-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="evt-category" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Kategori', 'Category')}
              </label>
              <select
                id="evt-category"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as EventCategory)}
                className="tasku-input"
              >
                <option value="class">{t('Jadwal Kuliah', 'Class Schedule')}</option>
                <option value="deadline">{t('Deadline Tugas', 'Task Deadline')}</option>
                <option value="event">{t('Kegiatan Akademik', 'Campus Event')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="evt-date" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Tanggal', 'Date')}
              </label>
              <input
                id="evt-date"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="tasku-input tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="evt-start" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Waktu Mulai', 'Start Time')}
              </label>
              <input
                id="evt-start"
                type="time"
                value={formStartTime}
                onChange={(e) => setFormStartTime(e.target.value)}
                className="tasku-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="evt-end" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Waktu Selesai', 'End Time')}
              </label>
              <input
                id="evt-end"
                type="time"
                value={formEndTime}
                onChange={(e) => setFormEndTime(e.target.value)}
                className="tasku-input tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="evt-location" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Ruangan / Lokasi', 'Room / Location')}
            </label>
            <input
              id="evt-location"
              type="text"
              value={formLocation}
              onChange={(e) => setFormLocation(e.target.value)}
              placeholder={t(
                'Contoh: Gedung Labtek V · Ruang 302',
                'Example: Engineering Building · Room 302',
              )}
              className="tasku-input"
            />
          </div>

          <div>
            <label htmlFor="evt-notes" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Catatan Tambahan', 'Additional Notes')}
            </label>
            <textarea
              id="evt-notes"
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder={t(
                'Materi yang perlu disiapkan atau tautan pertemuan...',
                'Topics to prepare or room notes...',
              )}
              className="tasku-input resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={savingEvent}
              className="tasku-btn-secondary"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button type="submit" disabled={savingEvent} className="tasku-btn-primary">
              {savingEvent
                ? t('Menyimpan...', 'Saving...')
                : editingEvent
                  ? t('Simpan Perubahan', 'Save Changes')
                  : t('Simpan Agenda', 'Save Event')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
