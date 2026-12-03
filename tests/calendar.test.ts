import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSetDoc, mockUpdateDoc, mockDeleteDoc, mockDoc } = vi.hoisted(() => ({
  mockSetDoc: vi.fn(),
  mockUpdateDoc: vi.fn(),
  mockDeleteDoc: vi.fn(),
  mockDoc: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    doc: mockDoc,
    setDoc: mockSetDoc,
    updateDoc: mockUpdateDoc,
    deleteDoc: mockDeleteDoc,
    serverTimestamp: () => 'SERVER_TIMESTAMP',
  };
});

vi.mock('../src/lib/firebase', () => ({
  db: {},
  auth: {
    currentUser: {
      uid: 'uid-cal-1',
      email: 'cal@kampus.ac.id',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [],
    },
  },
}));

import { FirestoreRepository } from '../src/services/firestoreRepository';
import { addDaysISO, formatDateIndo, formatLocalDateISO } from '../src/types/academic';

describe('Academic Calendar CRUD & Date Formatting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates, updates, and deletes calendar events under user subcollection', async () => {
    mockSetDoc.mockResolvedValueOnce(undefined);
    mockUpdateDoc.mockResolvedValueOnce(undefined);
    mockDeleteDoc.mockResolvedValueOnce(undefined);

    await FirestoreRepository.createEvent('uid-cal-1', 'evt-101', {
      title: '  Kuliah Sistem Terdistribusi  ',
      category: 'class',
      date: '2026-11-15',
      startTime: '08:00',
      endTime: '10:30',
      location: 'Labtek V',
      notes: 'Bawa laptop',
    });

    expect(mockSetDoc).toHaveBeenCalledWith(
      'users/uid-cal-1/events/evt-101',
      expect.objectContaining({
        id: 'evt-101',
        userId: 'uid-cal-1',
        title: 'Kuliah Sistem Terdistribusi',
        category: 'class',
        date: '2026-11-15',
      }),
    );

    await FirestoreRepository.updateEvent('uid-cal-1', 'evt-101', {
      location: 'Ruang A204',
    });
    expect(mockUpdateDoc).toHaveBeenCalledWith('users/uid-cal-1/events/evt-101', {
      location: 'Ruang A204',
    });

    await FirestoreRepository.deleteEvent('uid-cal-1', 'evt-101');
    expect(mockDeleteDoc).toHaveBeenCalledWith('users/uid-cal-1/events/evt-101');
  });

  it('formats local ISO dates and offsets deterministically across month boundaries', () => {
    const base = new Date(2026, 10, 29); // 29 Nov 2026
    expect(formatLocalDateISO(base)).toBe('2026-11-29');
    expect(addDaysISO(base, 2)).toBe('2026-12-01');
    expect(formatDateIndo('2026-11-29')).toContain('2026');
  });
});
