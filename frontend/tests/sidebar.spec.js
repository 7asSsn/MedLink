// Organic glass sidebar (Liquid Glass brief): logo, five destinations with a gliding tinted indicator, language and theme switch.
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticSidebar8!';
const str = stringValue => ({ stringValue });
const values = { name: str('Synthetic Patient'), gender: str('Female'), address: str('Synthetic address'), blood: str('O+'),
  contact: str('Synthetic Contact'), phone: str('+12025550100'), phoneCountry: str('US'), relationship: str('Friend'),
  allergiesAnswer: str('No'), medicationsAnswer: str('No') };

async function account(request) {
  const email = `sidebar-${randomUUID()}@example.test`;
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
const desktopNav = page => page.locator('nav.dashboard-nav-desktop');
const go = (page, name) => desktopNav(page).getByRole('button', { name }).click();
const geometry = page => page.evaluate(() => {
  const aside = document.querySelector('.dashboard-nav').getBoundingClientRect();
  return { asideTop: aside.top, asideHeight: aside.height, viewport: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth };
});

for (const [width, height] of [[1440, 900], [1280, 680]]) {
  test(`the sidebar floats at a fixed inset, viewport-tall, across pages at ${width}x${height}`, async ({ page, request }) => {
    await page.setViewportSize({ width, height });
    await login(page, await account(request));
    let reference;
    for (const name of ['Home', 'Medical Profile', 'Settings', 'NFC & Emergency']) {
      await go(page, name);
      await expect(desktopNav(page).getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
      for (const scroll of [0, 99999]) {
        await page.evaluate(y => scrollTo(0, y), scroll);
        const g = await geometry(page);
        // Fills the viewport minus the floating inset; never shorter than its 600px minimum (short screens scroll it).
        expect(Math.abs(g.asideHeight - Math.max(600, g.viewport - 2 * 20))).toBeLessThanOrEqual(1);
        if (g.viewport >= 640) expect(Math.abs(g.asideTop - 20)).toBeLessThanOrEqual(1);
        expect(g.overflow).toBeLessThanOrEqual(0);
        reference ??= g.asideHeight;
        expect(Math.abs(g.asideHeight - reference)).toBeLessThanOrEqual(1);
      }
    }
    // Every destination and both tools receive their own hit-test (the glass silhouette never takes the pointer).
    await page.evaluate(() => scrollTo(0, 0));
    const hits = await page.evaluate(() => [...document.querySelectorAll('.dashboard-nav-desktop > :is(a, button), .sidebar-language, .theme-switch')].map(item => {
      const r = item.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('a, button') === item;
    }));
    expect(hits).toEqual([true, true, true, true, true, true, true]);
  });
}

test('no navigation is duplicated: one sidebar nav, and the tools are language and theme only', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  await expect(page.locator('.dashboard-nav :is(.sidebar-middle, .sidebar-bottom) > button')).toHaveCount(2);
  await expect(page.locator('header nav, .dashboard-toolbar nav')).toHaveCount(0); // no horizontal top navigation
  await expect(page.getByRole('navigation', { name: 'MedLink' }).filter({ visible: true })).toHaveCount(1);
  // One static name ("Dark mode"); the pressed state alone says whether it is on.
  const theme = page.getByRole('button', { name: 'Dark mode', exact: true });
  await expect(theme).toHaveAttribute('aria-pressed', 'false');
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(theme).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); // the choice is remembered
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the active indicator glides to the new item and is decorative', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  const top = () => page.evaluate(() => document.querySelector('.dashboard-nav-indicator').getBoundingClientRect().top);
  const itemTop = name => desktopNav(page).getByRole('button', { name }).evaluate(el => el.getBoundingClientRect().top);
  await expect.poll(top).toBe(await itemTop('Home'));
  const home = await top();
  await page.evaluate(() => {
    window.__tops = [];
    const tick = () => { const el = document.querySelector('.dashboard-nav-indicator');
      if (el) window.__tops.push(el.getBoundingClientRect().top); window.__raf = requestAnimationFrame(tick); };
    tick();
  });
  await go(page, 'Settings');
  await expect(desktopNav(page).getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
  await expect.poll(top).toBe(await itemTop('Settings'));
  const tops = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__tops; });
  expect(tops.some(t => t > home + 4 && t < Math.max(...tops) - 4)).toBe(true);
  await expect(page.locator('.dashboard-nav-indicator')).toHaveAttribute('aria-hidden', 'true');
  // Reduced motion: the pill lands directly.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go(page, 'Medical Profile');
  await expect.poll(top).toBe(await itemTop('Medical Profile'));
});

test('mounted at phone width, the indicator is placed after resizing to desktop', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  await page.setViewportSize({ width: 402, height: 800 });
  await page.reload();
  await expect(page.locator('nav.dashboard-nav-mobile')).toBeVisible();
  expect((await page.locator('.dashboard-nav-indicator').evaluate(el => el.getBoundingClientRect().height))).toBe(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const pill = page.locator('.dashboard-nav-indicator');
  await expect.poll(async () => (await pill.boundingBox())?.height ?? 0).toBeGreaterThan(0);
  const item = await desktopNav(page).getByRole('button', { name: 'Home' }).boundingBox();
  const box = await pill.boundingBox();
  expect(Math.abs(box.y - item.y)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(box.height - item.height)).toBeLessThanOrEqual(0.5);
});

test('the sidebar language switch flips direction, persists, and Escape dismisses its tooltip', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  const toArabic = page.locator('.sidebar-language');
  await toArabic.focus();
  await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); // keyboard focus -> :focus-visible tooltip
  await expect.poll(() => toArabic.evaluate(el => getComputedStyle(el, '::before').opacity)).toBe('1');
  await page.keyboard.press('Escape');
  await expect.poll(() => toArabic.evaluate(el => getComputedStyle(el, '::before').opacity)).toBe('0');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: /صباح الخير/ })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await page.evaluate(() => localStorage.getItem('medlink-language'))).toBe('en');
});
