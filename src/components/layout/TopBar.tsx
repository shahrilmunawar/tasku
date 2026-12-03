import { AlertCircle, Cloud, CloudOff, Menu, Moon, Plus, RefreshCw, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { CloudSyncStatus, NavPage } from '../../types/academic';
import { TaskuLogo } from '../brand/TaskuLogo';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

const PAGE_LABELS: Record<NavPage, { id: string; en: string }> = {
  dashboard: { id: 'Dashboard', en: 'Dashboard' },
  tasks: { id: 'My Tasks', en: 'My Tasks' },
  calendar: { id: 'Academic Calendar', en: 'Academic Calendar' },
  gpa: { id: 'GPA Tracker', en: 'GPA Tracker' },
  insights: { id: 'Academic Insights', en: 'Academic Insights' },
  focus: { id: 'Focus Mode', en: 'Focus Mode' },
  notes: { id: 'My Notes', en: 'My Notes' },
  profile: { id: 'Profile & Settings', en: 'Profile & Settings' },
};

const SYNC_META: Record<
  CloudSyncStatus,
  {
    labelId: string;
    labelEn: string;
    shortId: string;
    shortEn: string;
    colorClass: string;
  }
> = {
  synced: {
    labelId: 'Tersinkronisasi Cloud',
    labelEn: 'Cloud Synced',
    shortId: 'Sinkron',
    shortEn: 'Synced',
    colorClass: 'text-teal-fg bg-teal-tint border-teal-border',
  },
  syncing: {
    labelId: 'Menyinkronkan...',
    labelEn: 'Syncing...',
    shortId: 'Sinkron...',
    shortEn: 'Syncing...',
    colorClass: 'text-amber-fg bg-amber-tint border-amber-border',
  },
  offline: {
    labelId: 'Mode Offline',
    labelEn: 'Offline Mode',
    shortId: 'Offline',
    shortEn: 'Offline',
    colorClass: 'text-coral-fg bg-coral-tint border-coral-border',
  },
  error: {
    labelId: 'Gangguan Sinkronisasi',
    labelEn: 'Sync Issue',
    shortId: 'Gagal',
    shortEn: 'Error',
    colorClass: 'text-danger-fg bg-danger-tint border-danger-border',
  },
};

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { activePage, setActivePage, setIsQuickTaskOpen, syncStatus, lastSyncedAt } = useApp();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { language, locale, toggleLanguage, t } = useLanguage();
  const syncInfo = SYNC_META[syncStatus];

  const syncedTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const syncLabel = language === 'en' ? syncInfo.labelEn : syncInfo.labelId;
  const syncShort = language === 'en' ? syncInfo.shortEn : syncInfo.shortId;

  return (
    <header className="sticky top-0 z-30 h-14 lg:h-16 bg-surface/90 backdrop-blur-md border-b border-line px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 transition-colors">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label={t('Buka menu navigasi', 'Open navigation menu')}
          className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-xl text-ink hover:bg-surface-hover transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
          <span className="lg:hidden">
            <TaskuLogo variant="compact" size="sm" />
          </span>
          <span className="hidden lg:inline font-display font-bold text-violet-fg whitespace-nowrap shrink-0">
            TASKU+
          </span>
          <span className="text-line-strong" aria-hidden="true">
            /
          </span>
          <h1 className="font-display font-semibold text-ink truncate">
            {language === 'en' ? PAGE_LABELS[activePage].en : PAGE_LABELS[activePage].id}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setActivePage('profile')}
          title={
            syncedTimeLabel
              ? `${syncLabel} · ${t('Terakhir', 'Last')} ${syncedTimeLabel}`
              : syncLabel
          }
          className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${syncInfo.colorClass}`}
        >
          {syncStatus === 'syncing' ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
          ) : syncStatus === 'offline' ? (
            <CloudOff className="w-3.5 h-3.5 shrink-0" />
          ) : syncStatus === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden md:inline">{syncLabel}</span>
          <span className="md:hidden">{syncShort}</span>
          {syncedTimeLabel && syncStatus === 'synced' && (
            <span className="hidden xl:inline text-[11px] font-mono text-muted tabular-nums">
              · {syncedTimeLabel}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={toggleLanguage}
          aria-label={t('Ubah bahasa ke English', 'Switch language to Indonesian')}
          title={t('Switch to English', 'Ubah ke Bahasa Indonesia')}
          className="min-h-[38px] sm:min-h-[40px] px-2.5 flex items-center justify-center rounded-xl border border-line bg-surface-subtle text-xs font-mono font-bold text-ink hover:bg-surface-hover transition-colors shrink-0"
        >
          {language.toUpperCase()}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            resolvedTheme === 'dark'
              ? t('Aktifkan mode terang (Light)', 'Switch to Light mode')
              : t('Aktifkan mode gelap (Dark)', 'Switch to Dark mode')
          }
          title={
            resolvedTheme === 'dark'
              ? t('Ubah ke Mode Terang', 'Switch to Light Mode')
              : t('Ubah ke Mode Gelap', 'Switch to Dark Mode')
          }
          className="min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-xl border border-line bg-surface-subtle text-ink dark:text-amber-fg hover:bg-surface-hover transition-colors shrink-0"
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsQuickTaskOpen(true)}
          className="tasku-btn-primary !min-h-[38px] sm:!min-h-[40px] !px-3 sm:!px-4 !text-xs sm:!text-sm shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">{t('Tugas Baru', 'New Task')}</span>
          <span className="sm:hidden">{t('Tugas', 'Task')}</span>
        </button>
      </div>
    </header>
  );
}
