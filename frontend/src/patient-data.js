import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc } from 'firebase/firestore';
import { connectStorageEmulator, deleteObject, getBlob, getMetadata, getStorage, listAll, ref, uploadBytes } from 'firebase/storage';
import { pagesPreview, firebaseApp, useEmulators, emulatorHost, emulatorPort } from './auth';
import { readPreviewProfile, savePreviewProfile } from './preview-profile';

export const db = !pagesPreview && firebaseApp ? getFirestore(firebaseApp) : null;
const storage = !pagesPreview && firebaseApp ? getStorage(firebaseApp) : null;
if (useEmulators && !pagesPreview) {
  connectFirestoreEmulator(db, emulatorHost, emulatorPort(8080));
  connectStorageEmulator(storage, emulatorHost, emulatorPort(9199));
}

const patient = uid => doc(db, 'patients', uid);
const reports = uid => ref(storage, 'patients/' + uid + '/reports');

const PROFILE_REQUEST_TIMEOUT_MS = 8_000;

async function withProfileTimeout(request, operation) {
  let timer;
  try {
    return await Promise.race([
      request,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error('The medical profile service did not respond in time.');
          error.code = `profile/${operation}-timeout`;
          reject(error);
        }, PROFILE_REQUEST_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function firebaseNotConfigured() {
  const error = new Error('Firebase profile storage is not configured.');
  error.code = 'firebase/not-configured';
  return error;
}

export async function readProfile(uid) {
  if (pagesPreview) return readPreviewProfile(uid);
  if (!db) throw firebaseNotConfigured();
  const snapshot = await withProfileTimeout(getDocFromServer(patient(uid)), 'read');
  return snapshot.data() ?? null;
}

export async function saveProfile(uid, data) {
  if (pagesPreview) return savePreviewProfile(uid, data);
  if (!db) throw firebaseNotConfigured();
  // A timed-out write may still be acknowledged later by Firebase. Keep the
  // form in place; only an acknowledged submission may advance onboarding.
  return withProfileTimeout(setDoc(patient(uid), data, { mergeFields: Object.keys(data) }), 'save');
}

export async function readReports(uid) {
  const listing = await listAll(reports(uid));
  return listing.items.map(item => ({ id: item.name, name: item.name.slice(37) }));
}

export async function uploadReport(uid, file, uploadId = crypto.randomUUID()) {
  const types = { 'application/pdf': '%PDF-', 'image/png': '\x89PNG\r\n\x1a\n', 'image/jpeg': '\xff\xd8\xff' };
  const signature = types[file.type];
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!signature || !String.fromCharCode(...header).startsWith(signature) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a valid PDF, PNG or JPG under 10 MB.');
  }
  const name = file.name.replace(/[\/\\]/g, '_').slice(0, 120);
  const report = ref(reports(uid), uploadId + '-' + name);
  try {
    await getMetadata(report);
  } catch (error) {
    if (error.code !== 'storage/object-not-found') throw error;
    await uploadBytes(report, file, { contentType: file.type });
  }
  return report.name;
}

export const removeReport = (uid, id) => deleteObject(ref(reports(uid), id));
export const loadReport = (uid, id) => getBlob(ref(reports(uid), id));
