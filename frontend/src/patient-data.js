import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import { connectStorageEmulator, deleteObject, getBlob, getStorage, listAll, ref, uploadBytes } from 'firebase/storage';
import { pagesPreview, firebaseApp, useEmulators } from './auth';
import { readPreviewProfile, savePreviewProfile } from './preview-profile';

const db = !pagesPreview && firebaseApp ? getFirestore(firebaseApp) : null;
const storage = !pagesPreview && firebaseApp ? getStorage(firebaseApp) : null;
if (useEmulators && !pagesPreview) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}

const patient = uid => doc(db, 'patients', uid);
const reports = uid => ref(storage, 'patients/' + uid + '/reports');

export async function readProfile(uid) {
  if (pagesPreview) return readPreviewProfile(uid);
  const snapshot = await getDoc(patient(uid));
  return snapshot.data() ?? null;
}

export async function saveProfile(uid, data) {
  if (pagesPreview) return savePreviewProfile(uid, data);
  return setDoc(patient(uid), data, { mergeFields: Object.keys(data) });
}

export async function readReports(uid) {
  const listing = await listAll(reports(uid));
  return listing.items.map(item => ({ id: item.name, name: item.name.slice(37) }));
}

export async function uploadReport(uid, file) {
  const types = { 'application/pdf': '%PDF-', 'image/png': '\x89PNG\r\n\x1a\n', 'image/jpeg': '\xff\xd8\xff' };
  const signature = types[file.type];
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!signature || !String.fromCharCode(...header).startsWith(signature) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a valid PDF, PNG or JPG under 10 MB.');
  }
  const name = file.name.replace(/[\/\\]/g, '_').slice(0, 120);
  await uploadBytes(ref(reports(uid), crypto.randomUUID() + '-' + name), file, { contentType: file.type });
}

export const removeReport = (uid, id) => deleteObject(ref(reports(uid), id));
export const loadReport = (uid, id) => getBlob(ref(reports(uid), id));
