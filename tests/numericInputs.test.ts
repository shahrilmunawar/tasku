import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  toNumericInputString,
  validateCourseSks,
  validateCurrentSemester,
  validateNumericInput,
  validateSimulatedSemesterSks,
  validateTargetGpa,
} from '../src/utils/numericInput';
import { NumericInput } from '../src/components/ui/NumericInput';
import type { Semester, TaskItem, UserProfile } from '../src/types/academic';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Mock ChartCanvas agar rendering jsdom tidak bergantung pada Canvas 2D context Chart.js
vi.mock('../src/components/ui/ChartCanvas', () => ({
  ChartCanvas: ({ ariaLabel }: { ariaLabel?: string }) =>
    React.createElement('div', { 'data-testid': 'mock-chart', 'aria-label': ariaLabel }),
}));

const mockState = vi.hoisted(() => ({
  user: null as UserProfile | null,
  semesters: [] as Semester[],
  tasks: [] as TaskItem[],
  updateProfile: vi.fn(async (patch: Partial<UserProfile>) => {
    if (mockState.user) {
      mockState.user = { ...mockState.user, ...patch };
    }
    return { ok: true };
  }),
  addCourseToSemester: vi.fn(async () => ({ ok: true })),
  updateCourseInSemester: vi.fn(async () => ({ ok: true })),
  showToast: vi.fn(),
  requestConfirm: vi.fn(),
  setActivePage: vi.fn(),
  logout: vi.fn(async () => {
    mockState.user = null;
    mockState.semesters = [];
    mockState.tasks = [];
  }),
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    user: mockState.user,
    syncStatus: 'synced' as const,
    lastSyncedAt: '2026-11-26T10:00:00.000Z',
    updateProfile: mockState.updateProfile,
    resetDemoData: vi.fn(async () => ({ ok: true })),
    clearAllData: vi.fn(async () => ({ ok: true })),
    logout: mockState.logout,
    requestConfirm: mockState.requestConfirm,
    showToast: mockState.showToast,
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
    semesters: mockState.semesters,
    setActivePage: mockState.setActivePage,
    addSemester: vi.fn(async () => ({ ok: true })),
    deleteSemester: vi.fn(async () => ({ ok: true })),
    addCourseToSemester: mockState.addCourseToSemester,
    updateCourseInSemester: mockState.updateCourseInSemester,
    deleteCourseFromSemester: vi.fn(async () => ({ ok: true })),
    tasks: mockState.tasks,
    focusStats: {
      userId: mockState.user?.id ?? '',
      completedSessions: 0,
      totalFocusMinutes: 0,
      lastSessionDate: null,
      sessions: [],
    },
  }),
}));

import { ProfilePage } from '../src/pages/ProfilePage';
import { GpaPage } from '../src/pages/GpaPage';
import { InsightsPage } from '../src/pages/InsightsPage';

function makeUserA(): UserProfile {
  return {
    id: 'uid-akun-a',
    fullName: 'Nadia Putri',
    email: 'nadia@kampus.ac.id',
    major: 'Informatika',
    university: 'Universitas Indonesia',
    currentSemester: 5,
    targetGpa: 3.75,
    reminderEnabled: true,
    reminderLeadMinutes: 60,
    reminderH3: true,
    reminderH1: true,
    reminderDue: true,
    emailVerified: true,
    createdAt: '2026-09-01T00:00:00.000Z',
  };
}

function makeUserB(): UserProfile {
  return {
    id: 'uid-akun-b',
    fullName: 'Budi Santoso',
    email: 'budi@kampus.ac.id',
    major: 'Sistem Informasi',
    university: 'Institut Teknologi Bandung',
    currentSemester: 2,
    targetGpa: 3.4,
    reminderEnabled: true,
    reminderLeadMinutes: 30,
    reminderH3: true,
    reminderH1: true,
    reminderDue: true,
    emailVerified: true,
    createdAt: '2026-09-01T00:00:00.000Z',
  };
}

function makeSemestersFor(userId: string): Semester[] {
  return [
    {
      id: 'sem-1',
      userId,
      name: 'Semester 1',
      order: 1,
      courses: [
        { id: 'c-1', name: 'Algoritma & Pemrograman', sks: 4, gradeLetter: 'A' },
        { id: 'c-2', name: 'Matematika Diskrit', sks: 3, gradeLetter: 'A-' },
      ],
    },
  ];
}

function setNativeInputValue(input: HTMLInputElement, nextValue: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, nextValue);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function simulateBackspaceFromEnd(input: HTMLInputElement) {
  const current = input.value;
  if (current.length === 0) return;
  setNativeInputValue(input, current.slice(0, -1));
}

function simulateDeleteMiddle(input: HTMLInputElement, indexToDelete: number) {
  const current = input.value;
  const next = current.slice(0, indexToDelete) + current.slice(indexToDelete + 1);
  setNativeInputValue(input, next);
}

describe('Numeric Input Utilities & Validation Rules', () => {
  it('formats initial numbers cleanly without defaulting empty values to 0/1', () => {
    expect(toNumericInputString(3.75)).toBe('3.75');
    expect(toNumericInputString(0)).toBe('0');
    expect(toNumericInputString(undefined, '')).toBe('');
    expect(toNumericInputString(null, '')).toBe('');
    expect(toNumericInputString(Number.NaN, '')).toBe('');
  });

  it('rejects empty string, non-numeric text, non-integers, below min, and above max', () => {
    expect(validateTargetGpa('')).toEqual({ ok: false, error: 'Target IPK tidak boleh kosong.' });
    expect(validateTargetGpa('   ')).toEqual({ ok: false, error: 'Target IPK tidak boleh kosong.' });
    expect(validateTargetGpa('abc')).toEqual({
      ok: false,
      error: 'Target IPK harus berupa angka yang valid.',
    });
    expect(validateTargetGpa('3.')).toEqual({
      ok: false,
      error: 'Target IPK harus berupa angka yang valid.',
    });
    expect(validateTargetGpa('-0.1')).toEqual({
      ok: false,
      error: 'Target IPK minimal 0.00.',
    });
    expect(validateTargetGpa('4.01')).toEqual({
      ok: false,
      error: 'Target IPK maksimal 4.00.',
    });
    expect(validateTargetGpa('3.50')).toEqual({ ok: true, value: 3.5 });
    expect(validateTargetGpa('3,85')).toEqual({ ok: true, value: 3.85 });
    expect(validateTargetGpa('0')).toEqual({ ok: true, value: 0 });
    expect(validateTargetGpa('4.00')).toEqual({ ok: true, value: 4 });

    expect(validateCurrentSemester('')).toEqual({
      ok: false,
      error: 'Semester aktif tidak boleh kosong.',
    });
    expect(validateCurrentSemester('0')).toEqual({
      ok: false,
      error: 'Semester aktif minimal 1.',
    });
    expect(validateCurrentSemester('15')).toEqual({
      ok: false,
      error: 'Semester aktif maksimal 14.',
    });
    expect(validateCurrentSemester('2.5')).toEqual({
      ok: false,
      error: 'Semester aktif harus berupa bilangan bulat.',
    });
    expect(validateCurrentSemester('6')).toEqual({ ok: true, value: 6 });

    expect(validateCourseSks('')).toEqual({ ok: false, error: 'Jumlah SKS tidak boleh kosong.' });
    expect(validateCourseSks('0')).toEqual({ ok: false, error: 'Jumlah SKS minimal 1.' });
    expect(validateCourseSks('13')).toEqual({ ok: false, error: 'Jumlah SKS maksimal 12.' });
    expect(validateCourseSks('3.5')).toEqual({
      ok: false,
      error: 'Jumlah SKS harus berupa bilangan bulat.',
    });
    expect(validateCourseSks('4')).toEqual({ ok: true, value: 4 });

    expect(
      validateNumericInput('10', { label: 'SKS', min: 1, max: 30, integer: true }),
    ).toEqual({ ok: true, value: 10 });
    expect(validateSimulatedSemesterSks('31')).toEqual({
      ok: false,
      error: 'SKS semester depan maksimal 30.',
    });
  });
});

describe('TASKU Numeric Input DOM Tests (10 Mandatory Scenarios)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    mockState.user = makeUserA();
    mockState.semesters = makeSemestersFor('uid-akun-a');
    mockState.tasks = [];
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

  it('Scenario 1-5: supports NumericInput empty backspace (1 -> ""), last-digit delete (10 -> 1), middle delete (3.50 -> 3.0 / 30), and fresh/decimal entry', () => {
    function Harness() {
      const [val, setVal] = React.useState('1');
      return React.createElement(NumericInput, {
        id: 'test-num',
        decimal: true,
        value: val,
        onValueChange: setVal,
      });
    }

    act(() => {
      root.render(React.createElement(Harness));
    });

    const input = container.querySelector('#test-num') as HTMLInputElement;
    expect(input.value).toBe('1');

    // Scenario 1: Input berisi 1, tekan Backspace sampai kosong
    act(() => {
      simulateBackspaceFromEnd(input);
    });
    expect(input.value).toBe('');

    // Scenario 4: Input kosong, masukkan angka baru
    act(() => {
      setNativeInputValue(input, '10');
    });
    expect(input.value).toBe('10');

    // Scenario 2: Input berisi 10, hapus angka terakhir
    act(() => {
      simulateBackspaceFromEnd(input);
    });
    expect(input.value).toBe('1');

    // Scenario 3: Input berisi 3.50, hapus angka dari tengah ('5' dan '.')
    act(() => {
      setNativeInputValue(input, '3.50');
    });
    expect(input.value).toBe('3.50');
    act(() => {
      simulateDeleteMiddle(input, 2); // hapus '5' -> '3.0'
    });
    expect(input.value).toBe('3.0');
    act(() => {
      simulateDeleteMiddle(input, 1); // hapus '.' -> '30'
    });
    expect(input.value).toBe('30');

    // Scenario 5: Kosongkan lalu masukkan angka desimal
    act(() => {
      setNativeInputValue(input, '');
    });
    expect(input.value).toBe('');
    act(() => {
      setNativeInputValue(input, '3.85');
    });
    expect(input.value).toBe('3.85');
  });

  it('Scenario 1, 3, 5, 6, 7, 8, 9: ProfilePage handles Target IPK & Semester Aktif clearing, bounds rejection, numeric saving, and real-time sync non-overwrite', async () => {
    await act(async () => {
      root.render(React.createElement(ProfilePage));
    });

    const semInput = container.querySelector('#prof-sem') as HTMLInputElement;
    const gpaInput = container.querySelector('#prof-gpa') as HTMLInputElement;
    const form = semInput.closest('form') as HTMLFormElement;

    expect(semInput.value).toBe('5');
    expect(gpaInput.value).toBe('3.75');

    // Set semester ke "1" lalu Backspace sampai kosong -> tetap ""
    await act(async () => {
      setNativeInputValue(semInput, '1');
    });
    await act(async () => {
      simulateBackspaceFromEnd(semInput);
    });
    expect(semInput.value).toBe('');

    // Real-time user listener update saat pengguna sedang mengedit tidak boleh menimpa ketikan kosong!
    mockState.user = { ...makeUserA(), university: 'UI Depok' };
    await act(async () => {
      root.render(React.createElement(ProfilePage));
    });
    expect(semInput.value).toBe('');

    // Submit saat kosong -> ditolak, TIDAK menyimpan 0/1 ke Firestore
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.updateProfile).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Semester aktif tidak boleh kosong.');

    // Scenario 6: Di bawah batas minimum (semester 0, Target IPK -0.5)
    await act(async () => {
      setNativeInputValue(semInput, '0');
      setNativeInputValue(gpaInput, '-0.5');
    });
    expect(semInput.value).toBe('0');
    expect(gpaInput.value).toBe('-0.5');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.updateProfile).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Semester aktif minimal 1.');
    expect(container.textContent).toContain('Target IPK minimal 0.00.');

    // Scenario 7: Di atas batas maksimum (semester 15, Target IPK 4.50)
    await act(async () => {
      setNativeInputValue(semInput, '15');
      setNativeInputValue(gpaInput, '4.50');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.updateProfile).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Semester aktif maksimal 14.');
    expect(container.textContent).toContain('Target IPK maksimal 4.00.');

    // Scenario 3, 5, 8: Edit tengah 3.50 -> 3.0 -> 3.85 dan simpan nilai valid (bertipe number!)
    await act(async () => {
      setNativeInputValue(gpaInput, '3.50');
    });
    await act(async () => {
      simulateDeleteMiddle(gpaInput, 2); // '3.0'
    });
    expect(gpaInput.value).toBe('3.0');
    await act(async () => {
      setNativeInputValue(semInput, '6');
      setNativeInputValue(gpaInput, '3.85');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.updateProfile).toHaveBeenCalledTimes(1);
    expect(mockState.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        currentSemester: 6,
        targetGpa: 3.85,
      }),
    );
    const savedArg = mockState.updateProfile.mock.calls[0][0];
    expect(typeof savedArg.currentSemester).toBe('number');
    expect(typeof savedArg.targetGpa).toBe('number');

    // Scenario 9: Simulasi refresh halaman (unmount & mount ulang dengan data terbaru)
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(React.createElement(ProfilePage));
    });
    const reloadedSem = container.querySelector('#prof-sem') as HTMLInputElement;
    const reloadedGpa = container.querySelector('#prof-gpa') as HTMLInputElement;
    expect(reloadedSem.value).toBe('6');
    expect(reloadedGpa.value).toBe('3.85');
  });

  it('Scenario 1, 2, 4, 6, 7, 8: GpaPage SKS Semester Depan & Jumlah SKS Modal never snap back on Backspace and validate strictly', async () => {
    await act(async () => {
      root.render(React.createElement(GpaPage));
    });

    // 1. SKS Semester Depan (#sim-sks)
    const simSksInput = container.querySelector('#sim-sks') as HTMLInputElement;
    expect(simSksInput.value).toBe('18');

    // Ubah menjadi 10 lalu hapus digit terakhir -> 1 -> hapus lagi -> ""
    await act(async () => {
      setNativeInputValue(simSksInput, '10');
    });
    expect(simSksInput.value).toBe('10');
    await act(async () => {
      simulateBackspaceFromEnd(simSksInput);
    });
    expect(simSksInput.value).toBe('1');
    await act(async () => {
      simulateBackspaceFromEnd(simSksInput);
    });
    expect(simSksInput.value).toBe('');
    expect(container.textContent).toContain('SKS semester depan tidak boleh kosong.');

    // Di bawah min (0) dan di atas max (35)
    await act(async () => {
      setNativeInputValue(simSksInput, '0');
    });
    expect(simSksInput.value).toBe('0');
    expect(container.textContent).toContain('SKS semester depan minimal 1.');

    await act(async () => {
      setNativeInputValue(simSksInput, '35');
    });
    expect(simSksInput.value).toBe('35');
    expect(container.textContent).toContain('SKS semester depan maksimal 30.');

    // Valid SKS (20)
    await act(async () => {
      setNativeInputValue(simSksInput, '20');
    });
    expect(simSksInput.value).toBe('20');
    expect(container.textContent).not.toContain('SKS semester depan maksimal');

    // 2. Modal Tambah Mata Kuliah (#course-sks)
    const addBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tambah Mata Kuliah'),
    ) as HTMLButtonElement;
    await act(async () => {
      addBtn.click();
    });

    const courseNameInput = container.querySelector('#course-name') as HTMLInputElement;
    const courseSksInput = container.querySelector('#course-sks') as HTMLInputElement;
    const courseForm = courseSksInput.closest('form') as HTMLFormElement;

    expect(courseSksInput.value).toBe('3');
    await act(async () => {
      setNativeInputValue(courseNameInput, 'Basis Data');
      setNativeInputValue(courseSksInput, '');
    });
    expect(courseSksInput.value).toBe('');

    // Submit SKS kosong ditolak
    await act(async () => {
      courseForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.addCourseToSemester).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Jumlah SKS tidak boleh kosong.');

    // Submit SKS > 12 ditolak
    await act(async () => {
      setNativeInputValue(courseSksInput, '15');
    });
    await act(async () => {
      courseForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.addCourseToSemester).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Jumlah SKS maksimal 12.');

    // Submit SKS valid (4)
    await act(async () => {
      setNativeInputValue(courseSksInput, '4');
    });
    await act(async () => {
      courseForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockState.addCourseToSemester).toHaveBeenCalledWith('sem-1', {
      name: 'Basis Data',
      sks: 4,
      gradeLetter: 'A',
    });
  });

  it('Scenario 1, 4, 6, 7: InsightsPage simulated SKS input allows clearing to "" without forcing 0 and validates bounds', async () => {
    await act(async () => {
      root.render(React.createElement(InsightsPage));
    });

    const simRow1Sks = container.querySelector(
      'input[aria-label="SKS mata kuliah simulasi 1"]',
    ) as HTMLInputElement;
    expect(simRow1Sks.value).toBe('3');

    // Hapus sampai kosong -> tetap "" dan tampilkan pesan error
    await act(async () => {
      simulateBackspaceFromEnd(simRow1Sks);
    });
    expect(simRow1Sks.value).toBe('');
    expect(container.textContent).toContain('Jumlah SKS tidak boleh kosong.');

    // Masukkan nilai > 12 -> tetap terbaca "15" dengan pesan error
    await act(async () => {
      setNativeInputValue(simRow1Sks, '15');
    });
    expect(simRow1Sks.value).toBe('15');
    expect(container.textContent).toContain('Jumlah SKS maksimal 12.');

    // Masukkan nilai valid baru -> error hilang
    await act(async () => {
      setNativeInputValue(simRow1Sks, '4');
    });
    expect(simRow1Sks.value).toBe('4');
    expect(container.textContent).not.toContain('Jumlah SKS maksimal 12.');
  });

  it('Scenario 10: Logout and login with a different account resets all numeric inputs cleanly without data leakage', async () => {
    await act(async () => {
      root.render(React.createElement(ProfilePage));
    });

    const semInput = container.querySelector('#prof-sem') as HTMLInputElement;
    const gpaInput = container.querySelector('#prof-gpa') as HTMLInputElement;

    // User A sedang mengedit input tetapi belum disimpan
    await act(async () => {
      setNativeInputValue(semInput, '9');
      setNativeInputValue(gpaInput, '3.99');
    });
    expect(semInput.value).toBe('9');
    expect(gpaInput.value).toBe('3.99');

    // Logout
    await act(async () => {
      await mockState.logout();
    });
    await act(async () => {
      root.render(React.createElement(ProfilePage));
    });
    expect(semInput.value).toBe('');
    expect(gpaInput.value).toBe('');

    // Login dengan Akun B
    mockState.user = makeUserB();
    mockState.semesters = makeSemestersFor('uid-akun-b');
    await act(async () => {
      root.render(React.createElement(ProfilePage));
    });

    expect(semInput.value).toBe('2');
    expect(gpaInput.value).toBe('3.4');
  });
});
