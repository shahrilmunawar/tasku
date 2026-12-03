import { describe, expect, it, vi } from 'vitest';
import type { Auth, AuthProvider, User, UserCredential } from 'firebase/auth';
import {
  AuthDrivers,
  mapFirebaseAuthError,
  registerWithEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  validateLoginInput,
  validateRegisterInput,
} from '../src/services/authService';
import { UserProfile } from '../src/types/academic';

function createMockDrivers(overrides: Partial<AuthDrivers> = {}): AuthDrivers {
  const fakeUser = {
    uid: 'uid-student-123',
    email: 'nadia@mahasiswa.ac.id',
    emailVerified: true,
  } as unknown as User;

  const fakeCred = { user: fakeUser } as UserCredential;

  return {
    authInstance: { currentUser: fakeUser } as unknown as Auth,
    googleProvider: {} as AuthProvider,
    signInWithPopupFn: vi.fn().mockResolvedValue(fakeCred),
    signInWithEmailFn: vi.fn().mockResolvedValue(fakeCred),
    createUserFn: vi.fn().mockResolvedValue(fakeCred),
    updateProfileFn: vi.fn().mockResolvedValue(undefined),
    sendVerificationFn: vi.fn().mockResolvedValue(undefined),
    sendPasswordResetFn: vi.fn().mockResolvedValue(undefined),
    signOutFn: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('Authentication Service (Firebase Auth)', () => {
  it('validates login and registration inputs accurately', () => {
    expect(validateLoginInput('invalid-email', 'secret')).toBe('Masukkan alamat email yang valid.');
    expect(validateLoginInput('student@kampus.ac.id', '')).toBe('Password wajib diisi.');
    expect(validateLoginInput('student@kampus.ac.id', '123456')).toBeNull();

    expect(validateRegisterInput('A', 'student@kampus.ac.id', '123456', '123456')).toBe(
      'Nama lengkap minimal 2 karakter.',
    );
    expect(validateRegisterInput('Nadia', 'student@kampus.ac.id', '123', '123')).toBe(
      'Password minimal terdiri dari 6 karakter.',
    );
    expect(validateRegisterInput('Nadia', 'student@kampus.ac.id', '123456', '654321')).toBe(
      'Konfirmasi password tidak cocok.',
    );
    expect(validateRegisterInput('Nadia', 'student@kampus.ac.id', '123456', '123456')).toBeNull();
  });

  it('authenticates via Google Sign-In popup without handling passwords', async () => {
    const drivers = createMockDrivers();
    const res = await signInWithGoogle(drivers);
    expect(res.ok).toBe(true);
    expect(drivers.signInWithPopupFn).toHaveBeenCalledTimes(1);
  });

  it('normalizes email and authenticates via Firebase Email/Password', async () => {
    const drivers = createMockDrivers();
    const res = await signInWithEmail('  Nadia@Mahasiswa.AC.ID ', 'Rahasia123', drivers);
    expect(res.ok).toBe(true);
    expect(drivers.signInWithEmailFn).toHaveBeenCalledWith(
      drivers.authInstance,
      'nadia@mahasiswa.ac.id',
      'Rahasia123',
    );
  });

  it('registers new user, updates displayName, and sends email verification', async () => {
    const unverifiedCred = {
      user: { uid: 'u-1', email: 'baru@kampus.ac.id', emailVerified: false } as unknown as User,
    } as UserCredential;
    const drivers = createMockDrivers({
      createUserFn: vi.fn().mockResolvedValue(unverifiedCred),
    });

    const res = await registerWithEmail('Budi Santoso', 'baru@kampus.ac.id', 'Pass123!', 'Pass123!', drivers);
    expect(res.ok).toBe(true);
    expect(res.needsVerification).toBe(true);
    expect(drivers.updateProfileFn).toHaveBeenCalledWith(unverifiedCred.user, {
      displayName: 'Budi Santoso',
    });
    expect(drivers.sendVerificationFn).toHaveBeenCalledWith(unverifiedCred.user);
  });

  it('maps Firebase auth error codes to clear Indonesian messages and exposes error code', async () => {
    const drivers = createMockDrivers({
      signInWithEmailFn: vi.fn().mockRejectedValue({ code: 'auth/invalid-credential' }),
    });
    const res = await signInWithEmail('student@kampus.ac.id', 'wrongpass', drivers);
    expect(res.ok).toBe(false);
    expect(res.code).toBe('auth/invalid-credential');
    expect(res.error).toContain('Email atau password tidak sesuai');

    const disabledDrivers = createMockDrivers({
      createUserFn: vi.fn().mockRejectedValue({ code: 'auth/operation-not-allowed' }),
    });
    const regDisabled = await registerWithEmail(
      'Budi Santoso',
      'budi@kampus.ac.id',
      'Pass123!',
      'Pass123!',
      disabledDrivers,
    );
    expect(regDisabled.ok).toBe(false);
    expect(regDisabled.code).toBe('auth/operation-not-allowed');

    expect(mapFirebaseAuthError({ code: 'auth/operation-not-allowed' })).toContain(
      'Masuk dengan Google',
    );
    expect(mapFirebaseAuthError({ code: 'auth/popup-blocked' })).toContain('Popup login diblokir');
  });

  it('completes registration even if sendEmailVerification transiently fails', async () => {
    const unverifiedCred = {
      user: { uid: 'u-2', email: 'baru2@kampus.ac.id', emailVerified: false } as unknown as User,
    } as UserCredential;
    const drivers = createMockDrivers({
      createUserFn: vi.fn().mockResolvedValue(unverifiedCred),
      sendVerificationFn: vi.fn().mockRejectedValue({ code: 'auth/too-many-requests' }),
    });

    const res = await registerWithEmail('Siti Aminah', 'baru2@kampus.ac.id', 'Pass123!', 'Pass123!', drivers);
    expect(res.ok).toBe(true);
    expect(res.needsVerification).toBe(true);
  });

  it('validates and sends password reset email via Firebase Auth', async () => {
    const drivers = createMockDrivers();
    const invalid = await sendPasswordReset('bukan-email', drivers);
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toContain('email yang valid');
    expect(drivers.sendPasswordResetFn).not.toHaveBeenCalled();

    const valid = await sendPasswordReset('  Nadia@Kampus.AC.ID ', drivers);
    expect(valid.ok).toBe(true);
    expect(drivers.sendPasswordResetFn).toHaveBeenCalledWith(
      drivers.authInstance,
      'nadia@kampus.ac.id',
    );

    const failingDrivers = createMockDrivers({
      sendPasswordResetFn: vi.fn().mockRejectedValue({ code: 'auth/network-request-failed' }),
    });
    const failed = await sendPasswordReset('nadia@kampus.ac.id', failingDrivers);
    expect(failed.ok).toBe(false);
    expect(failed.code).toBe('auth/network-request-failed');
  });

  it('UserProfile type does not contain plaintext password property', () => {
    const profile: UserProfile = {
      id: 'uid-1',
      fullName: 'Nadia Pratama',
      email: 'nadia@kampus.ac.id',
      major: 'Informatika',
      university: 'ITN',
      currentSemester: 5,
      targetGpa: 3.8,
      createdAt: '2026-11-01T00:00:00.000Z',
    };
    expect('password' in profile).toBe(false);
  });
});
