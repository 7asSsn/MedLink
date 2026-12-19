// Medical Profile: Blood Type and Chronic Conditions are separate editors (each opened from its own card or the
// card's pencil), while first-time setup still asks both on one step. Saving one must never change the other, and
// both must survive a reload. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' }; // emulator-only rules bypass, used to inspect saved state
const password = 'SyntheticEditors8!';
const profile = {
  name: 'Synthetic Patient', gender: 'Female', address: 'Synthetic address', blood: 'O+',
  contact: 'Synthetic Contact', phone: '+12025550100', phoneCountry: 'US', relationship: 'Friend',
  conditionsAnswer: 'Yes', conditions: ['Asthma'],
  allergiesAnswer: 'No', medicationsAnswer: 'No',
};

const encode = v => typeof v === 'string' ? { stringValue: v } : Number.isInteger(v) ? { integerValue: String(v) }
  : Array.isArray(v) ? { arrayValue: { values: v.map(encode) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])) } };

async function account(request, position = 9) {
  const email = `editors-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  expect((await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  expect((await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` },
    data: { fields: { position: encode(position), values: encode(profile) } } })).ok()).toBeTruthy();
  return { email, uid };
}
async function saved(request, uid) {
  const fields = (await (await request.get(`${documents}/patients/${uid}`, { headers: admin })).json()).fields.values.mapValue.fields;
  return {
    blood: fields.blood?.stringValue ?? '',
    conditionsAnswer: fields.conditionsAnswer?.stringValue,
    conditions: (fields.conditions?.arrayValue.values ?? []).map(v => v.stringValue),
    name: fields.name?.stringValue, contact: fields.contact?.stringValue,
  };
}
async function signIn(page, { email }) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
}
async function openProfile(page) {
  // After a reload the app restores the last screen, which may already be the Medical Profile.
  const heading = page.getByRole('heading', { name: 'Medical Profile', exact: true });
  await expect(page.getByRole('heading', { name: /^(Good morning,.*|Medical Profile)$/ }).first()).toBeVisible();
  if (!(await heading.isVisible())) {
    await page.getByRole('navigation', { name: 'MedLink' }).getByRole('button', { name: /^(Medical )?Profile$/ })
      .filter({ visible: true }).first().click();
  }
  await expect(heading).toBeVisible();
  return page.locator('.profile-sections');
}
const card = (cards, name) => cards.getByRole('button', { name: new RegExp(name) });
const conditionsQuestion = page => page.getByRole('group', { name: 'Do you have any medical conditions?' });
const bloodGroup = page => page.getByRole('group', { name: 'Blood type', exact: true });

for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  test.describe(label, () => {
    test.use({ viewport });

    test('Blood Type opens on its own from the card; saving it keeps the conditions after reload', async ({ page, request }) => {
      const owner = await account(request);
      await signIn(page, owner);
      const cards = await openProfile(page);
      await expect(card(cards, 'Blood Type')).toContainText('O+');
      await card(cards, 'Blood Type').click();
      await expect(page.getByRole('heading', { name: 'Blood Type', exact: true, level: 1 })).toBeVisible();
      await expect(bloodGroup(page).getByRole('radio', { name: 'O', exact: true })).toBeChecked();
      await expect(conditionsQuestion(page)).toHaveCount(0);
      await bloodGroup(page).getByRole('radio', { name: 'AB', exact: true }).check();
      await page.locator('input[name=blood-rh][value="−"]').check();
      await page.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect.poll(() => saved(request, owner.uid)).toMatchObject({ blood: 'AB−', conditionsAnswer: 'Yes', conditions: ['Asthma'] });
      await page.reload();
      const after = await openProfile(page);
      await expect(card(after, 'Blood Type')).toContainText('AB−');
      await expect(card(after, 'Chronic Conditions')).toContainText('Asthma');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    });

    test('Chronic Conditions opens on its own from the pencil; saving it keeps the blood type after reload', async ({ page, request }) => {
      const owner = await account(request);
      await signIn(page, owner);
      const cards = await openProfile(page);
      await card(cards, 'Chronic Conditions').locator('.profile-edit-glyph').click();
      await expect(page.getByRole('heading', { name: 'Chronic Conditions', exact: true, level: 1 })).toBeVisible();
      await expect(bloodGroup(page)).toHaveCount(0);
      await expect(page.getByRole('radio', { name: 'Yes', exact: true })).toBeChecked();
      await page.getByRole('group', { name: 'Select all that apply' }).getByRole('button', { name: 'Diabetes' }).click();
      await page.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect.poll(() => saved(request, owner.uid)).toMatchObject({ blood: 'O+', conditions: ['Asthma', 'Diabetes'] });
      await page.reload();
      const after = await openProfile(page);
      await expect(card(after, 'Chronic Conditions')).toContainText('Asthma, Diabetes');
      await expect(card(after, 'Blood Type')).toContainText('O+');
    });

    test('the Blood Type pencil and the Conditions card open the same editors', async ({ page, request }) => {
      const owner = await account(request);
      await signIn(page, owner);
      let cards = await openProfile(page);
      await card(cards, 'Blood Type').locator('.profile-edit-glyph').click();
      await expect(page.getByRole('heading', { name: 'Blood Type', exact: true, level: 1 })).toBeVisible();
      await expect(conditionsQuestion(page)).toHaveCount(0);
      await page.getByRole('button', { name: 'Back', exact: true }).filter({ visible: true }).first().click();
      cards = await openProfile(page);
      await card(cards, 'Chronic Conditions').click();
      await expect(page.getByRole('heading', { name: 'Chronic Conditions', exact: true, level: 1 })).toBeVisible();
      await expect(bloodGroup(page)).toHaveCount(0);
      expect(await saved(request, owner.uid)).toMatchObject({ blood: 'O+', conditions: ['Asthma'], name: 'Synthetic Patient', contact: 'Synthetic Contact' });
    });
  });
}

test('first-time setup still asks blood type and conditions on one step', async ({ page, request }) => {
  const owner = await account(request, 2);
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(owner.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: 'Blood Type & Conditions', exact: true })).toBeVisible();
  await expect(bloodGroup(page)).toBeVisible();
  await expect(conditionsQuestion(page)).toBeVisible();
});

test('on a phone, Settings > Preferences saves theme and language across a reload', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const owner = await account(request);
  await signIn(page, owner);
  await page.getByRole('navigation', { name: 'MedLink' }).getByRole('button', { name: 'Settings', exact: true })
    .filter({ visible: true }).first().click();
  await page.locator('.settings-tabs').getByRole('button', { name: 'Preferences' }).click();
  await page.getByRole('group', { name: 'Appearance' }).getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('.settings-language').first().getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('mobile demo deletion requires password and explicit confirmation', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const owner = await account(request);
  await signIn(page, owner);
  await page.getByRole('navigation', { name: 'MedLink' }).getByRole('button', { name: 'Settings', exact: true })
    .filter({ visible: true }).first().click();
  await page.locator('.settings-tabs').getByRole('button', { name: 'Security' }).click();
  const open = page.getByRole('button', { name: 'Delete demo account' });
  await open.click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await open.click();
  const confirm = page.getByRole('button', { name: 'Permanently delete' });
  await page.getByLabel('Current password').fill('wrong');
  await confirm.click();
  await expect(page.getByText(/Deletion incomplete/)).toBeVisible();
  expect((await saved(request, owner.uid)).name).toBe(profile.name);
  await page.getByLabel('Current password').fill(password);
  await confirm.click();
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  expect((await request.get(documents + '/patients/' + owner.uid, { headers: admin })).status()).toBe(404);
});
