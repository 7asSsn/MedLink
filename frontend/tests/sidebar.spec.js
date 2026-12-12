// Desktop sidebar: stable height/base, animated waves behind the nav, gliding active indicator.
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const accounts = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts';
const documents = 'http://127.0.0.1:8080/v1/projects/demo-medlink/databases/(default)/documents';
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
  const waves = document.querySelector('.dashboard-sidebar-waves').getBoundingClientRect();
  return { asideTop: aside.top, asideHeight: aside.height, wavesBottom: waves.bottom, wavesTop: waves.top,
    viewport: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth };
});

for (const [width, height] of [[1440, 900], [1280, 680]]) {
  test(`sidebar stays viewport-tall and the waves stay put across pages at ${width}x${height}`, async ({ page, request }) => {
    await page.setViewportSize({ width, height });
    await login(page, await account(request));
    let reference;
    for (const name of ['Home', 'Medical Profile', 'Settings', 'NFC & Emergency']) {
      await go(page, name);
      await expect(desktopNav(page).getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
      for (const scroll of [0, 99999]) {
        await page.evaluate(y => scrollTo(0, y), scroll);
        const g = await geometry(page);
        expect(g.asideHeight).toBe(g.viewport);
        // A fractional page height can leave the sticky aside up to 1px short at the very end of the scroll.
        expect(Math.abs(g.asideTop)).toBeLessThanOrEqual(1);
        expect(Math.abs(g.wavesBottom - g.viewport)).toBeLessThanOrEqual(1);
        expect(g.overflow).toBeLessThanOrEqual(0);
        reference ??= g.wavesTop;
        expect(Math.abs(g.wavesTop - reference)).toBeLessThanOrEqual(1);
      }
    }
    // Waves never sit over the nav items: each item receives its own hit-test.
    await page.evaluate(() => scrollTo(0, 0));
    const hits = await page.evaluate(() => [...document.querySelectorAll('.dashboard-nav-desktop > :is(a, button)')].map(item => {
      const r = item.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('a, button') === item;
    }));
    expect(hits).toEqual([true, true, true, true, true]);
    const { items, waves } = await page.evaluate(() => ({
      items: Math.max(...[...document.querySelectorAll('.dashboard-nav-desktop > :is(a, button)')].map(i => i.getBoundingClientRect().bottom)),
      waves: document.querySelector('.dashboard-sidebar-waves').getBoundingClientRect().top }));
    expect(waves).toBeGreaterThanOrEqual(items);
  });
}

test('the waves animate, and stop under reduced motion', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  const running = () => page.evaluate(() => document.getAnimations()
    .filter(a => a.effect?.target?.closest?.('.dashboard-nav') && a.playState === 'running').length);
  expect(await running()).toBe(2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await running()).toBe(0);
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
