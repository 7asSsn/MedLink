// Concept A motion: the live emergency card on Manage Visibility. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const accounts = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts';
const documents = 'http://127.0.0.1:8080/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' };
const password = 'SyntheticVisibility8!';
const listenChannel = /127\.0\.0\.1:8080\/google\.firestore\.v1\.Firestore\/Listen\/channel/;
const writeChannel = /127\.0\.0\.1:8080\/google\.firestore\.v1\.Firestore\/Write\/channel/;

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

export async function account(request, values = profile) {
  const email = `motion-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId: uid } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } })).ok()).toBeTruthy();
  const signedIn = await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  const { idToken } = await signedIn.json();
  const owner = { email, uid, headers: { Authorization: `Bearer ${idToken}` } };
  expect((await request.patch(`${documents}/patients/${uid}`, {
    headers: owner.headers,
    data: { fields: fields({ position: 9, values, assessment: { disease_pattern: false } }) },
  })).ok()).toBeTruthy();
  return owner;
}
async function openVisibility(page, owner) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email', { exact: true }).fill(owner.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /NFC & Emergency/ }).click();
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  await expect(page.getByRole('switch', { name: 'Blood type', exact: true })).toBeVisible();
}
const sw = (page, name) => page.getByRole('switch', { name, exact: true });
const consentBox = page => page.getByRole('checkbox', { name: /I agree that anyone who opens my emergency link/ });
const saveButton = page => page.locator('.ev-save');
const card = page => page.locator('.ev-preview-card .ev-phone');
const rowNames = async page => (await card(page).locator('.ev-phone-rows li strong').allTextContents()).sort();
// Document-relative box: the viewport box also changes when the page scrolls after a click.
const pageBox = (page, locator) => locator.evaluate(el => {
  const r = el.getBoundingClientRect();
  return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
});
const token = async (request, uid) => (await (await request.get(`${documents}/patients/${uid}`, { headers: admin })).json())
  .fields.sharing?.mapValue.fields.token.stringValue;

test('the card shows exactly the enabled, available fields and the count follows each toggle', async ({ page, request }) => {
  const owner = await account(request, { ...profile, allergiesAnswer: 'No', allergies: [] });
  await openVisibility(page, owner);
  await expect(card(page)).toHaveAttribute('data-share-state', 'draft');
  expect(await rowNames(page)).toEqual([]);
  await expect(card(page).locator('.ev-count')).toHaveText('0 fields to share');
  await sw(page, 'Blood type').click();
  await sw(page, 'Chronic conditions').click();
  await expect.poll(() => rowNames(page)).toEqual(['Blood type', 'Chronic conditions']);
  await expect(card(page).locator('.ev-count')).toHaveText('2 fields to share');
  // The same text that describeField gives the existing preview.
  await expect(card(page)).toContainText('O+');
  await expect(card(page)).toContainText('Asthma');
  // A field with an explicit "No" answer cannot be switched on and never reaches the card.
  await sw(page, 'Allergies').click({ force: true });
  await expect(sw(page, 'Allergies')).toHaveAttribute('aria-checked', 'false');
  expect(await rowNames(page)).toEqual(['Blood type', 'Chronic conditions']);
  await sw(page, 'Blood type').click();
  await expect.poll(() => rowNames(page)).toEqual(['Chronic conditions']);
  await expect(card(page).locator('.ev-count')).toHaveText('1 field to share');
  // Polite, debounced announcement; nothing is announced for the initial load.
  await expect(page.locator('.ev-preview-card .ev-sr')).toHaveText('1 field will be shared once you save.');
  await expect(card(page)).toContainText('Private until you save');
});

test('Ready to share appears only after a confirmed save; the Save button never moves while pending', async ({ page, request }) => {
  test.setTimeout(120000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  const preview = page.getByRole('button', { name: 'Preview Emergency Profile' });
  const before = await pageBox(page, saveButton(page));
  const neighbour = await pageBox(page, preview);
  await page.route(writeChannel, route => route.abort());
  await saveButton(page).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'pending');
  await expect(page.getByRole('button', { name: 'Saving…', exact: true })).toBeDisabled();
  await page.waitForTimeout(1500);
  await expect(card(page)).not.toContainText('Ready to share');
  expect(await pageBox(page, saveButton(page))).toEqual(before);
  expect(await pageBox(page, preview)).toEqual(neighbour);
  await page.unroute(writeChannel);
  await expect(card(page)).toHaveAttribute('data-share-state', 'ready', { timeout: 100000 });
  await expect(card(page)).toContainText('Ready to share · Emergency link on');
  await expect(card(page).locator('.ev-count')).toHaveText('1 field shared');
  expect(await pageBox(page, saveButton(page))).toEqual(before);
  // Editing again returns to a draft: the card never claims the unsaved change is live.
  await sw(page, 'Allergies').click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'draft');
  await expect(card(page)).toContainText('Your link still shows the published version');
});

test('a failed save never shows the ready state', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await page.route(listenChannel, route => route.abort());
  await saveButton(page).click();
  await expect(page.locator('.ev-error [role=alert]')).toBeVisible({ timeout: 30000 });
  await expect(card(page)).not.toHaveAttribute('data-share-state', 'ready');
  await expect(card(page)).not.toHaveAttribute('data-share-state', 'pending');
  await expect(card(page)).not.toContainText('Ready to share');
  await page.unroute(listenChannel);
});

test('Stop sharing shows the switched-off card only after the stop is confirmed', async ({ page, request }) => {
  test.setTimeout(120000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'ready', { timeout: 30000 });
  await page.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Stop sharing?' });
  await expect(card(page)).toHaveAttribute('data-share-state', 'ready');
  await page.route(writeChannel, route => route.abort());
  await dialog.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'pending');
  await page.waitForTimeout(1200);
  await expect(card(page)).not.toContainText('Switched off');
  await page.unroute(writeChannel);
  await expect(card(page)).toHaveAttribute('data-share-state', 'off', { timeout: 100000 });
  await expect(card(page)).toContainText('Switched off — your link shows nothing');
  await expect.poll(() => rowNames(page)).toEqual([]);
});

test('reduced motion: no card animation runs after toggling, saving and stopping', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const owner = await account(request);
  await openVisibility(page, owner);
  const running = () => page.evaluate(() => document.querySelector('.ev-preview-card').getAnimations({ subtree: true })
    .filter(a => a.playState === 'running' && !(a.effect?.getTiming().duration === 0)).length);
  await sw(page, 'Blood type').click();
  await sw(page, 'Allergies').click();
  await page.waitForTimeout(80);
  expect(await running()).toBe(0);
  // Transforms are not applied either.
  expect(await page.evaluate(() => [...document.querySelectorAll('.ev-phone-rows li')].map(li => li.style.transform || 'none'))).toEqual(['none', 'none']);
  await sw(page, 'Allergies').click();
  await page.waitForTimeout(80);
  expect(await running()).toBe(0);
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'ready', { timeout: 30000 });
  await page.waitForTimeout(80);
  expect(await running()).toBe(0);
  await page.getByRole('button', { name: 'Stop sharing', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Stop sharing', exact: true }).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'off', { timeout: 30000 });
  await page.waitForTimeout(80);
  expect(await running()).toBe(0);
});

for (const direction of ['ltr', 'rtl']) {
  test(`the card fits 320, 402, 768 and 1440 px without overflow (${direction})`, async ({ page, request }) => {
    test.setTimeout(90000);
    const owner = await account(request);
    await openVisibility(page, owner);
    await page.evaluate(dir => { document.documentElement.dir = dir; }, direction);
    for (const name of ['Full name', 'Blood type', 'Allergies', 'Chronic conditions', 'Current medications', 'Emergency contacts', 'Note for responders']) {
      await sw(page, name).click();
    }
    await consentBox(page).check();
    await saveButton(page).click();
    await expect(card(page)).toHaveAttribute('data-share-state', 'ready', { timeout: 30000 });
    for (const width of [320, 402, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 874 : 900 });
      await page.waitForTimeout(150);
      const layout = await page.evaluate(() => {
        const viewport = document.documentElement.clientWidth;
        const cardBox = document.querySelector('.ev-preview-card').getBoundingClientRect();
        const clipped = [...document.querySelectorAll('.ev-preview-card *')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.left < -1 || r.right > viewport + 1);
        }).length;
        return { overflow: document.documentElement.scrollWidth - viewport, clipped, cardWidth: cardBox.width };
      });
      expect(layout, `${direction} at ${width}px`).toMatchObject({ overflow: 0, clipped: 0 });
      expect(layout.cardWidth).toBeGreaterThan(200);
      if (width < 721) { // one column: the card sits below the switch list, above the agreement
        const order = await page.evaluate(() => {
          const y = selector => document.querySelector(selector).getBoundingClientRect().top;
          return [y('.ev-fields'), y('.ev-preview-card'), y('.ev-consent')];
        });
        expect([...order].sort((a, b) => a - b)).toEqual(order);
      }
    }
  });
}

test('the responder page has no new motion', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'ready', { timeout: 30000 });
  const link = await token(request, owner.uid);
  const responder = await page.context().browser().newContext();
  const view = await responder.newPage();
  await view.goto(`/e/#${link}`);
  await expect(view.getByText('O+').first()).toBeVisible();
  await view.waitForTimeout(300);
  expect(await view.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
  await responder.close();
});

test('an unreadable published profile never claims the link still shows the published version', async ({ page, request }) => {
  test.setTimeout(90000);
  const owner = await account(request);
  await openVisibility(page, owner);
  await sw(page, 'Blood type').click();
  await consentBox(page).check();
  await saveButton(page).click();
  await expect(card(page)).toHaveAttribute('data-share-state', 'ready', { timeout: 30000 });
  const link = await token(request, owner.uid);
  expect((await request.delete(`${documents}/emergencyProfiles/${link}`, { headers: admin })).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'MedLink' }).first().getByRole('button', { name: /NFC & Emergency/ }).click();
  await page.getByRole('button', { name: /^(Open )?Manage visibility$/i }).click();
  await expect(card(page)).toContainText('Published version unavailable · Save to publish again');
  await expect(card(page)).not.toContainText('still shows the published version');
  await expect(card(page)).not.toContainText('Ready to share');
});
