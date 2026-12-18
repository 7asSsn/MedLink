// Phase 2 Manage Visibility + Emergency Profile Preview, against the local emulators only, with
// synthetic identities and synthetic medical values.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE, firestoreChannel } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' }; // emulator-only rules bypass, used to inspect state
const password = 'SyntheticVisibility8!';

const profile = {
  name: 'Synthetic Patient', gender: 'Female', address: 'Synthetic address', blood: 'O+',
  contact: 'Synthetic Contact', phone: '+12025550100', phoneCountry: 'US', relationship: 'Friend',
  conditions: ['Asthma'],
  allergiesAnswer: 'Yes', allergies: [{ type: 'Food', name: 'Synthetic peanut', severity: 'Severe' }],
  medicationsAnswer: 'Yes', medications: [{ name: 'Synthetic medicine', dose: '5 mg', schedule: 'Daily' }],
  note: 'Synthetic note for responders.',
};

function encode(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === 'number') return { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: fields(value) } };
}
const fields = object => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

async function account(request, values = profile, position = 9) {
  const email = `visibility-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId: uid } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, {
    headers: admin, data: { localId: uid, emailVerified: true },
  })).ok()).toBeTruthy();
  const signedIn = await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  const { idToken } = await signedIn.json();
  const owner = { email, uid, headers: { Authorization: `Bearer ${idToken}` } };
  // A completed onboarding record with a private assessment that must never be published.
  expect((await request.patch(`${documents}/patients/${uid}`, {
    headers: owner.headers,
    data: { fields: fields({ position, values, assessment: { disease_pattern: false, syntheticAssessment: 'private-assessment' } }) },
  })).ok()).toBeTruthy();
  return owner;
}

async function signIn(page, owner) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  expect(await page.evaluate(async () => {
    const { useEmulators, pagesPreview } = await import('/src/auth.js');
    return useEmulators && !pagesPreview;
  })).toBe(true);
  await page.getByLabel('Email', { exact: true }).fill(owner.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

async function openVisibility(page, owner) {
  await signIn(page, owner);
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /NFC & Emergency/ }).click();
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  await expect(page.getByRole('heading', { name: 'Manage Visibility', exact: true })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Blood type', exact: true })).toBeVisible();
}

const adminGet = async (request, path) => {
  const response = await request.get(`${documents}/${path}`, { headers: admin });
  return response.ok() ? (await response.json()).fields : null;
};
const sharingToken = async (request, uid) => (await adminGet(request, `patients/${uid}`))?.sharing?.mapValue.fields.token.stringValue ?? null;
async function ownerTokens(request, uid) {
  const response = await request.post(`${documents}:runQuery`, { headers: admin, data: { structuredQuery: {
    from: [{ collectionId: 'emergencyOwners' }],
    where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: { stringValue: uid } } },
  } } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).filter(result => result.document).map(result => result.document);
}
const readPublic = (request, token) => request.get(`${documents}/emergencyProfiles/${token}`);
async function publicKeys(request, token) {
  const response = await readPublic(request, token);
  expect(response.status()).toBe(200);
  const body = await response.text();
  return { keys: Object.keys(JSON.parse(body).fields).sort(), body };
}

const sw = (page, name) => page.getByRole('switch', { name, exact: true });
const consentBox = page => page.getByRole('checkbox', { name: /I agree that anyone who opens my emergency link/ });
const saveButton = page => page.getByRole('button', { name: 'Save Changes', exact: true });
const status = page => page.locator('.ev-status');

test('new owner starts with every switch off, no consent and nothing published', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  const switches = page.getByRole('switch');
  await expect(switches).toHaveCount(7);
  for (const name of ['Full name', 'Blood type', 'Allergies', 'Chronic conditions', 'Current medications', 'Emergency contacts', 'Note for responders']) {
    await expect(sw(page, name)).toHaveAttribute('aria-checked', 'false');
  }
  await expect(page.getByRole('switch', { name: /AI|Heart Risk/i })).toHaveCount(0);
  await expect(consentBox(page)).not.toBeChecked();
  await expect(saveButton(page)).toBeDisabled();
  const preview = page.locator('.ev-preview-card');
  await expect(preview).toContainText('Not published yet · nothing selected');
  await expect(preview).not.toContainText('Unsaved changes');
  await expect(preview.getByRole('button', { name: 'Not published yet', exact: true })).toBeDisabled();
  await sw(page, 'Blood type').click();
  await expect(preview).toContainText('Unsaved changes · not published yet');
  await expect(saveButton(page)).toBeDisabled();
  expect(await adminGet(request, `patients/${owner.uid}`)).not.toHaveProperty('sharing');
  expect(await ownerTokens(request, owner.uid)).toHaveLength(0);
});

test('publish, draft vs live preview, field removal and stop sharing', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await openVisibility(page, owner);
  for (const name of ['Blood type', 'Allergies', 'Emergency contacts']) await sw(page, name).click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  const token = await sharingToken(request, owner.uid);
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  let published = await publicKeys(request, token);
  expect(published.keys).toEqual(['allergies', 'bloodType', 'contacts', 'schemaVersion', 'updatedAt']);
  for (const secret of [owner.uid, owner.email, 'Synthetic Patient', 'Synthetic note', 'Synthetic medicine', 'private-assessment', 'disease_pattern']) {
    expect(published.body).not.toContain(secret);
  }

  // Draft vs live: an unsaved change is labelled as a draft; the published view is unchanged.
  const preview = page.locator('.ev-preview-card');
  await expect(preview).toContainText('Ready to share');
  await expect(preview).not.toContainText('Draft matches the published version');
  await sw(page, 'Current medications').click();
  await sw(page, 'Blood type').click();
  await expect(preview).toContainText('Unsaved changes · draft, not published');
  await expect(preview).toContainText('Synthetic medicine');
  await expect(preview).toContainText('Name hidden');
  await preview.getByRole('button', { name: 'Published', exact: true }).click();
  await expect(preview).toContainText('Currently published');
  await expect(preview).toContainText('O+');
  await expect(preview).not.toContainText('Synthetic medicine');
  // The preview page keeps the unsaved draft and offers the published version.
  await page.getByRole('button', { name: 'Preview Emergency Profile', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Emergency Profile Preview', level: 1 })).toBeVisible();
  await expect(page.locator('.ev-preview-card')).toContainText('Currently published');
  await page.getByRole('button', { name: 'Your changes', exact: true }).click();
  await expect(page.locator('.ev-preview-card')).toContainText('Unsaved changes');
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  await expect(sw(page, 'Current medications')).toHaveAttribute('aria-checked', 'true');

  // Save the change: medications added, blood type removed from the public document.
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  expect(await sharingToken(request, owner.uid)).toBe(token);
  published = await publicKeys(request, token);
  expect(published.keys).toEqual(['allergies', 'contacts', 'medications', 'schemaVersion', 'updatedAt']);

  // Stop sharing: dialog takes focus, Escape cancels, confirm revokes immediately.
  const stop = page.getByRole('button', { name: 'Stop sharing', exact: true });
  await stop.click();
  const dialog = page.getByRole('dialog', { name: 'Stop sharing?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(stop).toBeFocused();
  expect((await readPublic(request, token)).status()).toBe(200);
  await stop.click();
  await dialog.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  await expect(status(page)).toContainText('Sharing stopped');
  // Focus lands on the status summary, not <body>, once the Stop button is gone.
  await expect(summary(page)).toBeFocused();
  await expect(summary(page)).toContainText('Sharing is off');
  expect((await readPublic(request, token)).status()).toBe(403);
  await expect(page.getByRole('button', { name: 'Stop sharing', exact: true })).toHaveCount(0);
  for (const name of ['Allergies', 'Emergency contacts', 'Current medications']) {
    await expect(sw(page, name)).toHaveAttribute('aria-checked', 'false');
  }
  await expect(consentBox(page)).not.toBeChecked();
  expect(await sharingToken(request, owner.uid)).toBeNull();
});

test('full name is shared only when its own switch is on; switches work from the keyboard', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  const name = sw(page, 'Full name');
  await name.focus();
  await page.keyboard.press('Space');
  await expect(name).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Enter');
  await expect(name).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Enter');
  await expect(name).toHaveAttribute('aria-checked', 'true');
  await sw(page, 'Note for responders').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  const { keys, body } = await publicKeys(request, await sharingToken(request, owner.uid));
  expect(keys).toEqual(['fullName', 'responderNote', 'schemaVersion', 'updatedAt']);
  expect(body).toContain('Synthetic Patient');
  expect(body).not.toContain('Synthetic peanut');
});

test('rapid repeated Save clicks publish exactly one token', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).dblclick();
  await expect(status(page)).toContainText('Saved.');
  const owners = await ownerTokens(request, owner.uid);
  expect(owners).toHaveLength(1);
  const token = await sharingToken(request, owner.uid);
  expect(owners[0].name.endsWith('/' + token)).toBe(true);
  expect((await publicKeys(request, token)).keys).toEqual(['bloodType', 'schemaVersion', 'updatedAt']);
});

test('a group over its slot limit cannot be shared and is never published', async ({ page, request }) => {
  const allergies = Array.from({ length: 6 }, (_, i) => ({ type: 'Food', name: `Synthetic allergen ${i + 1}`, severity: 'Mild' }));
  const owner = await account(request, { ...profile, allergies });
  await openVisibility(page, owner);
  const allergySwitch = sw(page, 'Allergies');
  await expect(allergySwitch).toHaveAttribute('aria-disabled', 'true');
  await expect(allergySwitch).toHaveAccessibleDescription(/up to 5/);
  await allergySwitch.click({ force: true });
  await expect(allergySwitch).toHaveAttribute('aria-checked', 'false');
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  const { keys, body } = await publicKeys(request, await sharingToken(request, owner.uid));
  expect(keys).toEqual(['bloodType', 'schemaVersion', 'updatedAt']);
  expect(body).not.toContain('Synthetic allergen');
  const emergency = (await adminGet(request, `patients/${owner.uid}`)).emergency?.mapValue.fields ?? {};
  expect(emergency).not.toHaveProperty('allergies');
});

const listenChannel = firestoreChannel('Listen');
const writeChannel = firestoreChannel('Write');

async function openFromNav(page) {
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /NFC & Emergency/ }).click();
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  await expect(page.getByRole('switch', { name: 'Blood type', exact: true })).toBeVisible();
}

test('a failed save writes nothing, shows an error with Retry, and a later save succeeds', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  // The fresh profile read at save time fails, so publishing never starts.
  await page.route(listenChannel, route => route.abort());
  await saveButton(page).click();
  const alert = page.locator('.ev-error [role=alert]');
  await expect(alert).toBeVisible({ timeout: 30000 });
  expect(await alert.textContent()).not.toMatch(/firestore|emergencyProfiles|projects\//i);
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
  expect(await sharingToken(request, owner.uid)).toBeNull();
  expect(await ownerTokens(request, owner.uid)).toHaveLength(0);
  expect(await adminGet(request, `patients/${owner.uid}`)).not.toHaveProperty('emergency');
  await page.unroute(listenChannel);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.locator('.ev-error')).toHaveCount(0, { timeout: 20000 });
  // The successful reload restores the stored (unshared) state before editing again.
  await expect(sw(page, 'Blood type')).toHaveAttribute('aria-checked', 'false', { timeout: 20000 });
  await expect(consentBox(page)).not.toBeChecked();
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await expect(saveButton(page)).toBeEnabled();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.', { timeout: 20000 });
  expect(await ownerTokens(request, owner.uid)).toHaveLength(1);
  expect((await publicKeys(request, await sharingToken(request, owner.uid))).keys).toEqual(['bloodType', 'schemaVersion', 'updatedAt']);
});

test('a slow save keeps every control locked until it settles, then confirms once', async ({ page, request }) => {
  test.setTimeout(150000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await page.route(writeChannel, route => route.abort());
  await saveButton(page).click();
  await expect(status(page)).toContainText('Still saving', { timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Saving…', exact: true })).toBeDisabled();
  await expect(sw(page, 'Allergies')).toHaveAttribute('aria-disabled', 'true');
  await expect(consentBox(page)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0);
  await page.unroute(writeChannel);
  await expect(status(page)).toContainText('Saved.', { timeout: 100000 });
  expect(await ownerTokens(request, owner.uid)).toHaveLength(1);
  await expect(saveButton(page)).toBeEnabled();
});

test('a changed Medical Profile marks the published profile out of date until saved', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  await expect(page.locator('.ev-stale')).toHaveCount(0);
  const changed = await request.patch(`${documents}/patients/${owner.uid}?updateMask.fieldPaths=values`, {
    headers: owner.headers, data: { fields: fields({ values: { ...profile, blood: 'A+' } }) },
  });
  expect(changed.ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await openFromNav(page);
  await expect(page.locator('.ev-stale')).toContainText('out of date');
  await expect(page.locator('.ev-preview-card')).toContainText('Medical Profile updated · save to publish');
  await expect(page.locator('.ev-preview-card')).not.toContainText('Unsaved changes');
  await expect(summary(page)).not.toContainText('Unsaved changes');
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  await expect(page.locator('.ev-stale')).toHaveCount(0);
  await expect(page.locator('.ev-preview-card')).toContainText('Ready to share');
  expect((await publicKeys(request, await sharingToken(request, owner.uid))).body).toContain('A+');
});

test('Stop sharing: Cancel keeps the link, and a rejected stop shows an error and keeps state', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  const token = await sharingToken(request, owner.uid);
  const stop = page.getByRole('button', { name: 'Stop sharing', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Stop sharing?' });
  await stop.click();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect((await readPublic(request, token)).status()).toBe(200);
  expect(await sharingToken(request, owner.uid)).toBe(token);

  // Force the rules to reject the withdrawal: the ownership record is already marked revoked.
  expect((await request.patch(`${documents}/emergencyOwners/${token}?updateMask.fieldPaths=revoked`, {
    headers: admin, data: { fields: fields({ revoked: true }) },
  })).ok()).toBeTruthy();
  await stop.click();
  await dialog.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  await expect(page.locator('.ev-error [role=alert]')).toContainText('The change was rejected');
  await expect(dialog).toBeHidden();
  await expect(status(page)).not.toContainText('Sharing stopped');
  await expect(summary(page)).toBeFocused();
  expect(await sharingToken(request, owner.uid)).toBe(token);
  await expect(page.getByRole('button', { name: 'Stop sharing', exact: true })).toBeVisible();
  await expect(sw(page, 'Blood type')).toHaveAttribute('aria-checked', 'true');
});

test('a published profile that cannot be read is never shown as published', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  const token = await sharingToken(request, owner.uid);
  expect((await request.delete(`${documents}/emergencyProfiles/${token}`, { headers: admin })).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await openFromNav(page);
  const preview = page.locator('.ev-preview-card');
  await preview.getByRole('button', { name: 'Published', exact: true }).click();
  await expect(preview).toContainText('The published profile is not available');
  await expect(preview).not.toContainText('Currently published');
  await preview.getByRole('button', { name: 'Your changes', exact: true }).click();
  await expect(preview).toContainText('Published profile unavailable · save to publish again');
  // Saving republishes under the same token.
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  expect((await readPublic(request, token)).status()).toBe(200);
});

test('manage and preview screens fit 320, 402, 768, 1024 and 1440 px without overflow or clipped controls', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await openVisibility(page, owner);
  async function checkLayout(screen) {
    for (const width of [320, 402, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 874 : 900 });
      const layout = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const clipped = [...document.querySelectorAll('main input, main button, main a')].filter(element => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && (rect.left < -1 || rect.right > width + 1);
        }).map(element => element.getAttribute('aria-label') || element.textContent.trim());
        const small = [...document.querySelectorAll('.ev-content button, .ev-content [role=switch]')].filter(element => {
          // Layout height, not the transformed box: the global button press/hover motion scales buttons briefly.
          return element.offsetWidth > 0 && element.offsetHeight > 0 && element.offsetHeight < 44;
        }).map(element => element.textContent.trim());
        return { overflow: document.documentElement.scrollWidth - width, clipped, small };
      });
      expect(layout, `${screen} at ${width}px`).toEqual({ overflow: 0, clipped: [], small: [] });
    }
  }
  await checkLayout('Manage Visibility');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Preview Emergency Profile', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Emergency Profile Preview', level: 1 })).toBeVisible();
  await checkLayout('Emergency Profile Preview');
});

const summary = page => page.locator('.ev-summary');
const beforeUnloadBlocked = page => page.evaluate(() => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
});

test('the status summary shows sharing off, unsaved changes and the live link at a glance', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  await expect(summary(page)).toContainText('Sharing is off');
  await expect(summary(page)).not.toContainText('Unsaved changes');
  await sw(page, 'Blood type').click();
  await expect(summary(page)).toContainText('Unsaved changes');
  await consentBox(page).check();
  await sw(page, 'Allergies').click();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  await expect(summary(page)).toContainText('Sharing on · link active');
  await expect(summary(page)).toContainText('2 fields shared: Blood type, allergies.');
  await expect(summary(page)).toContainText('Published');
  await expect(summary(page)).not.toContainText('Unsaved changes');
  // The success message sits next to the actions that produced it.
  const actions = await page.locator('.ev-main-actions').boundingBox();
  const message = await status(page).boundingBox();
  expect(message.y - (actions.y + actions.height)).toBeLessThan(80);
});

test('leaving with unsaved changes asks first; leaving without changes does not', async ({ page, request }) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  expect(await beforeUnloadBlocked(page)).toBe(false);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  // Back from Manage Visibility returns to the NFC & Emergency hub (Phase 4).
  await expect(page.getByRole('heading', { name: 'NFC & Emergency', level: 1 })).toBeVisible();
  await openFromNav(page);
  await sw(page, 'Blood type').click();
  expect(await beforeUnloadBlocked(page)).toBe(true);
  // Moving to the preview keeps the draft and is not a "leave".
  await page.getByRole('button', { name: 'Preview Emergency Profile', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Emergency Profile Preview', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  const back = page.getByRole('button', { name: 'Back', exact: true });
  await back.click();
  const dialog = page.getByRole('dialog', { name: 'Leave without saving?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Stay on this page' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Stay on this page' }).click();
  await expect(dialog).toBeHidden();
  await expect(back).toBeFocused();
  await expect(sw(page, 'Blood type')).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Medical Profile', level: 1 })).toBeVisible();
  expect(await beforeUnloadBlocked(page)).toBe(false);
});

test('a write pending for a long time offers safe recovery and keeps the page locked', async ({ page, request }) => {
  test.setTimeout(150000);
  await page.clock.install();
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await page.route(writeChannel, route => route.abort());
  await saveButton(page).click();
  await expect(summary(page)).toContainText('Saving your changes');
  // Let the fresh profile read finish before moving the clock.
  await page.waitForTimeout(2000);
  await page.clock.fastForward('00:50');
  const recovery = page.locator('.ev-recovery');
  await expect(recovery).toContainText('taking longer than expected');
  await expect(recovery).toContainText('Reloading is safe');
  await expect(recovery.getByRole('button', { name: 'Reload page' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saving…', exact: true })).toBeDisabled();
  expect(await beforeUnloadBlocked(page)).toBe(true);
  await recovery.getByRole('button', { name: 'Check status' }).click();
  await expect(recovery.getByRole('button', { name: 'Check status' })).toBeEnabled();
  await expect(recovery.getByRole('status')).toContainText('your change isn’t confirmed yet');
  await expect(recovery).not.toContainText('Your changes are saved');
  await expect(recovery).not.toContainText('Your link is off');
  await expect(summary(page)).toContainText('Saving your changes');
  await expect(sw(page, 'Allergies')).toHaveAttribute('aria-disabled', 'true');
  await page.unroute(writeChannel);
  await expect(status(page)).toContainText('Saved.', { timeout: 100000 });
  await expect(recovery).toHaveCount(0);
  await expect(summary(page)).toContainText('Sharing on · link active');
  expect(await ownerTokens(request, owner.uid)).toHaveLength(1);
});

test('a stalled Stop sharing keeps the lock but its recovery actions are reachable inside the dialog', async ({ page, request }) => {
  test.setTimeout(150000);
  await page.clock.install();
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  await page.route(writeChannel, route => route.abort());
  await page.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Stop sharing?' });
  await dialog.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Stopping…', exact: true })).toBeDisabled();
  await page.waitForTimeout(2000);
  await page.clock.fastForward('00:50');
  const check = dialog.getByRole('button', { name: 'Check status' });
  await expect(dialog.locator('.ev-recovery')).toContainText('either your link is already off or nothing changed');
  await expect(check).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(check).toBeEnabled();
  await expect(dialog.locator('.ev-recovery').getByRole('status')).toContainText('your change isn’t confirmed yet');
  await expect(dialog.locator('.ev-recovery')).toContainText('press Stop sharing again if it still shows sharing on');
  await expect(dialog).not.toContainText('Your link is off');
  await expect(dialog).not.toContainText('Your changes are saved');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Reload page' })).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  // Reloading is a deliberate, safe exit: no unload prompt, and the page re-reads the stored state.
  await page.unroute(writeChannel);
  await dialog.getByRole('button', { name: 'Reload page' }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
});

// ---- Blood type & conditions: complete answers, custom conditions, and what is shared ----

const conditionsProfile = { ...profile, conditions: ['Asthma', 'Other'], conditionsAnswer: 'Yes', conditionsOther: ['Synthetic hypothyroidism', 'Synthetic gout'] };

test('Blood Type & Conditions: all types visible, explicit answers, described Other, validation, restore after reload', async ({ page, request }) => {
  test.setTimeout(90000);
  const { blood, conditions, ...rest } = profile;
  const owner = await account(request, rest, 2);
  await signIn(page, owner);
  await expect(page.getByRole('heading', { name: 'Blood Type & Conditions', exact: true })).toBeVisible();

  // Blood type: all 8 types and an explicit "I don't know" are visible, nothing preselected, "Not recorded" shown.
  const bloodGroup = page.getByRole('group', { name: 'Blood type', exact: true });
  const types = ['A', 'B', 'AB', 'O', 'I don’t know'];
  for (const type of types) await expect(bloodGroup.getByRole('radio', { name: type, exact: true })).toBeVisible();
  await expect(bloodGroup.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear selection' })).toHaveCount(0);
  await bloodGroup.getByRole('radio', { name: 'I don’t know' }).check();
  await expect(page.locator('.blood-field .choice-state')).toContainText('different from not answering');
  await bloodGroup.getByRole('radio', { name: 'AB', exact: true }).check();
  // Rh factor is its own group, shown once a blood group is chosen.
  await page.getByRole('group', { name: 'Rh factor' }).locator('input[name=blood-rh][value="−"]').check();
  await expect(page.locator('.blood-field [role=status]')).toHaveCount(0);

  // Conditions need an explicit answer.
  await page.getByRole('button', { name: 'Choose an answer', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose an answer about medical conditions to continue.');
  // The error is tied to the answer group and focus moves there.
  await expect(page.getByRole('radio', { name: 'Yes', exact: true })).toBeFocused();
  await expect(page.getByRole('group', { name: 'Do you have any medical conditions?' })).toHaveAccessibleDescription(/Choose an answer/);
  const save = page.getByRole('button', { name: 'Save & Continue', exact: true });
  await page.getByRole('radio', { name: 'Yes', exact: true }).check();
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Select at least one condition');

  // Other reveals a text input; saving without a description is refused; each entry is its own item.
  const list = page.getByRole('group', { name: 'Select all that apply' });
  await list.getByRole('button', { name: 'Other' }).click();
  await expect(list.getByRole('button', { name: 'Other' })).toHaveAttribute('aria-pressed', 'true');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Describe your other condition');
  const other = page.getByRole('textbox', { name: 'Other condition' });
  const added = page.getByRole('list', { name: 'Added conditions' });
  await other.fill('  Synthetic   hypothyroidism ');
  await other.press('Enter');
  await expect(added.getByRole('listitem')).toHaveText(['Synthetic hypothyroidismRemove']);
  await other.fill('synthetic HYPOTHYROIDISM');
  await other.press('Enter');
  await expect(page.getByRole('alert')).toContainText('already added');
  await other.fill('asthma');
  await other.press('Enter');
  await expect(page.getByRole('alert')).toContainText('in the list above');
  await other.fill('x'.repeat(61));
  await expect(other).toHaveValue('x'.repeat(60)); // the field stops at the 60-character emergency limit
  await other.fill('   ');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Enter the condition');
  await other.fill('Synthetic gout');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(added.getByRole('listitem')).toHaveCount(2);
  await list.getByRole('button', { name: 'Asthma' }).click();

  // Text typed but not added is never silently lost or saved.
  await other.fill('Synthetic pending');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Press Add to include “Synthetic pending”');
  await other.fill('');

  // The 7-condition limit is enforced in the UI.
  for (const name of ['One', 'Two', 'Three', 'Four']) {
    await other.fill('Synthetic ' + name);
    await other.press('Enter');
  }
  await expect(page.getByText('7 of 7')).toBeVisible();
  await expect(other).toBeDisabled();
  await expect(list.getByRole('button', { name: 'Diabetes' })).toHaveAttribute('aria-disabled', 'true');
  await list.getByRole('button', { name: 'Diabetes' }).click({ force: true });
  await expect(page.getByText('You can list up to 7 conditions')).toBeVisible();
  await expect(list.getByRole('button', { name: 'Diabetes' })).toHaveAttribute('aria-pressed', 'false');
  for (const name of ['One', 'Two', 'Three', 'Four']) await added.getByRole('button', { name: 'Remove Synthetic ' + name }).click();
  await expect(page.locator('form').getByText('3 of 7')).toBeVisible(); // the setup sidebar shows the same counter

  // Contradictions are impossible: a "No known conditions" answer hides the list and is saved without it,
  // but the selections survive an accidental change of answer.
  await page.getByRole('radio', { name: 'No known conditions' }).check();
  await expect(list).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Other condition' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Not sure' }).check();
  await page.getByRole('radio', { name: 'Yes', exact: true }).check();
  await expect(page.locator('form').getByText('3 of 7')).toBeVisible(); // the setup sidebar shows the same counter
  await expect(list.getByRole('button', { name: 'Asthma' })).toHaveAttribute('aria-pressed', 'true');
  await expect(added.getByRole('listitem')).toHaveCount(2);
  // Deselecting Other keeps the typed entries; selecting it again restores them.
  await list.getByRole('button', { name: 'Other' }).click();
  await expect(page.getByText('1 of 7')).toBeVisible();
  await list.getByRole('button', { name: 'Other' }).click();
  await expect(added.getByRole('listitem')).toHaveCount(2);
  await expect(page.locator('form').getByText('3 of 7')).toBeVisible(); // the setup sidebar shows the same counter
  // Removing an entry moves focus to the next Remove button.
  await added.getByRole('button', { name: 'Remove Synthetic hypothyroidism' }).click();
  await expect(added.getByRole('button', { name: 'Remove Synthetic gout' })).toBeFocused();
  await other.fill('Synthetic hypothyroidism');
  await other.press('Enter');

  // Save, reload and come back: everything is restored.
  await save.click();
  await expect(page.getByRole('heading', { name: 'Allergies', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Allergies', exact: true })).toBeVisible();
  await page.locator('.workflow-controls').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'AB', exact: true })).toBeChecked();
  await expect(page.locator('input[name=blood-rh][value="−"]')).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Yes', exact: true })).toBeChecked();
  await expect(list.getByRole('button', { name: 'Asthma' })).toHaveAttribute('aria-pressed', 'true');
  await expect(added.getByRole('listitem')).toHaveCount(2);
  await expect(added).toContainText('Synthetic hypothyroidism');
  const saved = await adminGet(request, `patients/${owner.uid}`);
  expect(saved.values.mapValue.fields.blood.stringValue).toBe('AB−');
  expect(saved.values.mapValue.fields.conditionsAnswer.stringValue).toBe('Yes');
  // Nothing was published by answering these questions.
  expect(await sharingToken(request, owner.uid)).toBeNull();
});

test('the Medical Profile edit path shows and changes blood type and conditions; unanswered is not "Unknown"', async ({ page, request }) => {
  const { blood, ...rest } = conditionsProfile;
  const owner = await account(request, rest);
  await signIn(page, owner);
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.locator('.emergency-patient small')).toHaveText('Not recorded');
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  const cards = page.locator('.profile-sections');
  await expect(cards.getByRole('button', { name: /Blood Type/ })).toContainText('Not recorded');
  await expect(cards.getByRole('button', { name: /Chronic Conditions/ })).toContainText('Asthma, Synthetic hypothyroidism, Synthetic gout');
  // Profile edits Chronic Conditions and Blood Type in separate editors (onboarding still combines them).
  await cards.getByRole('button', { name: /Chronic Conditions/ }).click();
  await expect(page.getByRole('radio', { name: 'Yes', exact: true })).toBeChecked();
  await expect(page.getByRole('group', { name: 'Blood type', exact: true })).toHaveCount(0);
  await page.getByRole('group', { name: 'Select all that apply' }).getByRole('button', { name: 'Asthma' }).click();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.locator('.emergency-patient small')).toHaveText('Not recorded'); // unanswered blood type is not "Unknown"
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await page.locator('.profile-sections').getByRole('button', { name: /Blood Type/ }).click();
  await expect(page.getByRole('radio', { name: 'Yes', exact: true })).toHaveCount(0);
  await page.getByRole('radio', { name: 'I don’t know' }).check();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.locator('.emergency-patient small')).toHaveText('Unknown');
  await page.reload();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await expect(page.locator('.profile-sections').getByRole('button', { name: /Chronic Conditions/ })).toContainText('Synthetic hypothyroidism, Synthetic gout');
  await expect(page.locator('.profile-sections').getByRole('button', { name: /Chronic Conditions/ })).not.toContainText('Asthma');
  await expect(page.locator('.profile-sections').getByRole('button', { name: /Blood Type/ })).toContainText('Unknown');
});

test('custom conditions stay private until Conditions is switched on, then publish as individual Other entries', async ({ page, request }) => {
  const owner = await account(request, conditionsProfile);
  await openVisibility(page, owner);
  expect(await sharingToken(request, owner.uid)).toBeNull();
  const conditionsSwitch = sw(page, 'Chronic conditions');
  await expect(conditionsSwitch).toHaveAttribute('aria-checked', 'false');
  await conditionsSwitch.click();
  // The preview shows exactly the three entries that will be shared, custom text included.
  const preview = page.locator('.ev-preview-card');
  await expect(preview).toContainText('Asthma');
  await expect(preview).toContainText('Synthetic hypothyroidism');
  await expect(preview).toContainText('Synthetic gout');
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  const token = await sharingToken(request, owner.uid);
  const { keys, body } = await publicKeys(request, token);
  expect(keys).toEqual(['conditions', 'schemaVersion', 'updatedAt']);
  const published = JSON.parse(body).fields.conditions.mapValue.fields;
  expect(Object.keys(published).sort()).toEqual(['c1', 'c2', 'c3']);
  expect(published.c1.mapValue.fields).toEqual({ name: { stringValue: 'Asthma' } });
  expect(published.c2.mapValue.fields).toEqual({ name: { stringValue: 'Other' }, detail: { stringValue: 'Synthetic hypothyroidism' } });
  expect(published.c3.mapValue.fields).toEqual({ name: { stringValue: 'Other' }, detail: { stringValue: 'Synthetic gout' } });
  expect(body).not.toContain('Synthetic peanut');
  // The responder page shows the custom text, not the word "Other".
  await page.goto(`/e/#${token}`);
  const section = page.getByRole('region', { name: 'Conditions' });
  await expect(section.getByRole('listitem')).toHaveText(['Asthma', 'Synthetic hypothyroidism', 'Synthetic gout']);
  await expect(section).not.toContainText('Other');
});

for (const answer of ['No', 'Not sure']) {
  test(`conditions answered "${answer}" publish nothing and cannot be switched on`, async ({ page, request }) => {
    const owner = await account(request, { ...profile, conditions: [], conditionsAnswer: answer, conditionsOther: [] });
    await openVisibility(page, owner);
    await expect(sw(page, 'Chronic conditions')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText(/You answered “(No known conditions|Not sure)”, so there is nothing to share\./)).toBeVisible();
    await sw(page, 'Chronic conditions').click({ force: true });
    await expect(sw(page, 'Chronic conditions')).toHaveAttribute('aria-checked', 'false');
  });
}

test('an "Other" condition without a description is never published half-complete', async ({ page, request }) => {
  const owner = await account(request, { ...profile, conditions: ['Asthma', 'Other'], conditionsAnswer: 'Yes', conditionsOther: [] });
  await openVisibility(page, owner);
  await expect(sw(page, 'Chronic conditions')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText(/"Other" needs a description/)).toBeVisible();
});

test('"No known conditions" is saved without the hidden selections', async ({ page, request }) => {
  const { blood, conditions, ...rest } = profile;
  const owner = await account(request, rest, 2);
  await signIn(page, owner);
  await page.getByRole('radio', { name: 'Yes', exact: true }).check();
  await page.getByRole('group', { name: 'Select all that apply' }).getByRole('button', { name: 'Asthma' }).click();
  await page.getByRole('radio', { name: 'No known conditions' }).check();
  await page.getByRole('button', { name: 'Save & Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Allergies', exact: true })).toBeVisible();
  const values = (await adminGet(request, `patients/${owner.uid}`)).values.mapValue.fields;
  expect(values.conditionsAnswer.stringValue).toBe('No');
  expect(values.conditions.arrayValue.values ?? []).toEqual([]);
  expect((values.conditionsOther?.arrayValue.values ?? [])).toEqual([]);
});

test('blood type Clear saves back to "Not recorded"; the legacy profile restores as Yes', async ({ page, request }) => {
  const { conditionsAnswer, conditionsOther, ...legacy } = { ...conditionsProfile, conditions: ['Asthma', 'Diabetes'], blood: 'B+' };
  const owner = await account(request, legacy, 9);
  await signIn(page, owner);
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await page.locator('.profile-sections').getByRole('button', { name: /Chronic Conditions/ }).click();
  await expect(page.getByRole('radio', { name: 'Yes', exact: true })).toBeChecked();
  const list = page.getByRole('group', { name: 'Select all that apply' });
  await expect(list.getByRole('button', { name: 'Asthma' })).toHaveAttribute('aria-pressed', 'true');
  await expect(list.getByRole('button', { name: 'Diabetes' })).toHaveAttribute('aria-pressed', 'true');
  // Blood type is edited from its own card.
  await page.getByRole('button', { name: 'Back', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await page.locator('.profile-sections').getByRole('button', { name: /Blood Type/ }).click();
  await expect(page.getByRole('radio', { name: 'B', exact: true })).toBeChecked();
  await expect(page.locator('input[name=blood-rh][value="+"]')).toBeChecked();
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.getByRole('radio', { checked: true, name: /^(A|B|AB|O)$/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.locator('.emergency-patient small')).toHaveText('Not recorded');
  await page.reload();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await expect(page.locator('.profile-sections').getByRole('button', { name: /Chronic Conditions/ })).toContainText('Asthma, Diabetes');
});

test('Back is labelled "Log out" only on the first setup step, never when editing a saved profile', async ({ page, request }) => {
  const owner = await account(request, profile, 9);
  await signIn(page, owner);
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /Medical Profile/ }).click();
  await page.locator('.profile-sections').getByRole('button', { name: /Personal Information/ }).click();
  await expect(page.getByRole('heading', { name: 'Personal Information', exact: true })).toBeVisible();
  // Signed-in editing uses the plain "Back" label (the arrow is only shown during first-time setup).
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log out', exact: true })).toHaveCount(0);
  const fresh = await account(request, { name: 'Synthetic Patient' }, 0);
  await page.context().clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); indexedDB.databases?.().then(list => list.forEach(d => indexedDB.deleteDatabase(d.name))); });
  await signIn(page, fresh);
  await expect(page.getByRole('button', { name: 'Log out', exact: true })).toBeVisible();
});

test('Manage Visibility explains an explicit "No known conditions" answer instead of "nothing saved"', async ({ page, request }) => {
  const owner = await account(request, { ...profile, conditions: [], conditionsAnswer: 'No', conditionsOther: [] });
  await openVisibility(page, owner);
  await expect(page.getByText('You answered “No known conditions”, so there is nothing to share.')).toBeVisible();
});

test('published mobile preview keeps its inset and clears the bottom bar', async ({ page, request }, testInfo) => {
  const owner = await account(request);
  await openVisibility(page, owner);
  for (const name of ['Blood type', 'Allergies', 'Emergency contacts']) await sw(page, name).click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(status(page)).toContainText('Saved.');
  await page.setViewportSize({ width: 368, height: 740 });
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  const stop = page.locator('.ev-summary-action');
  await expect(stop).toHaveCSS('color', 'rgb(255, 183, 191)');
  await page.locator('.ev-summary').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await page.screenshot({ path: testInfo.outputPath('manage-mobile.png') });
  const tabs = page.locator('.ev-segment');
  await tabs.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  expect(await tabs.evaluate(el => el.getBoundingClientRect().bottom < document.querySelector('.dashboard-nav').getBoundingClientRect().top)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Preview Emergency Profile', exact: true }).click();
  await page.getByRole('button', { name: 'Published', exact: true }).click();
  const frame = page.locator('.ev-preview-layout .ev-phone--ready');
  await expect(frame).toBeVisible();
  for (const width of [320, 368, 402, 430]) {
    await page.setViewportSize({ width, height: 740 });
    await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await frame.evaluate(el => el.scrollIntoView({ block: 'start' }));
    await expect.poll(() => frame.evaluate(el => parseFloat(getComputedStyle(el).paddingLeft))).toBeGreaterThanOrEqual(12);
    await expect.poll(() => page.evaluate(() => document.querySelector('.ev-content').getBoundingClientRect().bottom <= document.querySelector('.dashboard-nav').getBoundingClientRect().top)).toBe(true);
    if (width === 368) {
      await expect(frame).toHaveCSS('background-color', 'rgb(18, 46, 41)');
      await page.screenshot({ path: testInfo.outputPath('published.png') });
    }
  }
});
