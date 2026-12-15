// Security-rule negative controls (audit 2026-12-14): requests that must be denied are denied, next to a positive control
// that proves the same request succeeds for the rightful owner. Talks to the local emulators only (REST, no browser).
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE, STORAGE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const storage = STORAGE + '/v0/b/demo-medlink.appspot.com/o';
const password = 'SyntheticRules8!';
const str = stringValue => ({ stringValue });
const body = { fields: { position: { integerValue: '9' }, values: { mapValue: { fields: { name: str('Synthetic Rules Patient') } } } } };
const pdf = Buffer.from('%PDF-1.4\n% synthetic\n');

async function user(request, { verified = true } = {}) {
  const email = `rules-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId } = await created.json();
  if (verified) expect((await request.post(`${accounts}:update?key=demo-key`, {
    headers: { Authorization: 'Bearer owner' }, data: { localId, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  return { uid: localId, auth: { Authorization: `Bearer ${idToken}` } };
}
const reportPath = (uid, name = 'synthetic.pdf') => `${storage}?name=${encodeURIComponent(`patients/${uid}/reports/${name}`)}`;
const objectUrl = (uid, name = 'synthetic.pdf') => `${storage}/${encodeURIComponent(`patients/${uid}/reports/${name}`)}`;

test('patient records are owner-only and need a verified email', async ({ request }) => {
  const owner = await user(request);
  const other = await user(request);
  const unverified = await user(request, { verified: false });

  // Positive control: the owner can write and read their own record.
  expect((await request.patch(`${documents}/patients/${owner.uid}`, { headers: owner.auth, data: body })).status()).toBe(200);
  expect((await request.get(`${documents}/patients/${owner.uid}`, { headers: owner.auth })).status()).toBe(200);

  expect((await request.get(`${documents}/patients/${owner.uid}`)).status(), 'anonymous read').toBe(403);
  expect((await request.get(`${documents}/patients/${owner.uid}`, { headers: other.auth })).status(), 'cross-user read').toBe(403);
  expect((await request.patch(`${documents}/patients/${owner.uid}`, { headers: other.auth, data: body })).status(), 'cross-user write').toBe(403);
  expect((await request.delete(`${documents}/patients/${owner.uid}`, { headers: other.auth })).status(), 'cross-user delete').toBe(403);
  expect((await request.patch(`${documents}/patients/${unverified.uid}`, { headers: unverified.auth, data: body })).status(), 'unverified write').toBe(403);
  expect((await request.get(`${documents}/patients`, { headers: owner.auth })).status(), 'list all patients').toBe(403);
});

test('emergency collections cannot be listed or read without a published token', async ({ request }) => {
  const someone = await user(request);
  for (const collection of ['emergencyProfiles', 'emergencyOwners']) {
    expect((await request.get(`${documents}/${collection}`, { headers: someone.auth })).status(), `list ${collection}`).toBe(403);
    expect((await request.get(`${documents}/${collection}`)).status(), `anonymous list ${collection}`).toBe(403);
  }
  const unknownToken = 'A'.repeat(43);
  expect((await request.get(`${documents}/emergencyProfiles/${unknownToken}`)).status(), 'unpublished token').not.toBe(200);
  expect((await request.get(`${documents}/emergencyOwners/${unknownToken}`, { headers: someone.auth })).status(), 'owner record').toBe(403);
});

test('report files are owner-only, typed and size-limited', async ({ request }) => {
  const owner = await user(request);
  const other = await user(request);
  const upload = (who, url, data, contentType = 'application/pdf') =>
    request.post(url, { headers: { ...who.auth, 'Content-Type': contentType }, data });

  // Positive control: the owner can upload and read a small PDF.
  expect((await upload(owner, reportPath(owner.uid), pdf)).status()).toBe(200);
  expect((await request.get(objectUrl(owner.uid), { headers: owner.auth })).status()).toBe(200);

  expect((await request.get(objectUrl(owner.uid), { headers: other.auth })).status(), 'cross-user read').toBe(403);
  expect((await request.get(objectUrl(owner.uid))).status(), 'anonymous read').toBe(403);
  expect((await upload(other, reportPath(owner.uid, 'planted.pdf'), pdf)).status(), 'cross-user upload').toBe(403);
  expect((await upload(owner, reportPath(owner.uid, 'page.html'), Buffer.from('<p>x</p>'), 'text/html')).status(), 'HTML upload').toBe(403);
  expect((await upload(owner, reportPath(owner.uid, 'big.pdf'), Buffer.alloc(10 * 1024 * 1024 + 1, 1))).status(), 'over 10 MB').toBe(403);
  expect((await request.delete(objectUrl(owner.uid), { headers: other.auth })).status(), 'cross-user delete').toBe(403);
});
