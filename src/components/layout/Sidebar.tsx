import React, { useEffect } from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  FileText,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LogOut,
  Timer,
  UserCog,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { NavPage } from '../../types/academic';
import { TaskuLogo } from '../brand/TaskuLogo';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  iconAccent: string;
}> = [
  { id: 'dashboard', labelId: 'Dashboard', labelEn: 'Dashboard', icon: LayoutDashboard, iconAccent: 'text-violet-fg' },
  { id: 'tasks', labelId: 'My Tasks', labelEn: 'My Tasks', icon: CheckSquare, iconAccent: 'text-coral-fg' },
  { id: 'calendar', labelId: 'Academic Calendar', labelEn: 'Academic Calendar', icon: CalendarDays, iconAccent: 'text-sky-fg' },
  { id: 'gpa', labelId: 'GPA Tracker', labelEn: 'GPA Tracker', icon: GraduationCap, iconAccent: 'text-amber-fg' },
  { id: 'insights', labelId: 'Academic Insights', labelEn: 'Academic Insights', icon: BarChart3, iconAccent: 'text-violet-fg' },
  { id: 'focus', labelId: 'Focus Mode', labelEn: 'Focus Mode', icon: Timer, iconAccent: 'text-teal-fg' },
  { id: 'notes', labelId: 'My Notes', labelEn: 'My Notes', icon: FileText, iconAccent: 'text-amber-fg' },
  { id: 'profile', labelId: 'Profile & Settings', labelEn: 'Profile & Settings', icon: UserCog, iconAccent: 'text-violet-fg' },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { user, activePage, setActivePage, setTaskFilterPreset, logout, tasks } = useApp();
  const { language, setLanguage, t } = useLanguage();

  const pendingTasksCount = tasks.filter((tItem) => tItem.status !== 'Completed').length;

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, onCloseMobile]);

  const handleSelect = (page: NavPage) => {
    if (page === 'tasks') {
      setTaskFilterPreset('All');
    }
    setActivePage(page);
    onCloseMobile();
  };

  const initials = (user?.fullName ?? 'Mahasiswa')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface text-ink select-none border-r border-line transition-colors">
      {/* Brand Zone */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-line shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center text-left focus:outline-none min-h-[44px]"
          aria-label="TASKU+ Dashboard"
        >
          <TaskuLogo variant="horizontal" tone="auto" size="sm" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t('Tutup menu', 'Close menu')}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-muted hover:text-ink hover:bg-surface-subtle transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label={t('Navigasi utama', 'Main navigation')}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleSelect(item.id)}
              className={`group w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold border transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-violet-tint text-violet-fg border-violet-border shadow-2xs'
                  : 'border-transparent text-muted hover:text-ink hover:bg-surface-subtle'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-1 h-4 rounded-full shrink-0 transition-opacity ${
                    isActive ? 'bg-violet-dot opacity-100' : 'opacity-0'
                  }`}
                  aria-hidden="true"
                />
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? item.iconAccent : 'text-muted group-hover:text-ink'
                  }`}
                />
                <span className="truncate">{language === 'en' ? item.labelEn : item.labelId}</span>
              </span>
              {item.id === 'tasks' && pendingTasksCount > 0 && (
                <span className="text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg bg-coral-tint text-coral-fg border border-coral-border/80">
                  {pendingTasksCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-line bg-surface-subtle/65 shrink-0 space-y-2.5">
        <button
          type="button"
          onClick={() => handleSelect('profile')}
          className="w-full flex items-center gap-3 px-1.5 py-1 rounded-xl hover:bg-surface-hover/70 transition-colors text-left"
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover border border-line shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-violet-tint border border-violet-border flex items-center justify-center text-xs font-bold text-violet-fg shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink truncate">{user?.fullName}</p>
            <p className="text-xs text-muted truncate">
              {user?.major} · Sem {user?.currentSemester}
            </p>
          </div>
        </button>

        {/* Compact Language Switch inside Mobile Drawer / Sidebar */}
        <div
          className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-surface border border-line"
          role="group"
          aria-label={t('Pilih bahasa aplikasi', 'Select application language')}
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
            <Languages className="w-3.5 h-3.5 text-violet-fg" />
            <span>{t('Bahasa', 'Language')}</span>
          </span>
          <div className="inline-flex items-center gap-1 bg-surface-subtle p-0.5 rounded-lg border border-line">
            <button
              type="button"
              onClick={() => setLanguage('id')}
              aria-pressed={language === 'id'}
              className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-colors ${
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
              className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-colors ${
                language === 'en'
                  ? 'bg-primary-bg text-primary-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="w-full min-h-[42px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-muted hover:text-danger-fg bg-surface-elevated border border-line hover:bg-danger-tint hover:border-danger-border rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t('Keluar Akun', 'Sign Out')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-overlay backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
