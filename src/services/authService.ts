import {
  Auth,
  AuthProvider,
  UserCredential,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseAuthProfile,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  code?: string;
  needsVerification?: boolean;
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '');
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('PASSWORD_LOGIN_DISABLED')) return 'auth/operation-not-allowed';
  if (msg.includes('CONFIGURATION_NOT_FOUND')) return 'auth/configuration-not-found';
  return '';
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateLoginInput(email: string, password: string): string | null {
  if (!isValidEmailFormat(email)) {
    return 'Masukkan alamat email yang valid.';
  }
  if (!password) {
    return 'Password wajib diisi.';
  }
  return null;
}

export function validateRegisterInput(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
): string | null {
  if (fullName.trim().length < 2) {
    return 'Nama lengkap minimal 2 karakter.';
  }
  if (!isValidEmailFormat(email)) {
    return 'Masukkan alamat email yang valid.';
  }
  if (password.length < 6) {
    return 'Password minimal terdiri dari 6 karakter.';
  }
  if (password !== confirmPassword) {
    return 'Konfirmasi password tidak cocok.';
  }
  return null;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code = extractFirebaseErrorCode(error);
  const message = error instanceof Error ? error.message : String(error);

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password tidak sesuai. Periksa kembali kredensial Anda.';
    case 'auth/email-already-in-use':
      return 'Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 6 karakter dengan kombinasi huruf dan angka.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Metode masuk dengan email dan password sedang tidak tersedia. Silakan gunakan tombol "Masuk dengan Google" untuk melanjutkan.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Jendela login Google ditutup sebelum proses selesai.';
    case 'auth/popup-blocked':
      return 'Popup login diblokir oleh browser. Izinkan popup untuk melanjutkan login Google.';
    case 'auth/network-request-failed':
      return 'Koneksi jaringan terputus saat menghubungi server autentikasi.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Tunggu beberapa saat sebelum mencoba lagi.';
    default:
      if (message.toLowerCase().includes('popup')) {
        return 'Popup login tidak dapat diselesaikan. Izinkan popup browser dan coba kembali.';
      }
      return 'Autentikasi gagal diproses. Silakan coba beberapa saat lagi.';
  }
}

export interface AuthDrivers {
  authInstance: Auth;
  googleProvider: AuthProvider;
  signInWithPopupFn: (a: Auth, p: AuthProvider) => Promise<UserCredential>;
  signInWithEmailFn: (a: Auth, e: string, p: string) => Promise<UserCredential>;
  createUserFn: (a: Auth, e: string, p: string) => Promise<UserCredential>;
  updateProfileFn: typeof updateFirebaseAuthProfile;
  sendVerificationFn: typeof sendEmailVerification;
  sendPasswordResetFn?: typeof sendPasswordResetEmail;
  signOutFn: (a: Auth) => Promise<void>;
}

const defaultDrivers: AuthDrivers = {
  authInstance: auth,
  googleProvider: googleAuthProvider,
  signInWithPopupFn: signInWithPopup,
  signInWithEmailFn: signInWithEmailAndPassword,
  createUserFn: createUserWithEmailAndPassword,
  updateProfileFn: updateFirebaseAuthProfile,
  sendVerificationFn: sendEmailVerification,
  sendPasswordResetFn: sendPasswordResetEmail,
  signOutFn: signOut,
};

export async function signInWithGoogle(drivers: AuthDrivers = defaultDrivers): Promise<AuthActionResult> {
  try {
    await drivers.signInWithPopupFn(drivers.authInstance, drivers.googleProvider);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      code: extractFirebaseErrorCode(error),
      error: mapFirebaseAuthError(error),
    };
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
  drivers: AuthDrivers = defaultDrivers,
): Promise<AuthActionResult> {
  const validationError = validateLoginInput(email, password);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  try {
    const cred = await drivers.signInWithEmailFn(
      drivers.authInstance,
      email.trim().toLowerCase(),
      password,
    );
    return { ok: true, needsVerification: !cred.user.emailVerified };
  } catch (error) {
    return {
      ok: false,
      code: extractFirebaseErrorCode(error),
      error: mapFirebaseAuthError(error),
    };
  }
}

export async function registerWithEmail(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
  drivers: AuthDrivers = defaultDrivers,
): Promise<AuthActionResult> {
  const validationError = validateRegisterInput(fullName, email, password, confirmPassword);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  try {
    const cred = await drivers.createUserFn(
      drivers.authInstance,
      email.trim().toLowerCase(),
      password,
    );
    await drivers.updateProfileFn(cred.user, { displayName: fullName.trim() });
    try {
      await drivers.sendVerificationFn(cred.user);
    } catch {
      // Tetap izinkan sesi terdaftar masuk agar pengguna dapat mengirim ulang email verifikasi
    }
    return { ok: true, needsVerification: !cred.user.emailVerified };
  } catch (error) {
    return {
      ok: false,
      code: extractFirebaseErrorCode(error),
      error: mapFirebaseAuthError(error),
    };
  }
}

export async function resendVerificationEmail(
  drivers: AuthDrivers = defaultDrivers,
): Promise<AuthActionResult> {
  const current = drivers.authInstance.currentUser;
  if (!current) {
    return { ok: false, error: 'Tidak ada sesi pengguna yang aktif.' };
  }
  try {
    await drivers.sendVerificationFn(current);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      code: extractFirebaseErrorCode(error),
      error: mapFirebaseAuthError(error),
    };
  }
}

export async function sendPasswordReset(
  email: string,
  drivers: AuthDrivers = defaultDrivers,
): Promise<AuthActionResult> {
  if (!isValidEmailFormat(email)) {
    return { ok: false, error: 'Masukkan alamat email yang valid untuk reset password.' };
  }
  const resetFn = drivers.sendPasswordResetFn ?? sendPasswordResetEmail;
  try {
    await resetFn(drivers.authInstance, email.trim().toLowerCase());
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      code: extractFirebaseErrorCode(error),
      error: mapFirebaseAuthError(error),
    };
  }
}

export async function signOutUser(drivers: AuthDrivers = defaultDrivers): Promise<AuthActionResult> {
  try {
    await drivers.signOutFn(drivers.authInstance);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      code: extractFirebaseErrorCode(error),
      error: mapFirebaseAuthError(error),
    };
  }
}
