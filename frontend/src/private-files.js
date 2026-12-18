import { getAuth } from 'firebase/auth';
import { firebaseApp, pagesPreview, useEmulators } from './auth';

const project = import.meta.env.VITE_SUPABASE_PROJECT_REF;
export const privateFilesEnabled = Boolean(project && !pagesPreview && !useEmulators);

export async function privateFile(uid, operation, id = '', file) {
  const user = firebaseApp && getAuth(firebaseApp).currentUser;
  if (!privateFilesEnabled || !/^[a-z0-9]{20}$/.test(project) ||
      !user?.emailVerified || user.uid !== uid) throw new Error('Private storage unavailable');
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch('https://' + project + '.supabase.co/functions/v1/medlink-files', {
      method: 'POST', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: controller.signal, body: file,
      headers: { Authorization: 'Bearer ' + token, 'X-Operation': operation, 'X-File': encodeURIComponent(id) }
    });
    if (!response.ok) throw new Error('Private file request failed');
    if (operation === 'list') return await response.json();
    if (operation === 'read') return await response.blob();
  } finally { clearTimeout(timer); }
}
