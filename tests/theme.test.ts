import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  ThemeProvider,
  applyThemeToDocument,
  readStoredThemePreference,
  resolveTheme,
  useTheme,
} from '../src/context/ThemeContext';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASKU Theme System (Light, Dark & System Persistence)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.theme;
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

  it('reads stored theme preference safely and resolves system fallback', () => {
    expect(readStoredThemePreference()).toBe('system');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(readStoredThemePreference()).toBe('dark');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(readStoredThemePreference()).toBe('light');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'invalid-value');
    expect(readStoredThemePreference()).toBe('system');

    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', 'light')).toBe('light');
  });

  it('toggles .dark class and data-theme attribute cleanly on documentElement', () => {
    applyThemeToDocument('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');

    applyThemeToDocument('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('persists theme choice via ThemeProvider across toggles and updates DOM', () => {
    function Harness() {
      const { preference, resolvedTheme, setThemePreference, toggleTheme } = useTheme();
      return React.createElement(
        'div',
        null,
        React.createElement('span', { id: 'pref' }, preference),
        React.createElement('span', { id: 'resolved' }, resolvedTheme),
        React.createElement(
          'button',
          { id: 'btn-dark', type: 'button', onClick: () => setThemePreference('dark') },
          'Dark',
        ),
        React.createElement(
          'button',
          { id: 'btn-toggle', type: 'button', onClick: toggleTheme },
          'Toggle',
        ),
      );
    }

    act(() => {
      root.render(React.createElement(ThemeProvider, null, React.createElement(Harness)));
    });

    const btnDark = container.querySelector('#btn-dark') as HTMLButtonElement;
    const btnToggle = container.querySelector('#btn-toggle') as HTMLButtonElement;
    const prefEl = container.querySelector('#pref') as HTMLElement;
    const resolvedEl = container.querySelector('#resolved') as HTMLElement;

    act(() => {
      btnDark.click();
    });

    expect(prefEl.textContent).toBe('dark');
    expect(resolvedEl.textContent).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    act(() => {
      btnToggle.click();
    });

    expect(prefEl.textContent).toBe('light');
    expect(resolvedEl.textContent).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
