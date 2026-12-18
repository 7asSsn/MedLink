import { privateFile, privateFilesEnabled } from './private-files';
import { newId } from './ids';
import { connectFirestoreEmulator, deleteField, doc, getDocFromServer, getFirestore, setDoc } from 'firebase/firestore';
import { connectStorageEmulator, deleteObject, getBlob, getMetadata, getStorage, listAll, ref, uploadBytes, uploadBytesResumable } from 'firebase/storage';
import { pagesPreview, firebaseApp, useEmulators, emulatorHost, emulatorPort } from './auth';
import { readPreviewProfile, savePreviewProfile } from './preview-profile';

export const db = !pagesPreview && firebaseApp ? getFirestore(firebaseApp) : null;
const storage = !pagesPreview && firebaseApp ? getStorage(firebaseApp) : null;
if (useEmulators && !pagesPreview) {
  connectFirestoreEmulator(db, emulatorHost, emulatorPort(Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT || 8080)));
  connectStorageEmulator(storage, emulatorHost, emulatorPort(Number(import.meta.env.VITE_STORAGE_EMULATOR_PORT || 9199)));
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
  if (privateFilesEnabled) return privateFile(uid, 'list');
  const listing = await listAll(reports(uid));
  return listing.items.map(item => ({ id: item.name, name: item.name.slice(37) }));
}

export async function uploadReport(uid, file, uploadId = newId()) {
  const types = { 'application/pdf': '%PDF-', 'image/png': '\x89PNG\r\n\x1a\n', 'image/jpeg': '\xff\xd8\xff' };
  const signature = types[file.type];
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!signature || !String.fromCharCode(...header).startsWith(signature) || file.size > 10 * 1024 * 1024) {
    throw new Error('Choose a valid PDF, PNG or JPG under 10 MB.');
  }
  const name = file.name.replace(/[\/\\]/g, '_').slice(0, 120);
  if (privateFilesEnabled) {
    const id = uploadId + '-' + name;
    await privateFile(uid, 'upload', id, file);
    return id;
  }
  const report = ref(reports(uid), uploadId + '-' + name);
  try {
    await getMetadata(report);
  } catch (error) {
    if (error.code !== 'storage/object-not-found') throw error;
    await uploadBytes(report, file, { contentType: file.type });
  }
  return report.name;
}

export const removeReport = (uid, id) => privateFilesEnabled ? privateFile(uid, 'delete', id) : deleteObject(ref(reports(uid), id));
export const loadReport = (uid, id) => privateFilesEnabled ? privateFile(uid, 'read', id) : getBlob(ref(reports(uid), id));

// Profile photo: private, owner-only object plus a pointer in the private profile (values.photo). Never public.
const PHOTO_FILE = /^photo-[A-Za-z0-9-]{8,64}$/;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const photoPathOf = (uid, file) => 'patients/' + uid + '/profile/' + file;
export const isOwnPhotoPath = (uid, path) => typeof path === 'string'
  && path.startsWith('patients/' + uid + '/profile/') && PHOTO_FILE.test(path.slice(('patients/' + uid + '/profile/').length));

export async function checkPhotoFile(file) {
  const types = { 'image/png': '\x89PNG\r\n\x1a\n', 'image/jpeg': '\xff\xd8\xff' };
  const signature = types[file.type];
  if (!signature) return 'Choose a JPG or PNG photo.';
  if (file.size > PHOTO_MAX_BYTES) return 'That photo is larger than 5 MB. Choose a smaller one.';
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!String.fromCharCode(...header).startsWith(signature)) return 'That file is not a valid JPG or PNG photo.';
  return '';
}

/** Starts a resumable upload to a new unique object; resolves with its path once the upload has finished. */
export function uploadProfilePhoto(uid, file, onProgress) {
  if (!storage) throw firebaseNotConfigured();
  const path = photoPathOf(uid, 'photo-' + newId());
  if (privateFilesEnabled) {
    return privateFile(uid, 'upload', path.split('/').pop(), file).then(() => {
      onProgress?.(1);
      return path;
    });
  }
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });
    // Photo-only stall guard (the SDK would retry for 10 minutes): cancel if no progress for 30 s. Reports are unaffected.
    let stall;
    const arm = () => { clearTimeout(stall); stall = setTimeout(() => task.cancel(), 30_000); };
    arm();
    task.on('state_changed', snap => { arm(); onProgress?.(snap.totalBytes ? snap.bytesTransferred / snap.totalBytes : 0); },
      error => { clearTimeout(stall); reject(error); }, () => { clearTimeout(stall); resolve(path); });
  });
}

export const loadProfilePhoto = (uid, path) => {
  if (!isOwnPhotoPath(uid, path)) return Promise.reject(new Error('Invalid photo path.'));
  if (privateFilesEnabled) return privateFile(uid, 'read', path.split('/').pop());
  return getBlob(ref(storage, path));
};
export const deleteProfilePhoto = (uid, path) => {
  if (!isOwnPhotoPath(uid, path)) return Promise.resolve();
  if (privateFilesEnabled) return privateFile(uid, 'delete', path.split('/').pop());
  return deleteObject(ref(storage, path));
};

/** Writes only values.photo (acknowledged by the server); null clears it. Other profile values are untouched. */
export async function saveProfilePhotoPointer(uid, photo) {
  if (!db) throw firebaseNotConfigured();
  return withProfileTimeout(setDoc(patient(uid), { values: { photo: photo ?? deleteField() } }, { mergeFields: ['values.photo'] }), 'save');
}
