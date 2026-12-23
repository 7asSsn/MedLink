// Settings layout: aligned nav/content, compact Security rows, tap targets, no overflow.
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticSettings8!';
const str = stringValue => ({ stringValue });
const values = { name: str('Synthetic Patient'), gender: str('Female'), address: str('Synthetic address'), blood: str('O+'),
  contact: str('Synthetic Contact'), phone: str('+12025550100'), phoneCountry: str('US'), relationship: str('Friend'),
  allergiesAnswer: str('No'), medicationsAnswer: str('No') };

async function account(request) {
  const email = `settings-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, {
    headers: { Authorization: 'Bearer owner' }, data: { localId, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  expect((await request.patch(`${documents}/patients/${localId}`, { headers: { Authorization: `Bearer ${idToken}` },
    data: { fields: { position: { integerValue: '9' }, values: { mapValue: { fields: values } } } } })).ok()).toBeTruthy();
  return email;
}
async function login(page, email) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
}

const openSettings = async page => {
  await page.getByRole('button', { name: 'Settings', exact: true }).locator('visible=true').first().click();
  await expect(page.getByRole('navigation', { name: 'Settings' })).toBeVisible();
};
const tab = (page, name) => page.getByRole('navigation', { name: 'Settings' }).getByRole('button', { name, exact: true });
const box = locator => locator.evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, height: r.height, width: r.width }; });

test('desktop: nav and content share a top edge, card height follows content, Security rows ordered', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  await openSettings(page);
  for (const name of ['My Account', 'Security', 'Privacy & Access', 'Preferences']) {
    await tab(page, name).click();
    await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
    // Measured once the panel's entrance has settled; the 1px tolerance is unchanged.
    await expect.poll(async () => Math.abs((await box(page.locator('.settings-tabs'))).top - (await box(page.locator('.settings-content'))).top),
      { message: name }).toBeLessThanOrEqual(1);
    const content = await box(page.locator('.settings-content'));
    if (name !== 'My Account') expect(content.height, name).toBeLessThan(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
  await tab(page, 'Security').click();
  const content = page.locator('.settings-content');
  const rows = content.locator('.settings-row');
  // Emulator builds also show "Delete demo account" (canDeleteDemo in delete-demo.js) between the two actions.
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator('strong')).toHaveText('Reset password');
  await expect(rows.nth(1).locator('strong')).toHaveText('Delete demo account');
  await expect(rows.nth(2).locator('strong')).toHaveText('Log out');
  const first = await box(rows.nth(0)), second = await box(rows.nth(1)), third = await box(rows.nth(2));
  expect(second.top).toBeGreaterThan(first.top);
  expect(third.top).toBeGreaterThan(second.top);
  expect((await box(content)).height).toBeLessThan(900 - 100);
});

test('keyboard reaches both Security actions with visible focus; actions behave', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  await openSettings(page);
  await tab(page, 'Security').click();
  const reset = page.getByRole('link', { name: 'Reset password' });
  const logout = page.getByRole('button', { name: 'Log out' });
  await tab(page, 'Security').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(reset).toBeFocused();
  expect(await reset.evaluate(el => { const c = getComputedStyle(el); return [c.outlineWidth, c.outlineColor, c.outlineStyle]; })).toEqual(['3px', 'rgb(0, 102, 231)', 'solid']);
  // The emulator-only "Delete demo account" action sits between them and gets the same focus ring.
  const remove = page.getByRole('button', { name: 'Delete demo account' });
  await page.keyboard.press('Tab');
  await expect(remove).toBeFocused();
  expect(await remove.evaluate(el => { const c = getComputedStyle(el); return [c.outlineWidth, c.outlineColor, c.outlineStyle]; })).toEqual(['3px', 'rgb(0, 102, 231)', 'solid']);
  await page.keyboard.press('Tab');
  await expect(logout).toBeFocused();
  expect(await logout.evaluate(el => { const c = getComputedStyle(el); return [c.outlineWidth, c.outlineColor, c.outlineStyle]; })).toEqual(['3px', 'rgb(0, 102, 231)', 'solid']);
  await reset.click();
  await expect(page).toHaveURL(/\/forgot-password/);
  await page.goBack();
  await openSettings(page);
  await tab(page, 'Security').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('Privacy action opens emergency visibility; Preferences stays honest', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  await openSettings(page);
  await tab(page, 'Preferences').click();
  await expect(page.getByText('There are no preferences to set yet.')).toBeVisible();
  await tab(page, 'Privacy & Access').click();
  await page.getByRole('button', { name: 'Manage emergency visibility' }).click();
  await expect(page.getByRole('heading', { name: /Visibility/i }).first()).toBeVisible();
});

test('My Account validation, error and save still work', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  await openSettings(page);
  await page.getByLabel('Full name').fill('   ');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Enter your full name.')).toBeVisible();
  await page.getByLabel('Full name').fill('Layout Patient');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Layout' })).toBeVisible();
});

for (const width of [320, 402, 768, 1440]) {
  test(`no overflow, mobile nav above content, 44px targets at ${width}`, async ({ page, request }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, await account(request));
    await page.setViewportSize({ width, height: width < 500 ? 874 : 900 });
    await openSettings(page);
    for (const name of ['My Account', 'Security', 'Privacy & Access', 'Preferences']) {
      await tab(page, name).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBe(0);
      if (width <= 720) {
        const nav = await box(page.locator('.settings-tabs')), content = await box(page.locator('.settings-content'));
        expect(nav.top).toBeLessThan(content.top);
        for (const b of await page.locator('.settings-tabs button, .settings-action, .settings-controls button').all()) {
          if (await b.isVisible()) expect((await box(b)).height, name).toBeGreaterThanOrEqual(44);
        }
      }
    }
    if (width === 768) {
      await tab(page, 'Security').click();
      for (const row of await page.locator('.settings-row').all()) {
        const r = await row.evaluate(el => { const b = el.getBoundingClientRect(), p = el.closest('.settings-content').getBoundingClientRect(); return b.right <= p.right + 1 && b.left >= p.left - 1; });
        expect(r).toBe(true);
      }
    }
    if (width === 402) {
      await tab(page, 'Security').click();
      await tab(page, 'My Account').click();
    }
  });
}
