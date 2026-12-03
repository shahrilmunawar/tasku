import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LANGUAGE_STORAGE_KEY,
  LanguageProvider,
  readStoredLanguage,
  useLanguage,
} from '../src/context/LanguageContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { TaskuLogo } from '../src/components/brand/TaskuLogo';
import { PipuMascot, PipuMood } from '../src/components/brand/PipuMascot';
import { LandingPage } from '../src/pages/LandingPage';
import { ProfilePage } from '../src/pages/ProfilePage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    user: {
      id: 'uid-test',
      fullName: 'Nadia Putri',
      email: 'nadia@kampus.ac.id',
      major: 'Informatika',
      university: 'Universitas Indonesia',
      currentSemester: 4,
      targetGpa: 3.85,
      reminderEnabled: true,
      reminderLeadMinutes: 60,
      reminderH3: true,
      reminderH1: true,
      reminderDue: true,
      emailVerified: true,
      createdAt: '2026-09-01T00:00:00.000Z',
    },
    syncStatus: 'synced' as const,
    lastSyncedAt: '2026-11-26T10:00:00.000Z',
    updateProfile: vi.fn(async () => ({ ok: true })),
    resetDemoData: vi.fn(async () => ({ ok: true })),
    clearAllData: vi.fn(async () => ({ ok: true })),
    logout: vi.fn(async () => {}),
    requestConfirm: vi.fn(),
    showToast: vi.fn(),
    notificationPermission: 'default' as const,
    swReminderStatus: {
      supported: false,
      registered: false,
      periodicSyncSupported: false,
      periodicSyncRegistered: false,
    },
    requestRemindersPermission: vi.fn(async () => 'default' as const),
    sendTestReminderNotification: vi.fn(async () => {}),
    updateReminderPreferences: vi.fn(async () => ({ ok: true })),
  }),
}));

const ALL_PIPU_MOODS: PipuMood[] = [
  'welcome',
  'happy',
  'cheer',
  'deadline',
  'calendar',
  'stats',
  'gpa',
  'notes',
  'focus',
  'loading',
  'error',
  'success',
];

describe('TASKU+ Brand Identity, PIPU 3D Mascot, Bilingual System & Landing Page', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'id';
    delete document.documentElement.dataset.lang;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('defaults LanguageContext to Indonesian (id), persists switches, and provides safe fallback outside provider', () => {
    expect(readStoredLanguage()).toBe('id');
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    expect(readStoredLanguage()).toBe('en');
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'invalid');
    expect(readStoredLanguage()).toBe('id');
    window.localStorage.clear();

    function FallbackProbe() {
      const { language, t } = useLanguage();
      return React.createElement('div', { id: 'probe' }, `${language}:${t('Halo', 'Hello')}`);
    }

    act(() => {
      root.render(React.createElement(FallbackProbe));
    });
    expect(container.querySelector('#probe')?.textContent).toBe('id:Halo');

    function ProviderHarness() {
      const { language, toggleLanguage, t } = useLanguage();
      return React.createElement(
        'div',
        null,
        React.createElement('span', { id: 'lang-val' }, `${language}:${t('Tugas', 'Tasks')}`),
        React.createElement(
          'button',
          { id: 'toggle-lang', type: 'button', onClick: toggleLanguage },
          'Switch',
        ),
      );
    }

    act(() => {
      root.render(
        React.createElement(LanguageProvider, null, React.createElement(ProviderHarness)),
      );
    });
    expect(container.querySelector('#lang-val')?.textContent).toBe('id:Tugas');
    expect(document.documentElement.lang).toBe('id');

    const btn = container.querySelector('#toggle-lang') as HTMLButtonElement;
    act(() => {
      btn.click();
    });

    expect(container.querySelector('#lang-val')?.textContent).toBe('en:Tasks');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset.lang).toBe('en');
  });

  it('renders TaskuLogo TASKU+ wordmark across variants and all 12 PipuMascot moods cleanly', () => {
    act(() => {
      root.render(
        React.createElement(
          'div',
          null,
          React.createElement(TaskuLogo, { variant: 'horizontal', showTagline: true }),
          React.createElement(TaskuLogo, { variant: 'compact', size: 'sm' }),
          React.createElement(TaskuLogo, { variant: 'monochrome', tone: 'light' }),
          ...ALL_PIPU_MOODS.map((mood) =>
            React.createElement(PipuMascot, {
              key: mood,
              mood,
              size: 'sm',
              label: `pipu-${mood}`,
            }),
          ),
        ),
      );
    });

    expect(container.querySelectorAll('[aria-label="TASKU+"]').length).toBeGreaterThanOrEqual(3);
    expect(container.textContent).toContain('Your Campus Life, Organized.');

    for (const mood of ALL_PIPU_MOODS) {
      const el = container.querySelector(`[aria-label="pipu-${mood}"]`);
      expect(el).not.toBeNull();
      expect(el?.querySelector('svg')).not.toBeNull();
    }
  });

  it('renders 9-section bilingual LandingPage with exact hero copy, live preview tabs, 12-mood explorer, and accessible FAQ', () => {
    const onStartFree = vi.fn();
    const onSignIn = vi.fn();

    act(() => {
      root.render(
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(
            LanguageProvider,
            null,
            React.createElement(LandingPage, { onStartFree, onSignIn }),
          ),
        ),
      );
    });

    // Exact Hero copy in Indonesian default
    expect(container.textContent).toContain('Kuliah Lebih Teratur. Hidup Lebih Produktif.');
    expect(container.textContent).toContain(
      'Semua tugas, deadline, jadwal, dan target akademik dalam satu tempat.',
    );
    expect(container.textContent).toContain("Mulai Sekarang — It's Free!");

    // Key landing sections present
    expect(container.querySelector('header')).not.toBeNull();
    expect(container.querySelector('#problem-solution')).not.toBeNull();
    expect(container.querySelector('#features')).not.toBeNull();
    expect(container.querySelector('#meet-pipu')).not.toBeNull();
    expect(container.querySelector('#how-it-works')).not.toBeNull();
    expect(container.querySelector('#faq')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();

    // Switch hero live preview tab to GPA
    const gpaTab = Array.from(container.querySelectorAll('[role="tab"]')).find(
      (b) => b.textContent === 'GPA',
    ) as HTMLButtonElement;
    act(() => {
      gpaTab.click();
    });
    expect(gpaTab.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Pelacakan IPS & IPK Berbobot SKS');

    // Interactive 12-mood explorer
    const focusMoodBtn = Array.from(container.querySelectorAll('#meet-pipu button')).find(
      (b) => b.textContent?.trim() === 'Focus',
    ) as HTMLButtonElement;
    act(() => {
      focusMoodBtn.click();
    });
    expect(focusMoodBtn.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[aria-label="PIPU mood Focus"]')).not.toBeNull();

    // FAQ accordion toggle
    const faqButtons = Array.from(
      container.querySelectorAll('#faq button[aria-expanded]'),
    ) as HTMLButtonElement[];
    expect(faqButtons.length).toBeGreaterThanOrEqual(5);
    expect(faqButtons[0].getAttribute('aria-expanded')).toBe('true');
    expect(faqButtons[1].getAttribute('aria-expanded')).toBe('false');
    act(() => {
      faqButtons[1].click();
    });
    expect(faqButtons[1].getAttribute('aria-expanded')).toBe('true');

    // Switch Landing Page language to English
    const enButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'EN',
    ) as HTMLButtonElement;
    act(() => {
      enButton.click();
    });
    expect(container.textContent).toContain('Organize Your Campus Life. Study More Productively.');
    expect(container.textContent).toContain("Get Started — It's Free!");

    // Callbacks trigger cleanly
    const startBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes("Get Started — It's Free!"),
    ) as HTMLButtonElement;
    const signInBtn = Array.from(container.querySelectorAll('header button')).find((b) =>
      b.textContent?.includes('Sign In'),
    ) as HTMLButtonElement;
    act(() => {
      startBtn.click();
      signInBtn.click();
    });
    expect(onStartFree).toHaveBeenCalledTimes(1);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('switches ProfilePage bilingual preference cleanly between Indonesian and English', () => {
    act(() => {
      root.render(
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(LanguageProvider, null, React.createElement(ProfilePage)),
        ),
      );
    });

    expect(container.textContent).toContain('Preferensi Bahasa (Bilingual ID / EN)');
    expect(container.querySelector('#prof-sem')).not.toBeNull();
    expect(container.querySelector('#prof-gpa')).not.toBeNull();

    const enRadio = Array.from(container.querySelectorAll('[role="radio"]')).find((el) =>
      el.textContent?.includes('English'),
    ) as HTMLButtonElement;
    expect(enRadio).toBeDefined();

    act(() => {
      enRadio.click();
    });

    expect(enRadio.getAttribute('aria-checked')).toBe('true');
    expect(container.textContent).toContain('Language Preference (Bilingual ID / EN)');
    expect(container.textContent).toContain('Academic Profile Details');
  });
});
