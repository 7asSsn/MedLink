import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, sendPasswordResetEmail, sendEmailVerification,
  onAuthStateChanged, reload, signOut } from 'firebase/auth';

const env = import.meta.env;
export const pagesPreview = env.MODE === 'pages';
export const useEmulators = env.DEV && env.VITE_FIREBASE_EMULATORS === 'true';
// LAN staging (scripts/staging-lan.sh): emulator traffic goes through the Vite dev server's
// same-origin proxy, so phones on the local network can use it while the emulators stay on 127.0.0.1.
const viaProxy = useEmulators && env.VITE_EMULATOR_PROXY === 'true';
export const emulatorHost = viaProxy ? location.hostname : '127.0.0.1';
export const emulatorPort = port => viaProxy ? Number(location.port || (location.protocol === 'https:' ? 443 : 80)) : port;
const config = useEmulators ? { apiKey: 'demo-key', projectId: 'demo-medlink',
  authDomain: 'demo-medlink.firebaseapp.com', storageBucket: 'demo-medlink.appspot.com', appId: 'demo-app' } : { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || (env.VITE_FIREBASE_PROJECT_ID + '.firebasestorage.app') };
export const firebaseApp = Object.values(config).every(Boolean) ? initializeApp(config) : null;
const auth = firebaseApp ? getAuth(firebaseApp) : null;
if (useEmulators) connectAuthEmulator(auth, `${location.protocol === 'https:' && viaProxy ? 'https' : 'http'}://${emulatorHost}:${emulatorPort(9099)}`, { disableWarnings: true });
export const initialVerificationFailed = user => sessionStorage.getItem('medlink-verification-send-failed') === user.uid;

export async function authenticate(mode, fields) {
  if (!auth) return pagesPreview
    ? 'Sign-in is unavailable in this public preview.'
    : 'Connect the development Firebase project to enable authentication.';
  if (mode === 'reset') {
    await sendPasswordResetEmail(auth, fields.email);
    return 'If this address has an account, check your inbox for a reset link.';
  } else if (mode === 'register') {
    const { user } = await createUserWithEmailAndPassword(auth, fields.email, fields.password);
    await updateProfile(user, { displayName: fields.name.trim() }).catch(() => {});
    try {
      await sendEmailVerification(user);
    } catch {
      sessionStorage.setItem('medlink-verification-send-failed', user.uid);
    }
  } else {
    await signInWithEmailAndPassword(auth, fields.email, fields.password);
  }
  return null;
}

export function watchAccount(listener) {
  if (auth) return onAuthStateChanged(auth, listener);
  listener(null);
  return undefined;
}
export async function refreshAccount(user) {
  await reload(user);
  if (user.emailVerified) await user.getIdToken(true);
}
export async function resendVerification(user) {
  await sendEmailVerification(user);
  sessionStorage.removeItem('medlink-verification-send-failed');
}
export const leaveAccount = () => signOut(auth);
