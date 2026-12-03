import React, { useMemo, useState } from 'react';
import {
  FolderOpen,
  LayoutGrid,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import { Modal } from '../components/ui/Modal';
import { PipuMascot } from '../components/brand/PipuMascot';
import { NoteItem } from '../types/academic';
import { formatDateLocalized } from '../utils/i18n';

const TOP_BAR_ACCENTS = [
  'bg-violet-brand',
  'bg-teal-brand',
  'bg-sky-brand',
  'bg-amber-brand',
];

export function NotesPage() {
  const { notes, addNote, updateNote, deleteNote, requestConfirm } = useApp();
  const { language, t } = useLanguage();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [viewMode, setViewMode] = useState<'grid' | 'grouped'>('grid');

  // Detail preview modal
  const [detailNote, setDetailNote] = useState<NoteItem | null>(null);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(notes.map((n) => n.category).filter(Boolean))).sort();
    return ['All', ...unique];
  }, [notes]);

  const existingCategoryChoices = useMemo(
    () => categories.filter((c) => c !== 'All'),
    [categories],
  );

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (selectedCategory !== 'All' && note.category !== selectedCategory) return false;
        if (q) {
          const hit =
            note.title.toLowerCase().includes(q) ||
            note.content.toLowerCase().includes(q) ||
            note.category.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
          return a.isPinned ? -1 : 1;
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, search, selectedCategory]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => Boolean(n.isPinned)),
    [filteredNotes],
  );

  const regularNotes = useMemo(
    () => filteredNotes.filter((n) => !n.isPinned),
    [filteredNotes],
  );

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, NoteItem[]>();
    for (const note of filteredNotes) {
      const cat = note.category || t('Umum', 'General');
      const arr = map.get(cat) ?? [];
      arr.push(note);
      map.set(cat, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredNotes, t]);

  const openCreateModal = () => {
    setEditingNote(null);
    setTitle('');
    setCategory(selectedCategory !== 'All' ? selectedCategory : '');
    setContent('');
    setIsPinned(false);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (note: NoteItem) => {
    setDetailNote(null);
    setEditingNote(note);
    setTitle(note.title);
    setCategory(note.category);
    setContent(note.content);
    setIsPinned(Boolean(note.isPinned));
    setError('');
    setModalOpen(true);
  };

  const handleTogglePin = async (note: NoteItem) => {
    const nextPinned = !note.isPinned;
    const res = await updateNote(note.id, { isPinned: nextPinned });
    if (res.ok && detailNote?.id === note.id) {
      setDetailNote({ ...note, isPinned: nextPinned });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError(t('Judul catatan wajib diisi.', 'Note title is required.'));
      return;
    }
    if (!content.trim()) {
      setError(t('Isi catatan tidak boleh kosong.', 'Note content cannot be empty.'));
      return;
    }

    const payload = {
      title: title.trim(),
      content: content.trim(),
      category: category.trim() || t('Umum', 'General'),
      isPinned,
    };

    setSavingNote(true);
    try {
      const res = editingNote
        ? await updateNote(editingNote.id, payload)
        : await addNote(payload);

      if (!res.ok) {
        setError(
          res.error ??
            t('Gagal menyimpan catatan ke server.', 'Failed to save note to the server.'),
        );
        return;
      }
      setModalOpen(false);
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = (note: NoteItem) => {
    requestConfirm({
      title: t('Hapus Catatan?', 'Delete Note?'),
      message: t(
        `Catatan "${note.title}" akan dihapus secara permanen.`,
        `Note "${note.title}" will be permanently deleted.`,
      ),
      confirmLabel: t('Hapus Catatan', 'Delete Note'),
      tone: 'danger',
      onConfirm: async () => {
        const res = await deleteNote(note.id);
        if (res.ok && detailNote?.id === note.id) {
          setDetailNote(null);
        }
        return res;
      },
    });
  };

  const renderNoteCard = (note: NoteItem, idx: number) => {
    const barClass = note.isPinned
      ? 'bg-coral-brand'
      : TOP_BAR_ACCENTS[idx % TOP_BAR_ACCENTS.length];
    return (
      <article
        key={note.id}
        className={`bg-surface border rounded-[20px] overflow-hidden flex flex-col justify-between transition-colors shadow-xs ${
          note.isPinned ? 'border-coral-border' : 'border-line hover:border-violet-border'
        }`}
      >
        <div className={`h-2 w-full ${barClass}`} />
        <div className="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-violet-fg truncate">{note.category}</span>
                  {note.isPinned && (
                    <span className="text-[10px] font-bold text-coral-fg">
                      · {t('Disematkan', 'Pinned')}
                    </span>
                  )}
                </div>
                <h4 className="mt-1 text-base font-display font-bold text-ink leading-snug">
                  <button
                    type="button"
                    onClick={() => setDetailNote(note)}
                    className="text-left hover:text-violet-fg transition-colors"
                  >
                    {note.title}
                  </button>
                </h4>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePin(note)}
                  aria-label={
                    note.isPinned
                      ? t(`Lepas sematan ${note.title}`, `Unpin ${note.title}`)
                      : t(`Sematkan ${note.title}`, `Pin ${note.title}`)
                  }
                  title={
                    note.isPinned
                      ? t('Lepas sematan', 'Unpin note')
                      : t('Sematkan catatan', 'Pin note')
                  }
                  className={`p-2 rounded-lg transition-colors ${
                    note.isPinned
                      ? 'text-coral-fg bg-coral-tint hover:brightness-95'
                      : 'text-muted hover:text-violet-fg hover:bg-surface-subtle'
                  }`}
                >
                  {note.isPinned ? (
                    <PinOff className="w-3.5 h-3.5" />
                  ) : (
                    <Pin className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(note)}
                  aria-label={t(`Edit ${note.title}`, `Edit ${note.title}`)}
                  className="p-2 text-muted hover:text-ink hover:bg-surface-subtle rounded-lg transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(note)}
                  aria-label={t(`Hapus ${note.title}`, `Delete ${note.title}`)}
                  className="p-2 text-muted hover:text-danger-fg hover:bg-danger-tint rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p className="mt-3 text-sm text-muted whitespace-pre-line line-clamp-4 leading-relaxed">
              {note.content}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-line flex items-center justify-between gap-2 text-[11px] text-muted">
            <span className="font-mono tabular-nums">
              {t('Diperbarui:', 'Updated:')} {formatDateLocalized(note.updatedAt, language)}
            </span>
            <button
              type="button"
              onClick={() => setDetailNote(note)}
              className="font-semibold text-violet-fg hover:underline"
            >
              {t('Baca Detail', 'Read Note')}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="relative overflow-hidden bg-surface border border-line rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs transition-colors">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amber-brand/12 dark:bg-amber-brand/14 blur-2xl"
        />
        <div className="relative z-10 flex items-center gap-4">
          <div className="hidden sm:flex w-16 h-16 rounded-2xl bg-amber-tint border border-amber-border/75 items-center justify-center shrink-0">
            <PipuMascot mood="notes" size="sm" />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold text-ink">
              {t('Catatan Kuliah', 'Course Notes')}
            </h2>
            <p className="text-sm text-muted mt-0.5">
              {t(
                'Kelompokkan rangkuman berdasarkan kategori mata kuliah, sematkan catatan penting, dan edit kapan saja.',
                'Organize summaries by course category, pin key notes to the top, and edit anytime.',
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="relative z-10 tasku-btn-primary min-h-[44px] shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>{t('Catatan Baru', 'New Note')}</span>
        </button>
      </section>

      {/* Search, Category Filter & Grouping View Toggle */}
      <section className="tasku-card rounded-[20px] p-4 space-y-3 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'Cari judul, isi catatan, atau kategori...',
                'Search title, note content, or category...',
              )}
              className="tasku-input min-h-[42px] pl-10 pr-4"
            />
          </div>

          <div className="inline-flex p-1 bg-canvas border border-line rounded-xl self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                viewMode === 'grid'
                  ? 'bg-surface text-violet-fg border border-violet-border/70 shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{t('Semua Catatan', 'All Notes')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                viewMode === 'grouped'
                  ? 'bg-surface text-violet-fg border border-violet-border/70 shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t('Per Kategori', 'By Category')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-primary-bg text-primary-ink shadow-xs'
                  : 'bg-surface-subtle text-muted border border-line hover:text-ink'
              }`}
            >
              {cat === 'All' ? t('Semua Kategori', 'All Categories') : cat}
            </button>
          ))}
        </div>
      </section>

      {/* Notes Content */}
      {filteredNotes.length === 0 ? (
        <div className="tasku-card rounded-[20px] p-12 text-center flex flex-col items-center">
          <PipuMascot mood="notes" size="md" />
          <h3 className="mt-4 text-base font-display font-bold text-ink">
            {notes.length === 0
              ? t('Belum ada catatan tersimpan', 'No notes saved yet')
              : t('Catatan tidak ditemukan', 'No matching notes found')}
          </h3>
          <p className="mt-1 text-sm text-muted max-w-md mx-auto">
            {notes.length === 0
              ? t(
                  'Mulai tulis rangkuman kuliah atau poin penting persiapan ujian pertama Anda.',
                  'Start writing your first lecture summary or exam preparation checklist.',
                )
              : t(
                  'Coba ubah kata kunci pencarian atau pilih kategori lain.',
                  'Try adjusting your search keywords or selecting another category.',
                )}
          </p>
          <button type="button" onClick={openCreateModal} className="tasku-btn-primary mt-5">
            {t('Buat Catatan Baru', 'Create New Note')}
          </button>
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-6">
          {groupedByCategory.map(([catName, catNotes]) => (
            <section key={catName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-2">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-violet-fg" />
                  <h3 className="text-sm font-display font-bold text-ink">{catName}</h3>
                </div>
                <span className="text-xs font-mono text-muted tabular-nums">
                  {catNotes.length} {t('catatan', 'notes')}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {catNotes.map((note, idx) => renderNoteCard(note, idx))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-coral-fg">
                <Pin className="w-3.5 h-3.5" />
                <span>
                  {t('Catatan Disematkan', 'Pinned Notes')} ({pinnedNotes.length})
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {pinnedNotes.map((note, idx) => renderNoteCard(note, idx))}
              </div>
            </section>
          )}

          {regularNotes.length > 0 && (
            <section className="space-y-3">
              {pinnedNotes.length > 0 && (
                <p className="text-xs font-semibold text-muted">
                  {t('Catatan Lainnya', 'Other Notes')} ({regularNotes.length})
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {regularNotes.map((note, idx) => renderNoteCard(note, idx + pinnedNotes.length))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal Detail / Read Note */}
      <Modal
        isOpen={Boolean(detailNote)}
        onClose={() => setDetailNote(null)}
        title={detailNote?.title ?? t('Detail Catatan', 'Note Details')}
        subtitle={
          detailNote
            ? `${detailNote.category} · ${t('Diperbarui', 'Updated')} ${formatDateLocalized(detailNote.updatedAt, language)}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {detailNote && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-canvas border border-line text-sm text-ink whitespace-pre-line leading-relaxed max-h-[55vh] overflow-y-auto">
              {detailNote.content}
            </div>

            <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePin(detailNote)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-coral-fg bg-coral-tint border border-coral-border hover:brightness-95 rounded-xl transition-all"
                >
                  {detailNote.isPinned ? (
                    <>
                      <PinOff className="w-3.5 h-3.5" />
                      <span>{t('Lepas Sematan', 'Unpin')}</span>
                    </>
                  ) : (
                    <>
                      <Pin className="w-3.5 h-3.5" />
                      <span>{t('Sematkan', 'Pin Note')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(detailNote)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-danger-fg bg-danger-tint border border-danger-border hover:brightness-95 rounded-xl transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('Hapus', 'Delete')}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetailNote(null)}
                  className="tasku-btn-secondary min-h-[40px] px-3.5 py-2 text-xs"
                >
                  {t('Tutup', 'Close')}
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(detailNote)}
                  className="tasku-btn-primary min-h-[40px] px-4 py-2 text-xs"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t('Edit Catatan', 'Edit Note')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Add / Edit Note */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingNote ? t('Edit Catatan', 'Edit Note') : t('Buat Catatan Baru', 'Create New Note')
        }
        subtitle={t(
          'Catat poin penting perkuliahan atau daftar belajar Anda.',
          'Capture lecture highlights, formulas, or your study checklist.',
        )}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-danger-tint border border-danger-border text-xs font-medium text-danger-fg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="note-title" className="block text-xs font-semibold text-ink mb-1.5">
                {t('Judul Catatan', 'Note Title')}
              </label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t(
                  'Contoh: Rangkuman Sistem Operasi',
                  'e.g., Operating Systems Summary',
                )}
                className="tasku-input"
              />
            </div>

            <div>
              <label
                htmlFor="note-category"
                className="block text-xs font-semibold text-ink mb-1.5"
              >
                {t('Kategori / Mata Kuliah', 'Category / Course')}
              </label>
              <input
                id="note-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={t('Contoh: Basis Data Lanjut', 'e.g., Advanced Databases')}
                className="tasku-input"
              />
            </div>
          </div>

          {existingCategoryChoices.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted mr-1">
                {t('Kategori tersimpan:', 'Saved categories:')}
              </span>
              {existingCategoryChoices.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                    category === c
                      ? 'bg-violet-tint border-violet-border text-violet-fg'
                      : 'bg-surface-subtle border-line text-muted hover:text-ink'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="note-content" className="block text-xs font-semibold text-ink mb-1.5">
              {t('Isi Catatan', 'Note Content')}
            </label>
            <textarea
              id="note-content"
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t(
                'Tuliskan ringkasan materi, rumus, atau catatan penting lainnya...',
                'Write lecture summaries, formulas, or key study takeaways...',
              )}
              className="tasku-input leading-relaxed"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="w-4 h-4 accent-primary-bg rounded"
            />
            <span>{t('Sematkan catatan ini di bagian atas', 'Pin this note to the top')}</span>
          </label>

          <div className="flex justify-end gap-3 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={savingNote}
              className="tasku-btn-secondary"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button type="submit" disabled={savingNote} className="tasku-btn-primary">
              {savingNote
                ? t('Menyimpan...', 'Saving...')
                : editingNote
                  ? t('Simpan Perubahan', 'Save Changes')
                  : t('Simpan Catatan', 'Save Note')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
