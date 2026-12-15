// Seeds the local Firebase emulators with one synthetic demo patient for presentations.
// Emulators only (project demo-medlink). Refuses to run against anything else. No real data.
//   MEDLINK_DEMO_WIPE=1 node scripts/demo/seed.mjs   wipe the local emulators and seed (scripts/demo.sh does this)
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = 'demo-medlink';
// Same defaults as firebase.json; MEDLINK_*_PORT match scripts/test-stack.sh and the browser tests.
const port = (name, fallback) => Number(process.env[name] || fallback);
const AUTH = `http://127.0.0.1:${port('MEDLINK_AUTH_PORT', 9099)}`, FS = `http://127.0.0.1:${port('MEDLINK_FIRESTORE_PORT', 8080)}`,
  ST = `http://127.0.0.1:${port('MEDLINK_STORAGE_PORT', 9199)}`;
const accounts = `${AUTH}/identitytoolkit.googleapis.com/v1/accounts`;
const documents = `${FS}/v1/projects/${PROJECT}/databases/(default)/documents`;
const docName = p => `projects/${PROJECT}/databases/(default)/documents/${p}`;
const admin = { Authorization: 'Bearer owner' }; // emulator-only admin bypass
export const DEMO = {
  email: 'demo.patient@example.test', password: 'MedLinkDemo-2026!',
  other: { email: 'demo.other@example.test', password: 'MedLinkOther-2026!' },
};
const profile = {
  name: 'Layla Hassan', gender: 'Female', address: '12 Synthetic Street, Demo City', blood: 'A+',
  contact: 'Omar Hassan', phone: '+12025550142', phoneCountry: 'US', relationship: 'Sibling',
  allergiesAnswer: 'Yes', allergies: [{ type: 'Medication', name: 'Penicillin', severity: 'Severe' }],
  medicationsAnswer: 'Yes', medications: [{ name: 'Salbutamol inhaler', dose: '100 mcg', schedule: 'As needed' }],
  conditionsAnswer: 'Yes', conditions: ['Asthma'],
  note: 'Synthetic demo patient. Carries an inhaler in the left jacket pocket.',
};
// Exactly what emergency-mapping.js derives from `profile` for the fields shared below.
const emergency = {
  fullName: 'Layla Hassan', bloodType: 'A+',
  allergies: { a1: { type: 'Medication', name: 'Penicillin', severity: 'Severe' } },
  medications: { m1: { name: 'Salbutamol inhaler', dose: '100 mcg', schedule: 'As needed' } },
  conditions: { c1: { name: 'Asthma' } },
  contacts: { k1: { name: 'Omar Hassan', relationship: 'Sibling', phone: '+12025550142' } },
  responderNote: 'Synthetic demo patient. Carries an inhaler in the left jacket pocket.',
};
const shared = ['fullName', 'bloodType', 'allergies', 'medications', 'conditions', 'contacts', 'responderNote'];

function encode(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (Number.isInteger(v)) return { integerValue: String(v) };
  if (typeof v === 'number') return { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  return { mapValue: { fields: fields(v) } };
}
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]));
async function call(url, init = {}) {
  const r = await fetch(url, init);
  const text = await r.text();
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${url.replace(/\?.*/, '')} -> ${r.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}
const json = (method, body, headers = {}) => ({ method, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

export function samplePdf() {
  const lines = ['MedLink synthetic demo report - not a real patient', 'Patient: Layla Hassan (synthetic)', '',
    'Age: 54 years', 'Resting systolic blood pressure: 130 mmHg', 'Total cholesterol: 246 mg/dL', 'Maximum heart rate achieved: 150 bpm'];
  const stream = 'BT /F1 14 Tf 50 740 Td ' + lines.map(l => '(' + l + ') Tj').join(' 0 -22 Td ') + ' ET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [4 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

async function userFor({ email, password }) {
  // Remove a previous demo account of the same email so every run starts identical.
  const found = await call(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, json('POST', { expression: [{ email }] }, admin)).catch(() => ({}));
  for (const u of found.userInfo ?? []) await call(`${accounts}:delete?key=demo-key`, json('POST', { localId: u.localId }, admin));
  const { localId: uid } = await call(`${accounts}:signUp?key=demo-key`, json('POST', { email, password, returnSecureToken: true }));
  await call(`${accounts}:update?key=demo-key`, json('POST', { localId: uid, emailVerified: true }, admin));
  const { idToken } = await call(`${accounts}:signInWithPassword?key=demo-key`, json('POST', { email, password, returnSecureToken: true }));
  return { uid, idToken };
}

async function main() {
  // Wiping is destructive for anything else using these emulators (e.g. a Playwright run), so it needs an explicit opt-in.
  if (!['1', 'force'].includes(process.env.MEDLINK_DEMO_WIPE)) throw new Error('This resets the local demo-medlink emulators. Re-run with MEDLINK_DEMO_WIPE=1 (scripts/demo.sh does this).');
  const cfg = await call(`${AUTH}/emulator/v1/projects/${PROJECT}/config`).catch(() => null);
  if (!cfg) throw new Error(`Auth emulator not reachable on ${AUTH} (project demo-medlink). Start the emulators first.`);
  // Never wipe emulators someone else is using: anything other than the two demo accounts means the
  // state belongs to another run (a developer session, a test suite). MEDLINK_DEMO_WIPE=force overrides.
  // The check looks at Auth accounts only; Firestore or Storage data written without any account would
  // not be detected (the app always writes through a signed-in account). A failed query aborts the wipe.
  const existing = await call(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, json('POST', {}, admin));
  const demoEmails = new Set([DEMO.email, DEMO.other.email]);
  const foreign = (existing.userInfo ?? []).filter(u => !demoEmails.has((u.email ?? '').toLowerCase()));
  if (foreign.length && process.env.MEDLINK_DEMO_WIPE !== 'force') {
    throw new Error(`These emulators hold ${foreign.length} other account(s), so they are not the demo's. Nothing was wiped. ` +
      'Stop the other emulators and use scripts/demo.sh, or re-run with MEDLINK_DEMO_WIPE=force to erase them.');
  }
  // Fresh start: wipe Firestore and Auth emulator state for the demo project only.
  await call(`${FS}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await call(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });

  const me = await userFor(DEMO), other = await userFor(DEMO.other);
  const bearer = t => ({ Authorization: `Bearer ${t}` });
  await call(`${documents}/patients/${me.uid}`, json('PATCH', { fields: fields({ position: 9, values: profile }) }, bearer(me.idToken)));
  await call(`${documents}/patients/${other.uid}`, json('PATCH', { fields: fields({ position: 9, values: { name: 'Other Synthetic Patient', allergiesAnswer: 'No', medicationsAnswer: 'No' } }) }, bearer(other.idToken)));

  // Publish the emergency profile in one atomic commit, the same shape publishEmergencyProfile writes.
  const token = randomBytes(32).toString('base64url');
  const pub = Object.fromEntries(shared.map(f => [f, emergency[f]]));
  await call(`${documents}:commit`, json('POST', { writes: [
    { update: { name: docName(`emergencyOwners/${token}`), fields: fields({ uid: me.uid, revoked: false }) } },
    { update: { name: docName(`emergencyProfiles/${token}`), fields: fields({ ...pub, schemaVersion: 1 }) },
      updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }] },
    { update: { name: docName(`patients/${me.uid}`), fields: fields({ emergency, sharing: { consent: true, consentVersion: 1, enabledFields: shared, token } }) },
      updateMask: { fieldPaths: ['emergency', 'sharing'] },
      updateTransforms: [{ fieldPath: 'sharing.consentedAt', setToServerValue: 'REQUEST_TIME' }] },
  ] }, bearer(me.idToken)));

  // Private sample report in My Reports (owner-only Storage path).
  const pdf = samplePdf();
  await writeFile(path.join(here, 'sample-report.pdf'), pdf);
  const object = `patients/${me.uid}/reports/${randomUUID()}-MedLink-sample-report.pdf`;
  await call(`${ST}/v0/b/demo-medlink.appspot.com/o?uploadType=media&name=${encodeURIComponent(object)}`,
    { method: 'POST', headers: { 'content-type': 'application/pdf', ...bearer(me.idToken) }, body: pdf });

  const base = process.env.MEDLINK_DEMO_BASE ?? 'http://127.0.0.1:5186';
  console.log(JSON.stringify({ seeded: true, demoEmail: DEMO.email, otherEmail: DEMO.other.email, emergencyLink: `${base}/e/#${token}`, report: path.basename(object).slice(37) }));
  await writeFile(path.join(here, '.last-seed.json'), JSON.stringify({ token, uid: me.uid, otherUid: other.uid, object }, null, 2));
}
main().catch(e => { console.error('Seed failed:', e.message); process.exit(1); });
