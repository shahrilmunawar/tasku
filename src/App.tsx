/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AlertCircle, MailWarning, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { useLanguage } from './context/LanguageContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { TaskFormModal } from './components/tasks/TaskFormModal';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastContainer } from './components/ui/ToastContainer';
import { PipuMascot } from './components/brand/PipuMascot';
import { TaskuLogo } from './components/brand/TaskuLogo';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { TasksPage } from './pages/TasksPage';
import { CalendarPage } from './pages/CalendarPage';
import { GpaPage } from './pages/GpaPage';
import { InsightsPage } from './pages/InsightsPage';
import { FocusPage } from './pages/FocusPage';
import { NotesPage } from './pages/NotesPage';
import { ProfilePage } from './pages/ProfilePage';

function WorkspaceShell() {
  const {
    user,
    authReady,
    workspaceLoading,
    storageError,
    clearStorageError,
    resendVerificationEmail,
    refreshVerificationStatus,
    activePage,
    isQuickTaskOpen,
    setIsQuickTaskOpen,
    addTask,
  } = useApp();
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('register');

  useEffect(() => {
    if (user) {
      setUnauthView('landing');
    }
  }, [user]);

  if (!authReady || (user && workspaceLoading)) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6 transition-colors">
        <div className="tasku-card text-center flex flex-col items-center max-w-sm w-full px-8 py-9 shadow-sm">
          <PipuMascot
            mood="loading"
            size="lg"
            label={t('PIPU sedang menyiapkan ruang kerja', 'PIPU is preparing your workspace')}
          />
          <div className="mt-4">
            <TaskuLogo variant="horizontal" size="md" />
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            {t('Menyiapkan ruang kerja TASKU+ Anda...', 'Preparing your TASKU+ workspace...')}
          </p>
          <p className="mt-1 text-xs text-muted">
            {t(
              'Memeriksa sesi autentikasi dan sinkronisasi data cloud.',
              'Checking authentication session and cloud data sync.',
            )}
          </p>
          <div className="mt-5 w-full space-y-2" aria-hidden="true">
            <div className="h-2.5 w-3/4 mx-auto rounded-full tasku-skeleton" />
            <div className="h-2.5 w-1/2 mx-auto rounded-full tasku-skeleton" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {unauthView === 'landing' ? (
          <LandingPage
            onStartFree={() => {
              setAuthInitialMode('register');
              setUnauthView('auth');
            }}
            onSignIn={() => {
              setAuthInitialMode('login');
              setUnauthView('auth');
            }}
          />
        ) : (
          <AuthPage
            initialMode={authInitialMode}
            onBackToLanding={() => setUnauthView('landing')}
          />
        )}
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'tasks':
        return <TasksPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'gpa':
        return <GpaPage />;
      case 'insights':
        return <InsightsPage />;
      case 'focus':
        return <FocusPage />;
      case 'notes':
        return <NotesPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex overflow-x-hidden transition-colors">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-10 max-w-[1440px] w-full mx-auto space-y-5">
          {user.emailVerified === false && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-amber-tint border border-amber-border text-xs text-ink"
            >
              <div className="flex items-start gap-2.5">
                <MailWarning className="w-4 h-4 text-amber-fg shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>{t('Email belum terverifikasi:', 'Email not verified yet:')}</strong>{' '}
                  {t(
                    'Verifikasi alamat email Anda agar seluruh operasi penyimpanan cloud diizinkan oleh aturan keamanan.',
                    'Verify your email address so all cloud storage operations are permitted by security rules.',
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => refreshVerificationStatus()}
                  className="tasku-btn-primary !min-h-[34px] !px-3 !py-1.5 !text-xs"
                >
                  {t('Saya Sudah Verifikasi', "I've Verified")}
                </button>
                <button
                  type="button"
                  onClick={() => resendVerificationEmail()}
                  className="tasku-btn-secondary !min-h-[34px] !px-3 !py-1.5 !text-xs"
                >
                  {t('Kirim Ulang Verifikasi', 'Resend Verification')}
                </button>
              </div>
            </div>
          )}

          {storageError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-danger-tint border border-danger-border text-xs text-danger-fg"
            >
              <div className="flex items-center gap-3 min-w-0">
                <PipuMascot
                  mood="error"
                  size="xs"
                  label={t('Gangguan penyimpanan cloud', 'Cloud storage issue')}
                />
                <div className="min-w-0">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Gangguan Penyimpanan Cloud', 'Cloud Storage Issue')}</span>
                  </p>
                  <p className="leading-relaxed mt-0.5">{storageError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearStorageError}
                aria-label={t('Tutup pemberitahuan error', 'Dismiss error notification')}
                className="p-1.5 text-danger-fg hover:bg-danger-border/30 rounded-lg shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div key={activePage} className="animate-fadeIn">
            {renderPage()}
          </div>
        </main>
      </div>

      {/* Quick Add Task Modal accessible from TopBar & Dashboard */}
      <TaskFormModal
        isOpen={isQuickTaskOpen}
        onClose={() => setIsQuickTaskOpen(false)}
        onSubmit={(data) => addTask(data)}
      />

      <MobileBottomNav onOpenMore={() => setMobileMenuOpen(true)} />
      <ConfirmDialog />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <WorkspaceShell />
    </AppProvider>
  );
}
