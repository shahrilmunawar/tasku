import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockSetDoc,
  mockUpdateDoc,
  mockDeleteDoc,
  mockDoc,
} = vi.hoisted(() => ({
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
      uid: 'uid-test-1',
      email: 'student@kampus.ac.id',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [],
    },
  },
}));

import { FirestoreRepository, toFriendlyPersistenceError } from '../src/services/firestoreRepository';

describe('Tasks CRUD & Cloud Error Propagation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a task scoped to the authenticated user with bounded fields and server timestamps', async () => {
    mockSetDoc.mockResolvedValueOnce(undefined);

    await FirestoreRepository.createTask('uid-test-1', 'task-abc', {
      title: '  Laporan Basis Data  ',
      description: '  Analisis query index  ',
      course: 'Basis Data Lanjut',
      deadline: '2026-11-20T23:59',
      priority: 'High',
      status: 'To Do',
      attachments: [{ id: 'att-1', name: 'Rubrik PDF', url: 'https://kampus.ac.id/rubrik.pdf' }],
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [docRef, payload] = mockSetDoc.mock.calls[0];
    expect(docRef).toBe('users/uid-test-1/tasks/task-abc');
    expect(payload).toMatchObject({
      id: 'task-abc',
      userId: 'uid-test-1',
      title: 'Laporan Basis Data',
      description: 'Analisis query index',
      course: 'Basis Data Lanjut',
      deadline: '2026-11-20T23:59',
      priority: 'High',
      status: 'To Do',
      attachments: [{ id: 'att-1', name: 'Rubrik PDF', url: 'https://kampus.ac.id/rubrik.pdf' }],
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    });
  });

  it('updates task status and deletes task cleanly', async () => {
    mockUpdateDoc.mockResolvedValueOnce(undefined);
    mockDeleteDoc.mockResolvedValueOnce(undefined);

    await FirestoreRepository.updateTask('uid-test-1', 'task-abc', {
      status: 'Completed',
    });
    expect(mockUpdateDoc).toHaveBeenCalledWith('users/uid-test-1/tasks/task-abc', {
      status: 'Completed',
      updatedAt: 'SERVER_TIMESTAMP',
    });

    await FirestoreRepository.deleteTask('uid-test-1', 'task-abc');
    expect(mockDeleteDoc).toHaveBeenCalledWith('users/uid-test-1/tasks/task-abc');
  });

  it('rejects and surfaces permission/network errors instead of claiming save succeeded', async () => {
    mockSetDoc.mockRejectedValueOnce(new Error('Missing or insufficient permissions'));

    await expect(
      FirestoreRepository.createTask('uid-test-1', 'task-fail', {
        title: 'Tugas Gagal',
        description: '',
        course: 'RPL',
        deadline: '2026-11-25T10:00',
        priority: 'Medium',
        status: 'To Do',
      }),
    ).rejects.toThrow(/Missing or insufficient permissions/);

    const friendly = toFriendlyPersistenceError(
      new Error(JSON.stringify({ error: 'Missing or insufficient permissions.' })),
    );
    expect(friendly).toContain('Akses penyimpanan ditolak');
  });
});
