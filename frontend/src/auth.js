import { initializeApp } from 'firebase/app';
import { getAuth, applyActionCode, connectAuthEmulator, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, confirmPasswordReset, sendPasswordResetEmail, sendEmailVerification,
  onAuthStateChanged, reload, signOut } from 'firebase/auth';

const env = import.meta.env;
export const pagesPreview = env.MODE === 'pages';
export const useEmulators = env.DEV && env.VITE_FIREBASE_EMULATORS === 'true';
// LAN staging (scripts/staging-lan.sh): emulator traffic goes through the Vite dev server's
// same-origin proxy, so phones on the local network can use it while the emulators stay on 127.0.0.1.
export const viaProxy = useEmulators && env.VITE_EMULATOR_PROXY === 'true';
export const emulatorHost = viaProxy ? location.hostname : '127.0.0.1';
export const emulatorPort = port => viaProxy ? Number(location.port || (location.protocol === 'https:' ? 443 : 80)) : port;
// Emulator ports default to firebase.json; an isolated test stack can override them (dev builds only).
export const AUTH_EMULATOR_PORT = Number(env.VITE_AUTH_EMULATOR_PORT || 9099);
const config = useEmulators ? { apiKey: 'demo-key', projectId: 'demo-medlink',
  authDomain: 'demo-medlink.firebaseapp.com', storageBucket: 'demo-medlink.appspot.com', appId: 'demo-app' } : { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || (env.VITE_FIREBASE_PROJECT_ID + '.firebasestorage.app') };
export const firebaseApp = Object.values(config).every(Boolean) ? initializeApp(config) : null;
const auth = firebaseApp ? getAuth(firebaseApp) : null;
if (useEmulators) connectAuthEmulator(auth, `${location.protocol === 'https:' && viaProxy ? 'https' : 'http'}://${emulatorHost}:${emulatorPort(AUTH_EMULATOR_PORT)}`, { disableWarnings: true });
export const initialVerificationFailed = user => sessionStorage.getItem('medlink-verification-send-failed') === user.uid;

export async function authenticate(mode, fields) {
  if (!auth) return pagesPreview
    ? 'Sign-in is unavailable in this public preview.'
    : 'Connect the development Firebase project to enable authentication.';
  if (mode === 'reset') {
    if (import.meta.env.DEV && localVerification && fields.password) {
      if (auth.emulatorConfig?.host !== '127.0.0.1' || auth.emulatorConfig.port !== AUTH_EMULATOR_PORT) {
        throw new Error('Local authentication required');
      }
      const email = fields.email.trim().toLowerCase();
      await sendPasswordResetEmail(auth, email);
      const actions = await localActions();
      const reset = actions.findLast(item => item.requestType === 'PASSWORD_RESET' &&
        item.email.toLowerCase() === email);
      if (!reset) throw Object.assign(new Error(), { code: 'demo/reset-unavailable' });
      await confirmPasswordReset(auth, reset.oobCode, fields.password);
      await signInWithEmailAndPassword(auth, email, fields.password);
      return null;
    }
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

// Only the loopback demo can simulate opening the verification email.
export const localVerification = useEmulators && !viaProxy &&
  ['localhost', '127.0.0.1'].includes(location.hostname);

export async function verifyDemoEmail(user) {
  if (!import.meta.env.DEV) throw new Error("Demo only");
  if (!localVerification || auth.currentUser !== user || !user.email ||
      auth.emulatorConfig?.host !== '127.0.0.1' || auth.emulatorConfig.port !== AUTH_EMULATOR_PORT) {
    throw new Error('Local authentication required');
  }
  await resendVerification(user);
  const oobCodes = await localActions();
  const action = oobCodes.findLast(item => item.requestType === 'VERIFY_EMAIL' &&
    item.email.toLowerCase() === user.email.toLowerCase());
  if (!action || auth.currentUser !== user) throw new Error('Demo verification unavailable');
  await applyActionCode(auth, action.oobCode);
}

async function localActions() {
  const response = await fetch(`http://127.0.0.1:${AUTH_EMULATOR_PORT}/emulator/v1/projects/demo-medlink/oobCodes`,
    { cache: 'no-store', redirect: 'error' });
  if (!response.ok) throw new Error('Demo authentication unavailable');
  const { oobCodes } = await response.json();
  return oobCodes;
}
