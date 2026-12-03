import React, { useEffect, useState } from 'react';
import { Link2, Paperclip, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  PersistResult,
  TaskAttachment,
  TaskItem,
  TaskPriority,
  TaskStatus,
  formatLocalDateISO,
} from '../../types/academic';
import { toDateTimeLocalInputValue } from '../../services/reminders';
import { generateId } from '../../services/storage';
import { validateSafeAttachmentUrl } from '../../utils/urlValidation';
import { Modal } from '../ui/Modal';

interface TaskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTask?: TaskItem | null;
  onSubmit: (data: {
    title: string;
    description: string;
    course: string;
    deadline: string;
    priority: TaskPriority;
    status: TaskStatus;
    attachments: TaskAttachment[];
  }) => Promise<PersistResult> | PersistResult | void;
}

export function TaskFormModal({ isOpen, onClose, editingTask, onSubmit }: TaskFormModalProps) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [attName, setAttName] = useState('');
  const [attUrl, setAttUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSaving(false);
    setAttName('');
    setAttUrl('');
    if (editingTask) {
      setTitle(editingTask.title);
      setCourse(editingTask.course);
      setDescription(editingTask.description);
      setDeadline(toDateTimeLocalInputValue(editingTask.deadline) || editingTask.deadline);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setAttachments(editingTask.attachments ?? []);
    } else {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setTitle('');
      setCourse('');
      setDescription('');
      setDeadline(`${formatLocalDateISO(tomorrow)}T23:59`);
      setPriority('Medium');
      setStatus('To Do');
      setAttachments([]);
    }
  }, [isOpen, editingTask]);

  const handleAddAttachment = () => {
    const rawUrl = attUrl.trim();
    if (!rawUrl) {
      setError(
        t(
          'Masukkan tautan lampiran terlebih dahulu (misal link Google Drive / PDF / materi).',
          'Enter an attachment link first (e.g., Google Drive / PDF / study link).',
        ),
      );
      return;
    }
    const urlCheck = validateSafeAttachmentUrl(rawUrl, { allowImplicitHttps: true });
    if (!urlCheck.ok) {
      setError(urlCheck.error);
      return;
    }
    if (attachments.length >= 10) {
      setError(t('Maksimal 10 lampiran per tugas.', 'Maximum 10 attachments per task.'));
      return;
    }
    setError('');
    const safeUrl = urlCheck.url;
    setAttachments((prev) => [
      ...prev,
      {
        id: generateId('att'),
        name: attName.trim() || safeUrl.replace(/^https?:\/\//, '').slice(0, 60),
        url: safeUrl,
      },
    ]);
    setAttName('');
    setAttUrl('');
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError(t('Judul tugas wajib diisi.', 'Task title is required.'));
      return;
    }
    if (!course.trim()) {
      setError(t('Nama mata kuliah wajib diisi.', 'Course name is required.'));
      return;
    }
    if (!deadline) {
      setError(t('Tanggal & waktu deadline wajib ditentukan.', 'Deadline date & time is required.'));
      return;
    }

    const validatedAttachments: TaskAttachment[] = [];
    for (const att of attachments) {
      const check = validateSafeAttachmentUrl(att.url, { allowImplicitHttps: false });
      if (!check.ok) {
        setError(
          t(
            `Lampiran "${att.name}" tidak valid: ${check.error}`,
            `Attachment "${att.name}" is invalid: ${check.error}`,
          ),
        );
        return;
      }
      validatedAttachments.push({ ...att, url: check.url });
    }

    setSaving(true);
    try {
      const result = await onSubmit({
        title,
        description,
        course,
        deadline,
        priority,
        status,
        attachments: validatedAttachments,
      });

      if (result && result.ok === false) {
        setError(
          result.error ??
            t('Gagal menyimpan tugas ke server. Coba lagi.', 'Failed to save task to server. Please try again.'),
        );
        return;
      }

      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingTask
          ? t('Edit Tugas Akademik', 'Edit Academic Task')
          : t('Tambah Tugas Baru', 'Add New Task')
      }
      subtitle={t(
        'Lengkapi detail tugas dan lampiran agar tenggat waktu terpantau di Dashboard dan kalender.',
        'Add task details and links so deadlines stay tracked on your Dashboard and calendar.',
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-danger-tint border border-danger-border text-xs font-medium text-danger-fg">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="task-title" className="block text-xs font-semibold text-ink mb-1.5">
            {t('Judul Tugas', 'Task Title')}
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('Contoh: Laporan Praktikum Basis Data', 'Example: Database Lab Report')}
            className="tasku-input"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="task-course" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Mata Kuliah', 'Course')}
            </label>
            <input
              id="task-course"
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder={t('Contoh: Basis Data Lanjut', 'Example: Advanced Databases')}
              className="tasku-input"
            />
          </div>

          <div>
            <label htmlFor="task-deadline" className="block text-xs font-semibold text-ink mb-1.5">
              Deadline
            </label>
            <input
              id="task-deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="tasku-input tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="task-priority" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Prioritas', 'Priority')}
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="tasku-input"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-status" className="block text-xs font-semibold text-ink mb-1.5">
              Status
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="tasku-input"
            >
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="task-desc" className="block text-xs font-semibold text-ink mb-1.5">
            {t('Deskripsi / Instruksi Tugas', 'Description / Task Instructions')}
          </label>
          <textarea
            id="task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t(
              'Tuliskan rincian instruksi, kriteria penilaian, atau pembagian tugas kelompok...',
              'Write assignment details, grading rubric, or group task breakdown...',
            )}
            className="tasku-input resize-none"
          />
        </div>

        {/* Attachments */}
        <div className="tasku-card-subtle p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Paperclip className="w-3.5 h-3.5 text-violet-fg" />
              <span>
                {t('Lampiran / Referensi', 'Attachments / Links')} ({attachments.length}/10)
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={attName}
              onChange={(e) => setAttName(e.target.value)}
              placeholder={t('Nama lampiran (opsional)', 'Label (optional)')}
              aria-label={t('Nama lampiran', 'Attachment name')}
              className="sm:col-span-5 tasku-input !py-2 !px-3 !text-xs"
            />
            <input
              type="url"
              value={attUrl}
              onChange={(e) => setAttUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              aria-label={t('Tautan lampiran', 'Attachment URL')}
              className="sm:col-span-5 tasku-input !py-2 !px-3 !text-xs"
            />
            <button
              type="button"
              onClick={handleAddAttachment}
              className="sm:col-span-2 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-violet-fg bg-violet-tint border border-violet-border hover:brightness-95 rounded-xl transition-all whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Tambah', 'Add')}</span>
            </button>
          </div>

          {attachments.length > 0 && (
            <ul className="divide-y divide-line bg-surface border border-line rounded-xl">
              {attachments.map((att) => (
                <li
                  key={att.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-violet-fg shrink-0" />
                    <span className="font-medium text-ink truncate">{att.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    aria-label={t(`Hapus lampiran ${att.name}`, `Remove attachment ${att.name}`)}
                    className="p-1.5 text-muted hover:text-danger-fg rounded-md shrink-0 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="tasku-btn-secondary"
          >
            {t('Batal', 'Cancel')}
          </button>
          <button type="submit" disabled={saving} className="tasku-btn-primary">
            {saving
              ? t('Menyimpan...', 'Saving...')
              : editingTask
                ? t('Simpan Perubahan', 'Save Changes')
                : t('Tambah Tugas', 'Add Task')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
