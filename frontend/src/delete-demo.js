import { deleteUser, EmailAuthProvider, getAuth, reauthenticateWithCredential } from 'firebase/auth';
import { deleteDoc, doc, getDocFromServer } from 'firebase/firestore';
import { deleteObject, getStorage, listAll, ref } from 'firebase/storage';
import { firebaseApp, pagesPreview, useEmulators } from './auth';
import { db } from './patient-data';
import { privateFilesEnabled } from './private-files';
import { withdrawEmergencyConsent } from './emergency-data';

export const canDeleteDemo = !pagesPreview && !privateFilesEnabled && (useEmulators ||
  (firebaseApp?.options.projectId === 'medlink-staging-a90e4b' &&
   location.origin === 'https://medlink-staging-a90e4b.web.app'));

export async function deleteDemo(uid, password) {
  if (!canDeleteDemo || !password) throw new Error('Unavailable');
  const user = getAuth(firebaseApp).currentUser;
  if (!user?.emailVerified || user.uid !== uid) throw new Error('Sign in again');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  const patient = doc(db, 'patients', uid);
  // Fail closed. Keep Auth until every cleanup step succeeds so the owner can retry.
  if ((await getDocFromServer(patient)).data()?.sharing?.token) await withdrawEmergencyConsent(uid);
  for (const folder of ['reports', 'profile']) {
    const path = ref(getStorage(firebaseApp), 'patients/' + uid + '/' + folder);
    const files = await listAll(path);
    for (const item of files.items) await deleteObject(item);
    const remaining = await listAll(path);
    if (remaining.items.length || remaining.prefixes.length) throw new Error('Retry cleanup');
  }
  if ((await getDocFromServer(patient)).exists()) await deleteDoc(patient);
  await deleteUser(user);
}
