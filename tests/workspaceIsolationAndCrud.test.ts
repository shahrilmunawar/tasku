import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetDoc,
  mockSetDoc,
  mockUpdateDoc,
  mockDeleteDoc,
  mockGetDocs,
  mockOnSnapshot,
  mockDoc,
  mockCollection,
  mockQuery,
  mockWhere,
  mockBatchDelete,
  mockBatchSet,
  mockBatchCommit,
} = vi.hoisted(() => ({
  mockGetDoc: vi.fn(),
  mockSetDoc: vi.fn(),
  mockUpdateDoc: vi.fn(),
  mockDeleteDoc: vi.fn(),
  mockGetDocs: vi.fn(),
  mockOnSnapshot: vi.fn(() => () => {}),
  mockDoc: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  mockCollection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  mockQuery: vi.fn((colPath: string, ...constraints: unknown[]) => ({ colPath, constraints })),
  mockWhere: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  mockBatchDelete: vi.fn(),
  mockBatchSet: vi.fn(),
  mockBatchCommit: vi.fn(),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    doc: mockDoc,
    collection: mockCollection,
    query: mockQuery,
    where: mockWhere,
    getDoc: mockGetDoc,
    getDocs: mockGetDocs,
    onSnapshot: mockOnSnapshot,
    setDoc: mockSetDoc,
    updateDoc: mockUpdateDoc,
    deleteDoc: mockDeleteDoc,
    writeBatch: () => ({
      delete: mockBatchDelete,
      set: mockBatchSet,
      commit: mockBatchCommit,
    }),
    serverTimestamp: () => 'SERVER_TIMESTAMP',
  };
});

vi.mock('../src/lib/firebase', () => ({
  db: {},
  auth: {
    currentUser: {
      uid: 'uid-akun-a',
      email: 'akun-a@kampus.ac.id',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [],
    },
  },
}));

import { FirestoreRepository } from '../src/services/firestoreRepository';

describe('FirestoreRepository Full Collection CRUD & User Path Isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates, updates, and deletes notes and semesters/courses scoped to userId', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    mockUpdateDoc.mockResolvedValue(undefined);
    mockDeleteDoc.mockResolvedValue(undefined);

    await FirestoreRepository.createNote('uid-akun-a', 'note-1', {
      title: 'Catatan Algoritma',
      content: 'Dynamic programming memoization.',
      category: 'Algoritma',
    });
    expect(mockSetDoc).toHaveBeenCalledWith(
      'users/uid-akun-a/notes/note-1',
      expect.objectContaining({ id: 'note-1', userId: 'uid-akun-a', title: 'Catatan Algoritma' }),
    );

    await FirestoreRepository.updateNote('uid-akun-a', 'note-1', {
      isPinned: true,
    });
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      'users/uid-akun-a/notes/note-1',
      expect.objectContaining({ isPinned: true }),
    );

    await FirestoreRepository.deleteNote('uid-akun-a', 'note-1');
    expect(mockDeleteDoc).toHaveBeenCalledWith('users/uid-akun-a/notes/note-1');

    await FirestoreRepository.createSemester('uid-akun-a', {
      id: 'sem-1',
      userId: 'uid-akun-a',
      name: 'Semester 1',
      order: 1,
      courses: [],
    });
    expect(mockSetDoc).toHaveBeenCalledWith(
      'users/uid-akun-a/semesters/sem-1',
      expect.objectContaining({ id: 'sem-1', userId: 'uid-akun-a', name: 'Semester 1' }),
    );

    await FirestoreRepository.updateSemesterCourses('uid-akun-a', 'sem-1', [
      { id: 'c1', name: 'Kalkulus', sks: 3, gradeLetter: 'A' },
    ]);
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      'users/uid-akun-a/semesters/sem-1',
      expect.objectContaining({
        courses: [{ id: 'c1', name: 'Kalkulus', sks: 3, gradeLetter: 'A' }],
      }),
    );

    await FirestoreRepository.deleteSemester('uid-akun-a', 'sem-1');
    expect(mockDeleteDoc).toHaveBeenCalledWith('users/uid-akun-a/semesters/sem-1');
  });

  it('persists focusStats and user profile strictly under the target user path', async () => {
    mockSetDoc.mockResolvedValue(undefined);
    mockUpdateDoc.mockResolvedValue(undefined);

    await FirestoreRepository.saveFocusStats({
      userId: 'uid-akun-b',
      completedSessions: 3,
      totalFocusMinutes: 75,
      lastSessionDate: '2026-11-12',
      sessions: [
        {
          id: 'fs-1',
          date: '2026-11-12',
          startedAt: '2026-11-12T10:00:00.000Z',
          minutes: 25,
          taskTitle: 'Laporan AI',
        },
      ],
    });
    expect(mockSetDoc).toHaveBeenCalledWith(
      'users/uid-akun-b/focusStats/summary',
      expect.objectContaining({
        userId: 'uid-akun-b',
        completedSessions: 3,
        totalFocusMinutes: 75,
        sessions: [
          expect.objectContaining({ id: 'fs-1', minutes: 25, taskTitle: 'Laporan AI' }),
        ],
      }),
    );

    await FirestoreRepository.updateUserProfile('uid-akun-b', {
      fullName: 'Budi Santoso',
      reminderEnabled: true,
      reminderLeadMinutes: 30,
    });
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      'users/uid-akun-b/'.slice(0, -1),
      expect.objectContaining({ fullName: 'Budi Santoso', reminderLeadMinutes: 30 }),
    );
  });

  it('scopes list queries explicitly with where(userId == uid) matching Firestore list rules', () => {
    const noop = () => {};
    FirestoreRepository.subscribeTasks('uid-akun-a', noop, noop);
    FirestoreRepository.subscribeEvents('uid-akun-a', noop, noop);
    FirestoreRepository.subscribeSemesters('uid-akun-a', noop, noop);
    FirestoreRepository.subscribeNotes('uid-akun-a', noop, noop);
    FirestoreRepository.subscribeFocusStats('uid-akun-a', noop, noop);

    expect(mockWhere).toHaveBeenCalledTimes(5);
    for (const call of mockWhere.mock.calls) {
      expect(call).toEqual(['userId', '==', 'uid-akun-a']);
    }
  });
});
