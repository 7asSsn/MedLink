// Content Security Policy as a <meta> tag (GitHub Pages cannot send headers). Audit 2026-12-14.
// - Scripts only from this origin; 'wasm-unsafe-eval' lets the self-hosted OCR engine compile WebAssembly.
// - Workers from this origin or blob: (pdf.js and tesseract.js workers).
// - Network: Firebase Auth/Firestore/Storage endpoints, and jsDelivr only for the OCR 'eng' language data.
// - frame-ancestors, report-uri and sandbox are ignored in <meta>; clickjacking protection needs a host that sets headers.
// Dev adds the Vite HMR socket and the local Firebase emulators.
const base = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'worker-src': ["'self'", 'blob:'],
  // Exact Firebase hosts only (Firestore incl. WebChannel, Auth, token refresh, Storage) - no wildcard that would also
  // admit storage.googleapis.com or other projects' *.firebaseapp.com as exfiltration targets.
  'connect-src': ["'self'", 'https://firestore.googleapis.com', 'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com', 'https://firebasestorage.googleapis.com', 'https://cdn.jsdelivr.net'],
  'img-src': ["'self'", 'data:', 'blob:', 'https://firebasestorage.googleapis.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'font-src': ["'self'", 'data:'],
  'frame-src': ["'none'"], // replaced by the project's own authDomain when one is configured (see below)
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
};
// Emulator endpoints follow the configured ports (firebase.json defaults; scripts/test-stack.sh can shift them).
const emulatorSources = (env = {}) => {
  const ports = [env.VITE_AUTH_EMULATOR_PORT || 9099, env.VITE_FIRESTORE_EMULATOR_PORT || 8080, env.VITE_STORAGE_EMULATOR_PORT || 9199];
  const storage = ports[2];
  return {
    'connect-src': ['ws://127.0.0.1:*', 'ws://localhost:*', 'ws://*.localhost:*',
      ...(env.MEDLINK_STAGING_HOST ? [`ws://${env.MEDLINK_STAGING_HOST}:*`] : []), ...ports.flatMap(p => [`http://127.0.0.1:${p}`, `http://localhost:${p}`])],
    'img-src': [`http://127.0.0.1:${storage}`, `http://localhost:${storage}`],
  };
};

// strict: production directives plus the emulator endpoints only (no HMR socket) - used to exercise the production
// policy against the local emulators (MEDLINK_CSP=strict, with HMR off).
export function contentSecurityPolicy({ dev: relaxed = false, strict = false, authDomain, env } = {}) {
  const dev = emulatorSources(env);
  const extra = relaxed ? dev : strict ? { 'connect-src': dev['connect-src'].filter(s => s.startsWith('http')), 'img-src': dev['img-src'] } : {};
  const sources = { ...base, ...(authDomain ? { 'frame-src': [`https://${authDomain}`] } : {}) };
  const project = env.VITE_SUPABASE_PROJECT_REF;
  if (project && !/^[a-z0-9]{20}$/.test(project)) throw new Error('Invalid Supabase project reference');
  if (project) sources['connect-src'] = [...sources['connect-src'], 'https://' + project + '.supabase.co'];
  const assessmentOrigin = env.VITE_ASSESSMENT_ORIGIN;
  if (assessmentOrigin && !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(assessmentOrigin))
    throw new Error('Invalid hosted assessment origin');
  if (assessmentOrigin) sources['connect-src'] = [...sources['connect-src'], assessmentOrigin];
  return Object.entries(sources).map(([name, list]) => `${name} ${[...list, ...(extra[name] ?? [])].join(' ')}`).join('; ');
}

// VITE_* values exported in the shell (scripts/test-stack.sh) are not always in config.env; read them directly too.
const pick = env => Object.fromEntries(Object.entries(env).filter(([k]) => /^(VITE_(AUTH|FIRESTORE|STORAGE)_EMULATOR_PORT|MEDLINK_STAGING_HOST)$/.test(k)));

export default function csp() {
  let options = {};
  let preview = false;
  return {
    name: 'medlink-csp',
    config(_, env) { preview = Boolean(env.isPreview); },
    configResolved(config) {
      // Dev relaxations (emulators, HMR socket) only for the dev server in any mode, including the Pages-mode
      // dev server; `vite preview` and builds get the production policy.
      // strict (emulator endpoints, no HMR) exists to test the production policy on the dev server; builds never get it.
      const strict = config.command === 'serve' && process.env.MEDLINK_CSP === 'strict';
      options = { dev: config.command === 'serve' && !preview && !strict, strict,
        authDomain: config.env.VITE_FIREBASE_AUTH_DOMAIN || undefined, env: { ...config.env, ...pick(process.env) } };
    },
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy(options) }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head' },
      ];
    },
  };
}
