import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE, firestoreChannel } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticProfile8!';

async function account(request, verified = true) {
  const email = `prof-01-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, {
    data: { email, password, returnSecureToken: true },
  });
  expect(created.ok()).toBeTruthy();
  const { localId: uid } = await created.json();
  if (verified) {
    const update = await request.post(`${accounts}:update?key=demo-key`, {
      headers: { Authorization: 'Bearer owner' },
      data: { localId: uid, emailVerified: true },
    });
    expect(update.ok()).toBeTruthy();
  }
  const signedIn = await request.post(`${accounts}:signInWithPassword?key=demo-key`, {
    data: { email, password, returnSecureToken: true },
  });
  expect(signedIn.ok()).toBeTruthy();
  const { idToken } = await signedIn.json();
  return { email, uid, headers: { Authorization: `Bearer ${idToken}` } };
}

async function login(page, owner) {
  await page.goto('/login');
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  // Do not let these fixtures run against a cloud project or the tab-only preview.
  expect(await page.evaluate(async () => {
    const { useEmulators, pagesPreview } = await import('/src/auth.js');
    return useEmulators && !pagesPreview;
  })).toBe(true);
  await page.getByLabel('Email', { exact: true }).fill(owner.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

test('PROF-01 verified new owner opens Personal Information, saves, resumes and reaches Dashboard', async ({ page, request }) => {
  const owner = await account(request);
  await login(page, owner);
  await expect(page.getByRole('heading', { name: 'Personal Information', exact: true })).toBeVisible();
  const save = page.getByRole('button', { name: 'Save & Continue', exact: true });
  await save.click();
  await expect(page.getByLabel('Full Name', { exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Personal Information', exact: true })).toBeVisible();
  await page.getByLabel('Full Name', { exact: true }).fill('Synthetic Patient');
  await page.getByLabel('Address').fill('Synthetic address');
  for (const [width, height] of [[1440, 900], [402, 874], [874, 402]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await save.click();
  // After the channel was aborted, the SDK reconnects with backoff; slow CI runners can need > 10 s.
  await expect(page.getByRole('heading', { name: 'Emergency Contacts', exact: true })).toBeVisible({ timeout: 30000 });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Emergency Contacts', exact: true })).toBeVisible();
  await page.locator('.workflow-controls').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByLabel('Full Name', { exact: true })).toHaveValue('Synthetic Patient');
  await expect(page.getByLabel('Address')).toHaveValue('Synthetic address');
  await save.click();
  await expect(page.getByRole('heading', { name: 'Emergency Contacts', exact: true })).toBeVisible();
  const contactName = page.getByRole('region', { name: 'Primary Contact Required' })
    .getByRole('textbox', { name: 'Full Name', exact: true });
  await contactName.fill('Synthetic Contact');
  await expect(contactName).toHaveValue('Synthetic Contact');
  await page.getByLabel('Country', { exact: true }).selectOption('US');
  await page.getByLabel('Phone number').fill('2025550100');
  await page.getByLabel('Relationship').selectOption('Friend');
  await save.click();
  await expect(page.getByRole('heading', { name: 'Blood Type & Conditions', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'No known conditions' }).check();
  await save.click();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await save.click();
  await expect(page.getByRole('heading', { name: 'Medications', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await save.click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await save.click();
  await save.click();
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Synthetic' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Good morning, Synthetic' })).toBeVisible();
});

test('PROF-01 failed read stays out of setup and retry restores the saved step', async ({ page, request }) => {
  const owner = await account(request);
  const seeded = await request.patch(`${documents}/patients/${owner.uid}`, {
    headers: owner.headers,
    data: { fields: { position: { integerValue: '1' }, values: { mapValue: { fields: { name: { stringValue: 'Synthetic Patient' } } } } } },
  });
  expect(seeded.ok()).toBeTruthy();
  const channel = firestoreChannel('Listen');
  await page.route(channel, route => route.abort());
  await login(page, owner);
  await expect(page.getByRole('heading', { name: 'We couldn’t load your profile' })).toBeVisible({ timeout: 12000 });
  await expect(page.getByRole('heading', { name: 'Personal Information', exact: true })).toHaveCount(0);
  await page.unroute(channel);
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Emergency Contacts', exact: true })).toBeVisible();
});

test('PROF-01 interrupted save offers retry, preserves inputs and resumes only after acknowledgment', async ({ page, request }) => {
  await login(page, await account(request));
  await page.getByLabel('Full Name', { exact: true }).fill('Synthetic Patient');
  await page.getByLabel('Address').fill('Synthetic address');
  const channel = firestoreChannel('Write');
  await page.route(channel, route => route.abort());
  const save = page.getByRole('button', { name: 'Save & Continue', exact: true });
  await save.click();
  await expect(page.getByText(/Could not (?:confirm|save)/)).toBeVisible({ timeout: 12000 });
  await expect(page.getByLabel('Full Name', { exact: true })).toHaveValue('Synthetic Patient');
  await expect(page.getByLabel('Address')).toHaveValue('Synthetic address');
  await expect(save).toBeEnabled();
  await page.unroute(channel);
  await save.click();
  // After the channel was aborted, the SDK reconnects with backoff; slow CI runners can need > 10 s.
  await expect(page.getByRole('heading', { name: 'Emergency Contacts', exact: true })).toBeVisible({ timeout: 30000 });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Emergency Contacts', exact: true })).toBeVisible();
});

test('PROF-01 anonymous, unverified and other owners cannot read or mutate a profile', async ({ page, request }) => {
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/);
  const owner = await account(request);
  const unverified = await account(request, false);
  const other = await account(request);
  const url = `${documents}/patients/${owner.uid}`;
  const data = { fields: { position: { integerValue: '0' } } };
  expect((await request.patch(url, { headers: owner.headers, data })).ok()).toBeTruthy();
  for (const headers of [{}, unverified.headers, other.headers]) {
    expect((await request.get(url, { headers })).status()).toBe(403);
    expect((await request.patch(url, { headers, data })).status()).toBe(403);
    expect((await request.delete(url, { headers })).status()).toBe(403);
  }
  const ownUnverified = `${documents}/patients/${unverified.uid}`;
  expect((await request.get(ownUnverified, { headers: unverified.headers })).status()).toBe(403);
  expect((await request.patch(ownUnverified, { headers: unverified.headers, data })).status()).toBe(403);
  expect((await request.get(`${documents}/patients`, { headers: owner.headers })).status()).toBe(403);
  await login(page, unverified);
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Personal Information', exact: true })).toHaveCount(0);
});

test('local verification is explicit and opens personal information for a new demo account', async ({page, request}) => {
  const owner = await account(request, false);
  await login(page, owner);
  await expect(page.getByText(/No email will be sent/)).toBeVisible();
  await page.getByRole('button', { name: 'Verify demo account' }).click();
  await expect(page.getByRole('heading', { name: 'Personal Information', exact: true })).toBeVisible();
});
