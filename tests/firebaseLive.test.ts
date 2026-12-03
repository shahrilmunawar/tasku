import { describe, expect, it } from 'vitest';
import {
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db, testFirestoreConnection } from '../src/lib/firebase';
import { mapFirebaseAuthError } from '../src/services/authService';
import { toFriendlyPersistenceError } from '../src/services/firestoreRepository';

/**
 * Pengujian Integrasi Nyata terhadap Proyek Firebase Provisioned:
 * - Project ID: gen-lang-client-0128321612
 * - Firestore Database ID: ai-studio-taskuyourcampusl-2f76fccb-46a3-45e8-82f2-083ed3d3acd6
 *
 * Menguji perilaku nyata dari server Firebase:
 * 1. Konektivitas langsung ke database Firestore live.
 * 2. Penolakan Firestore Security Rules (PERMISSION_DENIED) untuk baca/list/tulis/ubah/hapus tanpa autentikasi terverifikasi.
 * 3. Status provider autentikasi di server Identity Toolkit.
 * 4. Penanganan koneksi terputus (offline) secara nyata dengan disableNetwork/enableNetwork.
 */
describe('Live Firebase Integration & Security Rules Verification', () => {
  it('reaches live provisioned Firestore database without offline error', async () => {
    const probe = await testFirestoreConnection();
    expect(probe.offline).toBe(false);
    expect(probe.connected).toBe(true);
  }, 15000);

  it('rejects unauthenticated get, list, create, update, and delete on user & subcollection paths with permission-denied', async () => {
    const targetUid = 'live-isolation-probe-user-a';

    await expect(getDoc(doc(db, 'users', targetUid))).rejects.toThrow(/permission/i);

    await expect(
      getDocs(query(collection(db, 'users', targetUid, 'tasks'), where('userId', '==', targetUid))),
    ).rejects.toThrow(/permission/i);

    await expect(
      setDoc(doc(db, 'users', targetUid, 'tasks', 'probe-task-1'), {
        id: 'probe-task-1',
        userId: targetUid,
        title: 'Uji Penolakan Server',
      }),
    ).rejects.toThrow(/permission/i);

    await expect(
      updateDoc(doc(db, 'users', targetUid, 'notes', 'probe-note-1'), {
        title: 'Uji Ubah Tanpa Izin',
      }),
    ).rejects.toThrow(/permission/i);

    await expect(
      deleteDoc(doc(db, 'users', targetUid, 'events', 'probe-evt-1')),
    ).rejects.toThrow(/permission/i);

    await expect(
      getDocs(query(collection(db, 'users', targetUid, 'semesters'), where('userId', '==', targetUid))),
    ).rejects.toThrow(/permission/i);

    await expect(
      getDoc(doc(db, 'users', targetUid, 'focusStats', 'summary')),
    ).rejects.toThrow(/permission/i);
  }, 20000);

  it('verifies live Firebase Auth provider response and maps error gracefully', async () => {
    let observedError: unknown = null;
    try {
      await signInWithEmailAndPassword(auth, 'probe-real-check@example.com', 'InvalidPass123!');
    } catch (err) {
      observedError = err;
    }

    expect(observedError).not.toBeNull();
    const friendly = mapFirebaseAuthError(observedError);
    expect(friendly.length).toBeGreaterThan(10);
  }, 15000);

  it('reports offline network failure explicitly when Firestore network is disabled and recovers after re-enabling', async () => {
    await disableNetwork(db);
    try {
      const probeOffline = await testFirestoreConnection();
      expect(probeOffline.offline).toBe(true);
      expect(probeOffline.connected).toBe(false);
      expect(probeOffline.error).toContain('offline');

      let rawErr: unknown = null;
      try {
        await getDocFromServer(doc(db, 'users', 'offline-probe-uid'));
      } catch (err) {
        rawErr = err;
      }
      expect(rawErr).not.toBeNull();
      const friendlyErr = toFriendlyPersistenceError(rawErr);
      expect(friendlyErr).toContain('offline');
    } finally {
      await enableNetwork(db);
    }

    const recovered = await testFirestoreConnection();
    expect(recovered.connected).toBe(true);
    expect(recovered.offline).toBe(false);
  }, 20000);
});
