// Regression tests for the three High findings of the 17 Dec 2026 audit:
// F-01 Surgical History and Note for Responders stay editable after setup,
// F-02 Medical Reports' Back returns to the screen that opened it,
// F-03 the assessment never stays busy when the model service fails or stalls.
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' }; // emulator-only rules bypass, used to inspect saved state
const password = 'SyntheticAudit8!';
const profile = {
  name: 'Synthetic Patient', gender: 'Female', address: 'Synthetic address', blood: 'O+',
  contact: 'Synthetic Contact', phone: '+12025550100', phoneCountry: 'US', relationship: 'Friend',
  conditionsAnswer: 'No', allergiesAnswer: 'No', medicationsAnswer: 'No', surgery: 'No',
};

const encode = v => typeof v === 'string' ? { stringValue: v } : Number.isInteger(v) ? { integerValue: String(v) }
  : Array.isArray(v) ? { arrayValue: { values: v.map(encode) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])) } };

async function account(request, position = 9, values = profile) {
  const email = `audit-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  expect((await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  expect((await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` },
    data: { fields: { position: encode(position), values: encode(values) } } })).ok()).toBeTruthy();
  return { email, uid };
}
async function savedValues(request, uid) {
  return (await (await request.get(`${documents}/patients/${uid}`, { headers: admin })).json()).fields.values.mapValue.fields;
}
async function signIn(page, { email }, landing = /Good morning/) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: landing }).first()).toBeVisible();
}
async function openProfile(page) {
  await page.getByRole('navigation', { name: 'MedLink' }).getByRole('button', { name: /^(Medical )?Profile$/ })
    .filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Medical Profile', exact: true })).toBeVisible();
  return page.locator('.profile-sections');
}

for (const width of [1440, 390]) {
  test(`F-01 Surgical History and Note for Responders are editable after setup (${width}px)`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 });
    const user = await account(request);
    await signIn(page, user);

    let cards = await openProfile(page);
    await expect(cards.getByRole('button', { name: /Surgical History/ })).toContainText('None known');
    await expect(cards.getByRole('button', { name: /Note for Responders/ })).toContainText('Not recorded');

    await cards.getByRole('button', { name: /Surgical History/ }).click();
    await page.getByRole('group', { name: 'Have you had surgery?' }).getByRole('button', { name: 'Yes', exact: true }).click();
    await page.getByLabel('Surgery Type').fill('Synthetic appendectomy');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();

    cards = await openProfile(page);
    await cards.getByRole('button', { name: /Note for Responders/ }).click();
    await page.getByLabel('Your note (optional)').fill('Synthetic note: inhaler in the left pocket.');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();

    const fields = await savedValues(request, user.uid);
    expect(fields.surgery.stringValue).toBe('Yes');
    expect(fields.procedure.stringValue).toBe('Synthetic appendectomy');
    expect(fields.note.stringValue).toBe('Synthetic note: inhaler in the left pocket.');

    await page.reload();
    cards = await openProfile(page);
    await expect(cards.getByRole('button', { name: /Surgical History/ })).toContainText('Surgery recorded');
    await expect(cards.getByRole('button', { name: /Note for Responders/ })).toContainText('Note added');
  });
}

test('F-02 Back from Medical Reports returns to Home after setup finishes in the same visit', async ({ page, request }) => {
  // Resume on the Surgical History step (position 6), finish setup, then open Reports from Home.
  const user = await account(request, 6);
  await signIn(page, user, 'Surgical History');
  await page.getByRole('button', { name: 'Save & Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Note for Responders' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Save & Continue' }).click();
  await page.getByRole('button', { name: 'Open Dashboard' }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();

  await page.locator('.dashboard-folder').filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Medical Reports' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();

  // Opened from the Medical Profile, Back returns there.
  const cards = await openProfile(page);
  await expect(cards).toBeVisible();
  await page.locator('.profile-action').filter({ hasText: 'Medical Reports' }).click();
  await expect(page.getByRole('heading', { name: 'Medical Reports' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Medical Profile', exact: true })).toBeVisible();
});

async function reviewSample(page) {
  await page.goto('/assessment');
  await page.getByRole('button', { name: /Load sample values/ }).first().click();
  await page.getByRole('button', { name: /^Review values/ }).first().click();
  const run = page.getByRole('button', { name: 'Run demo assessment' });
  await expect(run).toBeEnabled();
  return run;
}

test('F-03 a network failure shows a translated message and re-enables the form', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await account(request));
  const run = await reviewSample(page);
  await page.route('**/api/assessment', route => route.abort('failed'));
  await run.click();
  await expect(page.getByText('The assessment service is unavailable. Try again.')).toBeVisible();
  await expect(page.getByText('Failed to fetch')).toHaveCount(0);
  await expect(run).toBeEnabled();
});

test('F-03 a stalled service is abandoned after the timeout instead of staying busy', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install();
  await signIn(page, await account(request));
  const run = await reviewSample(page);
  await page.route('**/api/assessment', () => {}); // never answers
  await run.click();
  await expect(page.getByRole('button', { name: 'Working…' })).toBeVisible();
  await page.clock.runFor(21_000);
  await expect(page.getByText('The assessment service did not respond. Try again.')).toBeVisible();
  await expect(run).toBeEnabled();
});

test('auth pages link back to the landing page, first in keyboard order, in English and Arabic', async ({ page }) => {
  for (const path of ['/login', '/register', '/forgot-password']) {
    await page.goto(path + '?lang=en');
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
    // Desktop shows the brand link in the side panel first; the Back to home link must come before any form field.
    const order = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent.trim() || ''));
    }
    expect(order.findIndex(text => /Back to home/.test(text))).toBeGreaterThanOrEqual(0);
    expect(order.findIndex(text => /Back to home/.test(text))).toBeLessThanOrEqual(1);
    await page.goto(path + '?lang=ar');
    await expect(page.getByRole('link', { name: 'العودة إلى الرئيسية' })).toHaveAttribute('href', '/');
  }
  await page.goto('/register?lang=en');
  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(page).toHaveURL(/\/(\?lang=en)?$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('invalid assessment responses cannot create a disease label or a saved result', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await account(request));
  const run = await reviewSample(page);
  let body;
  await page.route('**/api/assessment', route => route.fulfill({ json: body }));
  const valid = { model: 'medlink-random-forest-6f-v2', model_score: 0.7, disease_pattern: false,
    holdout: { correct: 51, rows: 61, accuracy: 51/61 }, cross_validation: { mean: 0.756 } };
  for (body of [{}, {...valid, disease_pattern: 'false'}, {...valid, model_score: 1.5},
    {...valid, model: 'obsolete'}, {...valid, holdout: {...valid.holdout, accuracy: 1}},
    {...valid, cross_validation: null}]) {
    await run.click();
    await expect(run).toBeEnabled();
    await expect(page.getByText(/Model found a disease-/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Save assessment/ })).toHaveCount(0);
    await expect(page.getByText('The assessment service is unavailable. Try again.')).toBeVisible();
  }
});

test('assessment never renders unexpected server diagnostics', async ({ page, request }) => {
  await signIn(page, await account(request));
  const run = await reviewSample(page);
  for (const status of [400, 500]) {
    await page.route('**/api/assessment', route => route.fulfill({status, json:{error:'Synthetic service diagnostic'}}), {times:1});
    const answered = page.waitForResponse(r => r.url().endsWith('/api/assessment') && r.status() === status);
    await run.click();
    await answered;
    await expect(run).toBeEnabled();
    await expect(page.getByText('The assessment service is unavailable.', {exact:true})).toBeVisible();
    await expect(page.getByText('Synthetic service diagnostic')).toHaveCount(0);
  }
});
