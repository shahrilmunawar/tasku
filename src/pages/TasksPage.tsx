import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Eye,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { Modal } from '../components/ui/Modal';
import { PipuMascot } from '../components/brand/PipuMascot';
import { parseDeadlineTimestamp } from '../services/reminders';
import { getSafeExternalHref } from '../utils/urlValidation';
import { formatDateLocalized, getDeadlineDisplayMetaLocalized } from '../utils/i18n';
import { TaskItem, TaskPriority, TaskStatus } from '../types/academic';

const STATUS_FILTERS: Array<'All' | TaskStatus> = ['All', 'To Do', 'In Progress', 'Completed'];
const PRIORITY_FILTERS: Array<'All' | TaskPriority> = ['All', 'High', 'Medium', 'Low'];
type DeadlineFilter = 'all' | 'today' | 'overdue' | 'urgent';

export function TasksPage() {
  const {
    user,
    tasks,
    nowMs,
    addTask,
    updateTask,
    deleteTask,
    requestConfirm,
    taskFilterPreset,
    setTaskFilterPreset,
    setActivePage,
  } = useApp();
  const { language, t } = useLanguage();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>(taskFilterPreset);
  const [priorityFilter, setPriorityFilter] = useState<'All' | TaskPriority>('All');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');

  useEffect(() => {
    setStatusFilter(taskFilterPreset);
  }, [taskFilterPreset]);

  const handleStatusChange = (st: 'All' | TaskStatus) => {
    setStatusFilter(st);
    setTaskFilterPreset(st);
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  const leadMinutes = user?.reminderLeadMinutes ?? 60;

  const detailTask = useMemo(
    () => (detailTaskId ? tasks.find((item) => item.id === detailTaskId) ?? null : null),
    [detailTaskId, tasks],
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((item) => {
        if (statusFilter !== 'All' && item.status !== statusFilter) return false;
        if (priorityFilter !== 'All' && item.priority !== priorityFilter) return false;
        if (deadlineFilter !== 'all') {
          const meta = getDeadlineDisplayMetaLocalized(item, nowMs, leadMinutes, language);
          if (deadlineFilter === 'today' && !meta.isDueToday) return false;
          if (deadlineFilter === 'overdue' && !meta.isOverdue) return false;
          if (
            deadlineFilter === 'urgent' &&
            meta.tier !== 'overdue' &&
            meta.tier !== 'due-now' &&
            meta.tier !== 'h1' &&
            meta.tier !== 'h3'
          ) {
            return false;
          }
        }
        if (q) {
          const match =
            item.title.toLowerCase().includes(q) ||
            item.course.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        return parseDeadlineTimestamp(a.deadline) - parseDeadlineTimestamp(b.deadline);
      });
  }, [tasks, search, statusFilter, priorityFilter, deadlineFilter, nowMs, leadMinutes, language]);

  const progress = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((item) => item.status === 'Completed').length;
    let overdue = 0;
    let dueToday = 0;
    for (const item of tasks) {
      const meta = getDeadlineDisplayMetaLocalized(item, nowMs, leadMinutes, language);
      if (meta.isOverdue) overdue += 1;
      if (meta.isDueToday) dueToday += 1;
    }
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, overdue, dueToday, percent };
  }, [tasks, nowMs, leadMinutes, language]);

  const openCreateModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setDetailTaskId(null);
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleDelete = (task: TaskItem) => {
    requestConfirm({
      title: t('Hapus Tugas?', 'Delete Task?'),
      message: t(
        `Tugas "${task.title}" akan dihapus secara permanen dari daftar dan kalender Anda.`,
        `Task "${task.title}" will be permanently removed from your list and calendar.`,
      ),
      confirmLabel: t('Hapus Tugas', 'Delete Task'),
      tone: 'danger',
      onConfirm: async () => {
        const res = await deleteTask(task.id);
        if (res.ok && detailTaskId === task.id) {
          setDetailTaskId(null);
        }
        return res;
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Progress Overview */}
      <section className="tasku-card rounded-[20px] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-coral-tint border border-coral-border/70 items-center justify-center shrink-0">
              <PipuMascot mood="deadline" size="sm" />
            </div>
            <div>
              <h2 className="text-xl font-display font-bold text-ink">
                {t('Manajemen Tugas Kuliah', 'Academic Task Manager')}
              </h2>
              <p className="text-sm text-muted mt-0.5">
                {t(
                  'Klik judul atau ikon Detail untuk melihat deskripsi, prioritas, pengingat H-3/H-1, dan lampiran tugas.',
                  'Click a title or Detail icon to inspect notes, priority, H-3/H-1 reminders, and safe attachments.',
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('profile')}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-amber-fg bg-amber-tint border border-amber-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap shrink-0"
            >
              <BellRing className="w-4 h-4 text-amber-fg" />
              <span>{t('Pengaturan Pengingat', 'Reminder Settings')}</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="tasku-btn-primary min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Tambah Tugas', 'Add Task')}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium mb-2">
            <span className="text-muted">
              {t('Progres Keseluruhan Tugas', 'Overall Task Progress')}
              {progress.dueToday > 0 && (
                <span className="ml-2 text-sky-fg font-semibold tabular-nums">
                  · {progress.dueToday} {t('hari ini', 'today')}
                </span>
              )}
              {progress.overdue > 0 && (
                <span className="ml-2 text-danger-fg font-semibold tabular-nums">
                  · {progress.overdue} {t('terlambat', 'overdue')}
                </span>
              )}
            </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {progress.done}/{progress.total} {t('selesai', 'done')} ({progress.percent}%)
            </span>
          </div>
          <div className="h-2.5 w-full bg-surface-subtle border border-line rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-brand via-sky-brand to-teal-brand rounded-full transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="tasku-card rounded-[20px] p-4 space-y-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0 max-w-md">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'Cari judul tugas, mata kuliah, atau deskripsi...',
                'Search task title, course, or description...',
              )}
              className="tasku-input min-h-[42px] pl-10 pr-4"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-surface-subtle border border-line rounded-xl overflow-x-auto max-w-full">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-surface text-violet-fg border border-violet-border/80 shadow-2xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {st === 'All' ? t('Semua Status', 'All Status') : st}
                </button>
              ))}
            </div>

            <select
              aria-label={t('Filter prioritas', 'Filter priority')}
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | TaskPriority)}
              className="tasku-input w-auto min-h-[40px] px-3 py-2 text-xs font-medium"
            >
              {PRIORITY_FILTERS.map((pr) => (
                <option key={pr} value={pr}>
                  {pr === 'All'
                    ? t('Semua Prioritas', 'All Priorities')
                    : `${t('Prioritas', 'Priority')}: ${pr}`}
                </option>
              ))}
            </select>

            <select
              aria-label={t('Filter tenggat', 'Filter deadline')}
              value={deadlineFilter}
              onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
              className="tasku-input w-auto min-h-[40px] px-3 py-2 text-xs font-medium"
            >
              <option value="all">{t('Semua Tenggat', 'All Deadlines')}</option>
              <option value="today">{t('Jatuh Tempo Hari Ini', 'Due Today')}</option>
              <option value="overdue">{t('Terlambat', 'Overdue')}</option>
              <option value="urgent">
                {t('Mendekati Tenggat (H-3 / H-1)', 'Approaching (H-3 / H-1)')}
              </option>
            </select>
          </div>
        </div>
      </section>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div className="tasku-card rounded-[20px] p-10 sm:p-12 text-center flex flex-col items-center">
          <PipuMascot mood="cheer" size="lg" label={t('PIPU menyemangati Anda', 'PIPU cheers you on')} />
          <h3 className="mt-4 text-base font-display font-bold text-ink">
            {tasks.length === 0
              ? t('Belum ada tugas tercatat', 'No tasks recorded yet')
              : t('Tidak ada tugas yang sesuai filter', 'No matching tasks found')}
          </h3>
          <p className="mt-1 text-sm text-muted max-w-md mx-auto">
            {tasks.length === 0
              ? t(
                  'Mulai tambahkan tugas perkuliahan pertama Anda untuk melacak deadline, lampiran, dan progres bersama PIPU.',
                  'Add your first assignment to track deadlines, references, and progress with PIPU.',
                )
              : t(
                  'Coba ubah kata kunci pencarian atau atur ulang filter status dan prioritas.',
                  'Try adjusting your search keywords or resetting status and priority filters.',
                )}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {tasks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  handleStatusChange('All');
                  setPriorityFilter('All');
                  setDeadlineFilter('all');
                }}
                className="tasku-btn-secondary"
              >
                {t('Reset Filter', 'Reset Filters')}
              </button>
            )}
            <button type="button" onClick={openCreateModal} className="tasku-btn-primary px-5">
              {t('Tambah Tugas Baru', 'Add New Task')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const deadlineInfo = getDeadlineDisplayMetaLocalized(
              task,
              nowMs,
              leadMinutes,
              language,
            );
            const isCompleted = task.status === 'Completed';
            const attachmentsCount = task.attachments?.length ?? 0;
            const priorityTextColor =
              task.priority === 'High'
                ? 'text-coral-fg'
                : task.priority === 'Medium'
                  ? 'text-amber-fg'
                  : 'text-muted';

            return (
              <article
                key={task.id}
                className={`border rounded-[20px] p-4 sm:p-5 transition-colors shadow-2xs ${
                  deadlineInfo.isOverdue
                    ? 'bg-danger-tint/40 border-danger-border'
                    : isCompleted
                      ? 'bg-teal-tint/30 border-teal-border'
                      : 'bg-surface border-line hover:border-violet-border'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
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
                      className="min-w-[44px] min-h-[44px] -m-2.5 flex items-center justify-center shrink-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                          isCompleted
                            ? 'bg-teal-brand border-teal-border text-white'
                            : 'border-line-strong hover:border-violet-brand text-transparent bg-surface-elevated'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setDetailTaskId(task.id)}
                        className={`text-left text-base font-bold leading-snug hover:text-violet-fg transition-colors ${
                          isCompleted ? 'line-through text-muted' : 'text-ink'
                        }`}
                      >
                        {task.title}
                      </button>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span className="font-semibold text-ink">{task.course}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${priorityTextColor}`}>
                          {t('Prioritas', 'Priority')} {task.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDateLocalized(task.deadline, language, true)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${deadlineInfo.textColorClass}`}
                        >
                          {deadlineInfo.isOverdue && <AlertTriangle className="w-3 h-3" />}
                          {deadlineInfo.badgeLabel} ({deadlineInfo.relativeText})
                        </span>
                        {attachmentsCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-violet-fg font-medium tabular-nums">
                              <Paperclip className="w-3 h-3" />
                              {attachmentsCount} {t('lampiran', 'attachments')}
                            </span>
                          </>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-2 text-sm text-muted line-clamp-2 leading-relaxed">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-start">
                    <select
                      aria-label={t(`Ubah status ${task.title}`, `Change status ${task.title}`)}
                      value={task.status}
                      onChange={(e) =>
                        updateTask(task.id, { status: e.target.value as TaskStatus })
                      }
                      className="tasku-input w-auto min-h-[40px] px-2.5 py-1.5 text-xs font-medium"
                    >
                      <option value="To Do">To Do</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setDetailTaskId(task.id)}
                      aria-label={`Detail ${task.title}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1 px-2.5 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border/75 hover:brightness-95 rounded-xl transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('Detail', 'Details')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(task)}
                      aria-label={`Edit ${task.title}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-muted hover:text-ink hover:bg-surface-hover rounded-xl transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(task)}
                      aria-label={t(`Hapus ${task.title}`, `Delete ${task.title}`)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-muted hover:text-danger-fg hover:bg-danger-tint rounded-xl transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Task Detail Modal */}
      <Modal
        isOpen={Boolean(detailTask)}
        onClose={() => setDetailTaskId(null)}
        title={detailTask?.title ?? t('Detail Tugas', 'Task Details')}
        subtitle={detailTask ? `${detailTask.course} · Status ${detailTask.status}` : undefined}
        maxWidthClass="max-w-xl"
      >
        {detailTask && (() => {
          const deadlineInfo = getDeadlineDisplayMetaLocalized(
            detailTask,
            nowMs,
            leadMinutes,
            language,
          );
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pb-4 border-b border-line">
                <div>
                  <span className="text-muted block">{t('Mata Kuliah', 'Course')}</span>
                  <span className="font-semibold text-ink mt-0.5 block">{detailTask.course}</span>
                </div>
                <div>
                  <span className="text-muted block">{t('Prioritas', 'Priority')}</span>
                  <span
                    className={`font-semibold mt-0.5 block ${
                      detailTask.priority === 'High'
                        ? 'text-coral-fg'
                        : detailTask.priority === 'Medium'
                          ? 'text-amber-fg'
                          : 'text-muted'
                    }`}
                  >
                    {detailTask.priority}
                  </span>
                </div>
                <div>
                  <span className="text-muted block">Deadline</span>
                  <span className="font-mono font-medium text-ink mt-0.5 block tabular-nums">
                    {formatDateLocalized(detailTask.deadline, language, true)}
                  </span>
                </div>
                <div>
                  <span className="text-muted block">{t('Pengingat', 'Reminder')}</span>
                  <span className={`font-semibold mt-0.5 block ${deadlineInfo.textColorClass}`}>
                    {deadlineInfo.badgeLabel} · {deadlineInfo.relativeText}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-muted mb-1.5">
                  {t('Deskripsi Tugas', 'Task Description')}
                </h4>
                {detailTask.description ? (
                  <p className="text-sm text-ink whitespace-pre-line leading-relaxed bg-surface-subtle border border-line rounded-xl p-3.5">
                    {detailTask.description}
                  </p>
                ) : (
                  <p className="text-xs text-muted italic">
                    {t(
                      'Belum ada deskripsi tambahan. Klik Edit untuk menambahkan rincian tugas.',
                      'No additional description yet. Click Edit to add task details.',
                    )}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold text-muted mb-2 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-violet-fg" />
                  <span>
                    {t('Lampiran', 'Attachments')} ({detailTask.attachments?.length ?? 0})
                  </span>
                </h4>
                {!detailTask.attachments || detailTask.attachments.length === 0 ? (
                  <p className="text-xs text-muted italic">
                    {t(
                      'Belum ada lampiran tautan atau berkas materi.',
                      'No attachment links or course references yet.',
                    )}
                  </p>
                ) : (
                  <ul className="divide-y divide-line border border-line rounded-xl bg-surface-elevated">
                    {detailTask.attachments.map((att) => {
                      const safeHref = getSafeExternalHref(att.url);
                      return (
                        <li key={att.id}>
                          {safeHref ? (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-medium text-violet-fg hover:bg-surface-subtle transition-colors"
                            >
                              <span className="truncate">{att.name}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ) : (
                            <div className="min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-danger-fg bg-danger-tint/40">
                              <span className="truncate font-medium">{att.name}</span>
                              <span className="shrink-0 font-semibold">
                                {t('Tautan tidak aman diblokir', 'Unsafe URL blocked')}
                              </span>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <CalendarClock className="w-3.5 h-3.5" />
                  <select
                    aria-label={t('Ubah status tugas', 'Change task status')}
                    value={detailTask.status}
                    onChange={(e) =>
                      updateTask(detailTask.id, { status: e.target.value as TaskStatus })
                    }
                    className="tasku-input w-auto min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(detailTask)}
                    className="tasku-btn-primary min-h-[40px] px-3.5 py-2 text-xs"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{t('Edit Tugas', 'Edit Task')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(detailTask)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-danger-fg bg-danger-tint border border-danger-border hover:brightness-95 rounded-xl transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('Hapus', 'Delete')}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>

      <TaskFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingTask={editingTask}
        onSubmit={(data) => {
          if (editingTask) {
            return updateTask(editingTask.id, data);
          }
          return addTask(data);
        }}
      />
    </div>
  );
}
