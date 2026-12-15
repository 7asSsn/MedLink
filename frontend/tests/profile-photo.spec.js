// Profile photo: owner-only Storage object + private pointer in patients/{uid}.values.photo.
// Emulators and synthetic accounts/images only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { AUTH, FIRESTORE, STORAGE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const bucket = STORAGE + '/v0/b/demo-medlink.appspot.com/o';
const admin = { Authorization: 'Bearer owner' };
const password = 'SyntheticPhoto8!';
const profile = { name: 'Synthetic Patient', gender: 'Female', blood: 'O+', allergiesAnswer: 'No', medicationsAnswer: 'No' };
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) { crc ^= byte; for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1; }
  return ~crc >>> 0;
}
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
/** Solid-colour RGB PNG of the given size, generated in the test. */
function png(size, [r, g, b]) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: size }, () => [r, g, b]).flat())]);
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: size }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}

function encode(value) {
  if (typeof value === 'string') return { stringValue: value };
  return { mapValue: { fields: fields(value) } };
}
const fields = object => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, typeof value === 'number' ? { integerValue: String(value) } : encode(value)]));

async function account(request, { verified = true, seed = true } = {}) {
  const email = `photo-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId: uid } = await created.json();
  if (verified) expect((await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const headers = { Authorization: `Bearer ${idToken}` };
  if (seed) expect((await request.patch(`${documents}/patients/${uid}`, { headers, data: { fields: fields({ position: 9, values: profile }) } })).ok()).toBeTruthy();
  return { email, uid, headers };
}

async function signIn(page, owner) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  expect(await page.evaluate(async () => {
    const { useEmulators, pagesPreview } = await import('/src/auth.js');
    return useEmulators && !pagesPreview;
  })).toBe(true);
  await page.getByLabel('Email', { exact: true }).fill(owner.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
}

const objects = async (request, uid) => {
  const listing = await request.get(`${bucket}?prefix=${encodeURIComponent(`patients/${uid}/profile/`)}&delimiter=%2F`, { headers: admin });
  expect(listing.ok()).toBeTruthy();
  return ((await listing.json()).items ?? []).map(item => item.name);
};
const pointer = async (request, uid) => {
  const doc = (await (await request.get(`${documents}/patients/${uid}`, { headers: admin })).json()).fields.values.mapValue.fields;
  return doc.photo?.mapValue.fields.path.stringValue ?? null;
};
const header = page => page.locator('.dashboard-account summary');
const photoImg = page => header(page).getByAltText('Your profile photo');
const editButton = page => page.getByRole('button', { name: 'Edit photo' });
const dialog = page => page.getByRole('dialog');

async function choose(page, buffer, name = 'me.png', mimeType = 'image/png') {
  await editButton(page).click();
  await page.getByTestId('photo-input').setInputFiles({ name, mimeType, buffer });
}
async function savePhoto(page, buffer, name, mimeType) {
  await choose(page, buffer, name, mimeType);
  await dialog(page).getByRole('button', { name: 'Save photo' }).click();
  await expect(dialog(page)).toBeHidden();
}
const width = img => img.evaluate(node => node.naturalWidth);

test('add: choose, preview, save shows the photo in the header; persists after reload and sign-out/sign-in', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await expect(header(page)).toContainText('SP');
  await expect(photoImg(page)).toHaveCount(0);
  await choose(page, png(40, [200, 30, 30]));
  await expect(dialog(page).getByAltText('Preview of your new profile photo')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Profile photo' })).toBeVisible();
  expect(await objects(request, owner.uid)).toHaveLength(0);
  await page.getByTestId('photo-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png(40, [200, 30, 30]) });
  await dialog(page).getByRole('button', { name: 'Save photo' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(photoImg(page)).toBeVisible();
  expect(await width(photoImg(page))).toBe(40);
  await expect(editButton(page)).toBeFocused();
  const [name] = await objects(request, owner.uid);
  expect(name).toMatch(new RegExp(`^patients/${owner.uid}/profile/photo-[A-Za-z0-9-]{36}$`));
  expect(await pointer(request, owner.uid)).toBe(name);
  // Other profile values survive the pointer write.
  expect((await (await request.get(`${documents}/patients/${owner.uid}`, { headers: admin })).text())).toContain('Synthetic Patient');
  // Never a public token URL in the page.
  expect(await photoImg(page).getAttribute('src')).toMatch(/^blob:/);

  await page.reload();
  await expect(photoImg(page)).toBeVisible();
  // Saving other profile fields keeps the pointer.
  await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
  await expect(page.locator('.settings-account').getByAltText('Your profile photo')).toBeVisible();
  await page.getByLabel('Full name').fill('Synthetic Patient Two');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  expect(await pointer(request, owner.uid)).toBe(name);
  await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
  await page.getByRole('button', { name: 'Security', exact: true }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, owner);
  await expect(photoImg(page)).toBeVisible();
  expect(await width(photoImg(page))).toBe(40);
});

test('replace: new photo shown, previous object deleted only after the pointer is saved; JPG accepted', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await savePhoto(page, png(40, [200, 30, 30]));
  const [first] = await objects(request, owner.uid);
  await savePhoto(page, png(80, [30, 30, 200]));
  await expect(photoImg(page)).toBeVisible();
  await expect.poll(() => width(photoImg(page))).toBe(80);
  await expect.poll(async () => (await objects(request, owner.uid)).length).toBe(1);
  const [second] = await objects(request, owner.uid);
  expect(second).not.toBe(first);
  expect(await pointer(request, owner.uid)).toBe(second);
  await savePhoto(page, JPEG, 'me.jpg', 'image/jpeg');
  await expect.poll(async () => (await objects(request, owner.uid)).length).toBe(1);
});

test('failed replace keeps the previous photo and shows a retry message; an unacknowledged save is reported, not claimed', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await savePhoto(page, png(40, [200, 30, 30]));
  const [first] = await objects(request, owner.uid);
  const route = '**/v0/b/demo-medlink.appspot.com/o?**';
  // A refused upload (an aborted request would be retried by the SDK for its whole retry window).
  await page.route(route, r => ['POST', 'PUT'].includes(r.request().method())
    ? r.fulfill({ status: 403, json: { error: { message: 'Synthetic upload failure' } } }) : r.continue());
  await choose(page, png(80, [30, 30, 200]));
  await dialog(page).getByRole('button', { name: 'Save photo' }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText('Couldn’t save your photo. Your previous photo is unchanged. Try again.');
  await expect(dialog(page).getByRole('button', { name: 'Save photo' })).toBeEnabled();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await dialog(page).getByRole('button', { name: 'Close' }).click();
  expect(await width(photoImg(page))).toBe(40);
  expect(await objects(request, owner.uid)).toEqual([first]);
  expect(await pointer(request, owner.uid)).toBe(first);

  // Upload succeeds but the profile write is never acknowledged: say so, keep the previous photo.
  await page.unroute(route);
  await page.route('**/google.firestore.v1.Firestore/Write/**', r => r.abort());
  await choose(page, png(80, [30, 30, 200]));
  await dialog(page).getByRole('button', { name: 'Save photo' }).click();
  await expect(dialog(page).getByRole('alert')).toContainText('couldn’t confirm your photo was saved', { timeout: 20000 });
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await dialog(page).getByRole('button', { name: 'Close' }).click();
  expect(await width(photoImg(page))).toBe(40);
  expect(await pointer(request, owner.uid)).toBe(first);
});

test('remove: confirm, initials return, object deleted, pointer cleared', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await savePhoto(page, png(40, [200, 30, 30]));
  await editButton(page).click();
  await dialog(page).getByRole('button', { name: 'Remove photo' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Remove your photo?' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(photoImg(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Remove photo' }).click();
  await dialog(page).getByRole('button', { name: 'Remove photo' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(photoImg(page)).toHaveCount(0);
  await expect(header(page)).toContainText('SP');
  await expect.poll(async () => (await objects(request, owner.uid)).length).toBe(0);
  expect(await pointer(request, owner.uid)).toBeNull();
  await page.reload();
  await expect(header(page)).toContainText('SP');
  await expect(photoImg(page)).toHaveCount(0);
});

test('client validation rejects non-image types, spoofed files and files over 5 MB', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await choose(page, Buffer.from('hello'), 'notes.txt', 'text/plain');
  await expect(dialog(page).getByRole('alert')).toHaveText('Choose a JPG or PNG photo.');
  await page.getByTestId('photo-input').setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not really a png') });
  await expect(dialog(page).getByRole('alert')).toHaveText('That file is not a valid JPG or PNG photo.');
  const big = Buffer.concat([png(8, [1, 2, 3]), Buffer.alloc(5 * 1024 * 1024)]);
  await page.getByTestId('photo-input').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: big });
  await expect(dialog(page).getByRole('alert')).toHaveText('That photo is larger than 5 MB. Choose a smaller one.');
  await expect(dialog(page).getByRole('button', { name: 'Save photo' })).toHaveCount(0);
  expect(await objects(request, owner.uid)).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(editButton(page)).toBeFocused();
});

test('Settings avatar shows the photo and offers Edit photo', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
  await expect(page.locator('.settings-initials')).toContainText('SP');
  await editButton(page).click();
  await page.getByTestId('photo-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png(40, [20, 140, 60]) });
  await dialog(page).getByRole('button', { name: 'Save photo' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('.settings-account').getByAltText('Your profile photo')).toBeVisible();
  await expect(editButton(page)).toBeFocused();
});

test('mobile: the header avatar opens the editor and the page does not overflow', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole('button', { name: 'Edit photo' }).click();
  await page.getByTestId('photo-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png(40, [200, 30, 30]) });
  await dialog(page).getByRole('button', { name: 'Save photo' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('.dashboard-mobile-header').getByRole('img', { name: 'Edit photo' })).toHaveCount(0);
  await expect.poll(() => page.locator('.dashboard-mobile-header .profile-photo-img').count()).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('storage rules: owner-only, verified, image-only, size-limited, no overwrite', async ({ request }) => {
  const owner = await account(request);
  const other = await account(request);
  const unverified = await account(request, { verified: false, seed: false });
  const object = id => `${bucket}/${encodeURIComponent(`patients/${owner.uid}/profile/${id}`)}`;
  const upload = (who, id, type, body = png(8, [9, 9, 9])) => request.post(`${bucket}?name=${encodeURIComponent(`patients/${owner.uid}/profile/${id}`)}&uploadType=media`,
    { headers: { ...who.headers, 'Content-Type': type }, data: body });
  const id = 'photo-' + randomUUID();

  expect((await upload(owner, id, 'image/png')).status()).toBe(200);
  expect((await request.get(`${object(id)}?alt=media`, { headers: owner.headers })).status()).toBe(200);
  // There is no update permission. (The Storage emulator accepts a second media upload to an existing name
  // as a create, so the no-overwrite rule is asserted through the update operation: a metadata patch.)
  const patch = who => request.patch(object(id), { headers: who.headers, data: { metadata: { note: 'x' } } });
  expect((await patch(owner)).status()).toBe(403);
  // Another verified account and anonymous callers can neither read, delete nor list.
  expect((await request.get(`${object(id)}?alt=media`, { headers: other.headers })).status()).toBe(403);
  expect((await request.get(`${object(id)}?alt=media`)).status()).toBe(403);
  expect((await request.delete(object(id), { headers: other.headers })).status()).toBe(403);
  const listing = `${bucket}?prefix=${encodeURIComponent(`patients/${owner.uid}/profile/`)}&delimiter=%2F`;
  expect((await request.get(listing, { headers: other.headers })).status()).toBe(403);
  expect((await request.get(listing)).status()).toBe(403);
  expect(await objects(request, owner.uid)).toHaveLength(1);
  // Other verified account cannot write into the owner's folder either.
  expect((await upload(other, 'photo-' + randomUUID(), 'image/png')).status()).toBe(403);
  // Non-image, wrong file name, oversize.
  expect((await upload(owner, 'photo-' + randomUUID(), 'text/plain', Buffer.from('x'))).status()).toBe(403);
  expect((await upload(owner, 'photo-' + randomUUID(), 'image/gif')).status()).toBe(403);
  expect((await upload(owner, 'avatar.png', 'image/png')).status()).toBe(403);
  expect((await upload(owner, 'photo-short', 'image/png')).status()).toBe(403);
  expect((await upload(owner, 'photo-' + randomUUID(), 'image/png', Buffer.alloc(5 * 1024 * 1024 + 1))).status()).toBe(403);
  // An unverified owner cannot upload.
  const own = `${bucket}?name=${encodeURIComponent(`patients/${unverified.uid}/profile/photo-${randomUUID()}`)}&uploadType=media`;
  expect((await request.post(own, { headers: { ...unverified.headers, 'Content-Type': 'image/png' }, data: png(8, [9, 9, 9]) })).status()).toBe(403);
  // The owner can delete.
  expect((await request.delete(object(id), { headers: owner.headers })).status()).toBe(204);
  expect(await objects(request, owner.uid)).toHaveLength(0);
});

test('the emergency profile never contains the photo or its path', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await signIn(page, owner);
  await savePhoto(page, png(40, [200, 30, 30]));
  const [path] = await objects(request, owner.uid);
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /NFC & Emergency/ }).click();
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  await page.getByRole('switch', { name: 'Blood type', exact: true }).click();
  await page.getByRole('checkbox', { name: /I agree that anyone who opens my emergency link/ }).check();
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.locator('.ev-status')).toContainText('Saved.');
  const doc = (await (await request.get(`${documents}/patients/${owner.uid}`, { headers: admin })).json()).fields;
  const token = doc.sharing.mapValue.fields.token.stringValue;
  const published = await request.get(`${documents}/emergencyProfiles/${token}`);
  expect(published.status()).toBe(200);
  const body = await published.text();
  expect(Object.keys(JSON.parse(body).fields).sort()).toEqual(['bloodType', 'schemaVersion', 'updatedAt']);
  for (const leak of ['photo', path, owner.uid, 'profile/']) expect(body).not.toContain(leak);
  expect(JSON.stringify(doc.emergency)).not.toContain('photo');
  const responder = await (await page.context().browser().newContext()).newPage();
  await responder.goto('/assessment');
  const read = await responder.evaluate(async t => (await import('/src/emergency-data.js')).readEmergencyProfile(t), token);
  expect(JSON.stringify(read)).not.toMatch(/photo|profile\//);
});
