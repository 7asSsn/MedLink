// LAN staging for testing on phones with synthetic emulator data only (see docs/08-NFC/STAGING-AND-CARD-GUIDE.md).
// Serves the dev app on the given LAN address and proxies Firebase emulator traffic same-origin.
// The emulators listen on 127.0.0.1, but through this proxy anyone on the same network can reach them
// (unsigned emulator tokens, the emulator rules bypass). Trusted networks and synthetic data only.
// The Auth emulator admin API (/emulator) is deliberately not proxied. Never point this at real Firebase.
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.js';

const host = process.env.MEDLINK_STAGING_HOST;
if (!host) throw new Error('Set MEDLINK_STAGING_HOST to this computer\'s LAN IP (scripts/staging-lan.sh does this).');
const auth = 'http://127.0.0.1:9099';
const proxy = {
  '/api/assessment': 'http://127.0.0.1:5187',
  '/identitytoolkit.googleapis.com': auth,
  '/securetoken.googleapis.com': auth,
  '/google.firestore.v1.Firestore': { target: 'http://127.0.0.1:8080', ws: true },
  '/v0': 'http://127.0.0.1:9199',
};
export default defineConfig(env => mergeConfig(base(env), {
  server: { host, port: 5199, strictPort: true, proxy, allowedHosts: [host] },
}, false));
