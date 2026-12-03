import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockSetDoc,
  mockUpdateDoc,
  mockOnSnapshot,
  mockDoc,
  mockCollection,
  mockQuery,
  mockWhere,
} = vi.hoisted(() => ({
  mockSetDoc: vi.fn(),
  mockUpdateDoc: vi.fn(),
  mockOnSnapshot: vi.fn(),
  mockDoc: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  mockCollection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  mockQuery: vi.fn((colPath: string, ...constraints: unknown[]) => ({ colPath, constraints })),
  mockWhere: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    doc: mockDoc,
    collection: mockCollection,
    query: mockQuery,
    where: mockWhere,
    setDoc: mockSetDoc,
    updateDoc: mockUpdateDoc,
    onSnapshot: mockOnSnapshot,
    serverTimestamp: () => 'SERVER_TIMESTAMP',
  };
});

vi.mock('../src/lib/firebase', () => ({
  db: {},
  googleAuthProvider: {},
  auth: {
    currentUser: {
      uid: 'uid-secret-student-999',
      email: 'rahasia.mahasiswa@kampus.ac.id',
      emailVerified: true,
      isAnonymous: false,
      tenantId: 'tenant-secret-1',
      providerData: [
        {
          providerId: 'password',
          displayName: 'Mahasiswa Rahasia',
          email: 'rahasia.mahasiswa@kampus.ac.id',
          photoURL: null,
        },
      ],
    },
  },
}));

import {
  FirestoreRepository,
  OperationType,
  handleFirestoreError,
} from '../src/services/firestoreRepository';
import { mapFirebaseAuthError } from '../src/services/authService';
import { getSafeExternalHref, validateSafeAttachmentUrl } from '../src/utils/urlValidation';

describe('Phase 2A Security Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Attachment URL Validation', () => {
    it('blocks dangerous protocols, case variants, control chars, whitespace obfuscation, protocol-relative, and embedded credentials', () => {
      const dangerousUrls = [
        'javascript:alert(1)',
        'JaVaScRiPt:alert(document.cookie)',
        '  javascript:alert(1)  ',
        'java\tscript:alert(1)',
        'java\nscript:alert(1)',
        'java script:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'DATA:image/svg+xml,<svg onload=alert(1)>',
        'vbscript:msgbox(1)',
        'file:///etc/passwd',
        'blob:https://tasku.app/abc-123',
        'about:blank',
        '//evil.example.com/payload.js',
        'https://user:pass@evil.example.com/doc.pdf',
        'https://kampus.ac.id/\u0000payload',
        '',
        '   ',
      ];

      for (const unsafe of dangerousUrls) {
        expect(validateSafeAttachmentUrl(unsafe, { allowImplicitHttps: false }).ok).toBe(false);
        expect(validateSafeAttachmentUrl(unsafe, { allowImplicitHttps: true }).ok).toBe(false);
        expect(getSafeExternalHref(unsafe)).toBeNull();
      }

      const oversized = `https://kampus.ac.id/${'a'.repeat(1000)}`;
      expect(validateSafeAttachmentUrl(oversized).ok).toBe(false);
    });

    it('accepts valid http/https URLs and normalizes implicit https only when explicitly allowed', () => {
      const validHttps = validateSafeAttachmentUrl('HTTPS://Drive.Google.com/file/d/123/view');
      expect(validHttps).toEqual({
        ok: true,
        url: 'https://drive.google.com/file/d/123/view',
      });

      const validHttp = validateSafeAttachmentUrl('http://portal.kampus.ac.id/silabus.pdf');
      expect(validHttp).toEqual({
        ok: true,
        url: 'http://portal.kampus.ac.id/silabus.pdf',
      });

      expect(validateSafeAttachmentUrl('drive.google.com/file/1', { allowImplicitHttps: false }).ok).toBe(
        false,
      );
      expect(validateSafeAttachmentUrl('drive.google.com/file/1', { allowImplicitHttps: true })).toEqual({
        ok: true,
        url: 'https://drive.google.com/file/1',
      });

      expect(getSafeExternalHref('https://kampus.ac.id/materi.pdf')).toBe(
        'https://kampus.ac.id/materi.pdf',
      );
    });

    it('rejects unsafe attachment URLs in repository writes and strips unsafe URLs when reading snapshots', async () => {
      await expect(
        FirestoreRepository.createTask('uid-secret-student-999', 'task-xss', {
          title: 'Tugas Uji',
          description: 'Uji validasi tautan',
          course: 'Keamanan Informasi',
          deadline: '2026-12-10T23:59',
          priority: 'High',
          status: 'To Do',
          attachments: [{ id: 'a1', name: 'XSS', url: 'javascript:alert(1)' }],
        }),
      ).rejects.toThrow(/Tautan lampiran ditolak/);
      expect(mockSetDoc).not.toHaveBeenCalled();

      await expect(
        FirestoreRepository.updateTask('uid-secret-student-999', 'task-xss', {
          attachments: [{ id: 'a2', name: 'Data', url: 'data:text/html,<h1>hi</h1>' }],
        }),
      ).rejects.toThrow(/Tautan lampiran ditolak/);
      expect(mockUpdateDoc).not.toHaveBeenCalled();

      // Snapshot filtering removes unsafe links stored before hardening
      let capturedTasks: unknown[] = [];
      mockOnSnapshot.mockImplementationOnce((_q, _opts, onNext) => {
        onNext({
          metadata: { fromCache: false, hasPendingWrites: false },
          docs: [
            {
              id: 't1',
              data: () => ({
                userId: 'uid-secret-student-999',
                title: 'Tugas Lama',
                description: '',
                course: 'RPL',
                deadline: '2026-12-15T10:00',
                priority: 'Medium',
                status: 'To Do',
                attachments: [
                  { id: 'bad', name: 'Bad Link', url: 'javascript:alert(1)' },
                  { id: 'good', name: 'Good Link', url: 'https://kampus.ac.id/doc.pdf' },
                ],
                createdAt: '2026-12-01T00:00:00.000Z',
                updatedAt: '2026-12-01T00:00:00.000Z',
              }),
            },
          ],
        });
        return () => {};
      });

      FirestoreRepository.subscribeTasks(
        'uid-secret-student-999',
        (items) => {
          capturedTasks = items;
        },
        () => {},
      );

      expect(capturedTasks).toHaveLength(1);
      expect((capturedTasks[0] as { attachments: Array<{ id: string; url: string }> }).attachments).toEqual([
        { id: 'good', name: 'Good Link', url: 'https://kampus.ac.id/doc.pdf' },
      ]);
    });
  });

  describe('2. Repository Course & Avatar Validation', () => {
    it('rejects invalid course entries (SKS out of range or invalid grade) on semester writes', async () => {
      await expect(
        FirestoreRepository.createSemester('uid-secret-student-999', {
          id: 'sem-bad',
          userId: 'uid-secret-student-999',
          name: 'Semester 3',
          order: 3,
          courses: [{ id: 'c1', name: 'Kalkulus', sks: 99, gradeLetter: 'A' }],
        }),
      ).rejects.toThrow(/Detail mata kuliah/);

      await expect(
        FirestoreRepository.updateSemesterCourses('uid-secret-student-999', 'sem-bad', [
          { id: 'c1', name: 'Kalkulus', sks: 3, gradeLetter: 'Z' as never },
        ]),
      ).rejects.toThrow(/Detail mata kuliah/);
      expect(mockSetDoc).not.toHaveBeenCalled();
      expect(mockUpdateDoc).not.toHaveBeenCalled();
    });

    it('rejects unsafe avatarUrl in updateUserProfile', async () => {
      await expect(
        FirestoreRepository.updateUserProfile('uid-secret-student-999', {
          avatarUrl: 'javascript:alert(1)',
        }),
      ).rejects.toThrow(/URL foto profil tidak valid/);
      expect(mockUpdateDoc).not.toHaveBeenCalled();
    });
  });

  describe('3. PII Scrubbing in Firestore Error Logs', () => {
    it('omits email, uid, tenantId, and providerInfo from console.error and redacts path', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      let thrown: Error | null = null;
      try {
        handleFirestoreError(
          new Error('Missing or insufficient permissions for rahasia.mahasiswa@kampus.ac.id'),
          OperationType.UPDATE,
          'users/uid-secret-student-999/tasks/task-1',
        );
      } catch (err) {
        thrown = err as Error;
      }

      expect(thrown).not.toBeNull();
      const parsedThrown = JSON.parse(thrown!.message);
      expect(parsedThrown.path).toBe('users/[redacted]/tasks/task-1');
      expect(parsedThrown.error).not.toContain('rahasia.mahasiswa@kampus.ac.id');
      expect(parsedThrown).not.toHaveProperty('authInfo');

      expect(consoleSpy).toHaveBeenCalledTimes(1);
      const loggedPayload = String(consoleSpy.mock.calls[0]?.[1] ?? '');
      expect(loggedPayload).not.toContain('rahasia.mahasiswa@kampus.ac.id');
      expect(loggedPayload).not.toContain('uid-secret-student-999');
      expect(loggedPayload).not.toContain('tenant-secret-1');
      expect(loggedPayload).not.toContain('providerInfo');
      expect(loggedPayload).not.toContain('Mahasiswa Rahasia');
      expect(loggedPayload).toContain('users/[redacted]/tasks/task-1');

      consoleSpy.mockRestore();
    });
  });

  describe('4. Auth UI & Error Copy Cleanup', () => {
    it('returns clean end-user Indonesian errors without developer console URLs or setup instructions', () => {
      const opNotAllowed = mapFirebaseAuthError({ code: 'auth/operation-not-allowed' });
      const configNotFound = mapFirebaseAuthError({ code: 'auth/configuration-not-found' });

      for (const msg of [opNotAllowed, configNotFound]) {
        expect(msg).toContain('Masuk dengan Google');
        expect(msg.toLowerCase()).not.toContain('firebase console');
        expect(msg.toLowerCase()).not.toContain('sign-in method');
        expect(msg.toLowerCase()).not.toContain('console.firebase');
      }

      const authPageSource = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/AuthPage.tsx'), 'utf8');
      expect(authPageSource).not.toContain('console.firebase.google.com');
      expect(authPageSource).not.toContain('Sign-in method');
      expect(authPageSource).not.toContain('FIREBASE_PROJECT_ID');
    });
  });

  describe('5. Firestore Rules Static Hardening Verification', () => {
    it('enforces default deny, token email consistency, avatarUrl regex, and multi-element array helpers', () => {
      const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

      expect(rules).toContain('allow read, write: if false;');
      expect(rules).toContain('function isTokenEmailConsistent(data)');
      expect(rules).toContain('request.auth.token.email.lower()');
      expect(rules).toContain('function isValidAttachmentList(items)');
      expect(rules).toContain('isValidAttachmentItem(items[9])');
      expect(rules).toContain('function isValidCourseList(items)');
      expect(rules).toContain('isValidCourseItem(items[14])');
      expect(rules).toContain('function isValidFocusSessionList(items)');
      expect(rules).toContain('isValidFocusSessionItem(items[11])');
      expect(rules).toContain("item.url.matches('^https?://[^\\\\s]+$')");
      expect(rules).toContain("data.avatarUrl.matches('^https?://[^\\\\s]+$')");
    });
  });
});
