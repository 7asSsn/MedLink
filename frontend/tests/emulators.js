// One place for the local emulator and server addresses used by the browser tests.
// Defaults match firebase.json and CI. Override to run an isolated stack next to another one:
//   MEDLINK_AUTH_PORT, MEDLINK_FIRESTORE_PORT, MEDLINK_STORAGE_PORT (start Vite with the matching
//   VITE_*_EMULATOR_PORT values; scripts/test-stack.sh does both).
const port = (name, fallback) => Number(process.env[name] || fallback);
export const AUTH_PORT = port('MEDLINK_AUTH_PORT', 9099);
export const FIRESTORE_PORT = port('MEDLINK_FIRESTORE_PORT', 8080);
export const STORAGE_PORT = port('MEDLINK_STORAGE_PORT', 9199);
export const AUTH = `http://127.0.0.1:${AUTH_PORT}`;
export const FIRESTORE = `http://127.0.0.1:${FIRESTORE_PORT}`;
export const STORAGE = `http://127.0.0.1:${STORAGE_PORT}`;
// Matches the Firestore WebChannel requests the SDK makes for reads (Listen) and writes (Write).
export const firestoreChannel = kind =>
  new RegExp(`127\\.0\\.0\\.1:${FIRESTORE_PORT}/google\\.firestore\\.v1\\.Firestore/${kind}/channel`);
// Every request to the Firestore emulator (REST and WebChannel).
export const firestoreAll = `**://127.0.0.1:${FIRESTORE_PORT}/**`;
export const storageObjects = new RegExp(`127\\.0\\.0\\.1:${STORAGE_PORT}/v0/b/`);
// The Pages preview URL without a trailing slash, so `${pagesUrl}/e/` never becomes `//e/`.
export const pagesUrl = (process.env.MEDLINK_PAGES_QA_URL || '').replace(/\/+$/, '');
