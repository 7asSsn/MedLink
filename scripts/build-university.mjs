// Local build only. Never deploy or read patient data.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const project = 'medlink-staging-a90e4b';
const cwd = fileURLToPath(new URL('../frontend/', import.meta.url));
const output = resolve(process.argv[2] || 'frontend/dist');
if (existsSync(output)) throw Error('Choose a new output directory to preserve the existing build.');
function firebase(...args) {
  return JSON.parse(execFileSync('firebase', [...args, '--project', project, '--json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).result;
}
const apps = firebase('apps:list', 'WEB');
if (apps.length !== 1 || apps[0].projectId !== project) throw Error('Check the staging web app.');
const c = firebase('apps:sdkconfig', 'WEB', apps[0].appId).sdkConfig;
if (c.projectId !== project || c.appId !== apps[0].appId || !c.apiKey ||
    c.authDomain !== project + '.firebaseapp.com' || c.storageBucket !== project + '.firebasestorage.app')
  throw Error('Unexpected staging configuration.');
const env = { ...process.env, VITE_FIREBASE_PROJECT_ID: project, VITE_FIREBASE_APP_ID: c.appId,
  VITE_FIREBASE_AUTH_DOMAIN: c.authDomain, VITE_FIREBASE_STORAGE_BUCKET: c.storageBucket,
  VITE_FIREBASE_API_KEY: c.apiKey, VITE_FIREBASE_EMULATORS: 'false', VITE_SUPABASE_PROJECT_REF: '' };
execFileSync('npm', ['run', 'build', '--', '--outDir', output], { cwd, env, stdio: 'inherit' });
