import {
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  Menu,
  Timer,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { NavPage } from '../../types/academic';

interface MobileBottomNavProps {
  onOpenMore: () => void;
}

const PRIMARY_TABS: Array<{
  id: NavPage;
  labelId: string;
  labelEn: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', labelId: 'Beranda', labelEn: 'Home', icon: LayoutDashboard },
  { id: 'tasks', labelId: 'Tugas', labelEn: 'Tasks', icon: CheckSquare },
  { id: 'calendar', labelId: 'Kalender', labelEn: 'Calendar', icon: CalendarDays },
  { id: 'focus', labelId: 'Fokus', labelEn: 'Focus', icon: Timer },
];

export function MobileBottomNav({ onOpenMore }: MobileBottomNavProps) {
  const { activePage, setActivePage, setTaskFilterPreset, tasks } = useApp();
  const { language, t } = useLanguage();
  const pendingCount = tasks.filter((tItem) => tItem.status !== 'Completed').length;

  const handleSelect = (page: NavPage) => {
    if (page === 'tasks') {
      setTaskFilterPreset('All');
    }
    setActivePage(page);
  };

  const isMoreActive =
    activePage === 'gpa' ||
    activePage === 'insights' ||
    activePage === 'notes' ||
    activePage === 'profile';

  return (
    <nav
      aria-label={t('Navigasi cepat mobile', 'Mobile quick navigation')}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-surface/95 backdrop-blur-md border-t border-line grid grid-cols-5 items-center px-1.5 transition-colors"
    >
      {PRIMARY_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activePage === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => handleSelect(tab.id)}
            className={`relative h-12 min-h-[44px] mx-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
              isActive
                ? 'bg-violet-tint text-violet-fg border border-violet-border'
                : 'text-muted hover:text-ink border border-transparent'
            }`}
          >
            <span className="relative">
              <Icon className="w-[18px] h-[18px]" />
              {tab.id === 'tasks' && pendingCount > 0 && (
                <span className="absolute -top-1 -right-2.5 text-[9px] font-mono font-bold text-coral-fg tabular-nums">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </span>
            <span className="text-[10px] font-semibold tracking-tight leading-none">
              {language === 'en' ? tab.labelEn : tab.labelId}
            </span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={onOpenMore}
        className={`h-12 min-h-[44px] mx-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
          isMoreActive
            ? 'bg-violet-tint text-violet-fg border border-violet-border'
            : 'text-muted hover:text-ink border border-transparent'
        }`}
      >
        <Menu className="w-[18px] h-[18px]" />
        <span className="text-[10px] font-semibold tracking-tight leading-none">
          {t('Lainnya', 'More')}
        </span>
      </button>
    </nav>
  );
}
