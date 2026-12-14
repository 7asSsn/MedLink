// Home anatomical visual and mobile web app shell (safe areas and installable manifest).
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const accounts = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts';
const documents = 'http://127.0.0.1:8080/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticTurn88!';

async function makeAccount(request, position) {
  const email = `turn-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: { integerValue: String(position) }, values: { mapValue: { fields: { name: { stringValue: 'Synthetic Patient' } } } } } } });
  expect(seeded.ok()).toBeTruthy();
  return email;
}
async function signIn(page, email) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
}
const home = async (page, request) => { await signIn(page, await makeAccount(request, 9)); await expect(page.getByRole('heading', { name: /Good morning/i })).toBeVisible(); };
const anatomy = page => page.locator('.anatomy-ferro');
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('Home shows one assessment card and loads the anatomical WebGL turntable', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await home(page, request);
  await expect(page.locator('.dashboard-assessment')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Continue assessment' })).toHaveCount(1);
  await expect(anatomy(page)).toHaveAttribute('data-anatomy-render', 'webgl');
  const canvas = anatomy(page).locator('canvas');
  await expect(canvas).toHaveAttribute('data-view', '4', { timeout: 7000 }); // rear view
  await expect(canvas).toHaveAttribute('data-view', '0', { timeout: 9000 }); // wraps to front
  await page.getByRole('button', { name: 'Pause anatomy animation' }).click();
  await expect(page.getByRole('button', { name: 'Resume anatomy animation' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume anatomy animation' }).click();
  await expect(page.getByRole('button', { name: 'Pause anatomy animation' })).toBeVisible();
});

test('the anatomy remains visible with Reduced Motion or WebGL unavailable', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page, request);
  await expect(anatomy(page)).toHaveAttribute('data-anatomy-render', 'static');
  await expect(anatomy(page).locator('img')).toBeVisible();
  await expect(anatomy(page).locator('canvas')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args);
    };
  });
  await page.reload();
  await expect(anatomy(page).locator('img')).toBeVisible();
  await expect(anatomy(page)).toHaveAttribute('data-anatomy-render', 'static');
});

for (const width of [320, 390, 1440]) {
  test(`Home at ${width}: one assessment card keeps text readable and fits the viewport`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 844 });
    await home(page, request);
    await expect(page.getByRole('heading', { name: 'AI Assessment' })).toBeVisible();
    await expect(anatomy(page)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Continue assessment' })).toBeVisible();
    const fig = await anatomy(page).boundingBox();
    const heading = await page.locator('#home-assessment').boundingBox();
    // The model sits in its own centre column (desktop) or below the assessment card (phone): it never overlaps the heading.
    expect(heading.x + heading.width <= fig.x + 1 || fig.x + fig.width <= heading.x + 1 || fig.y >= heading.y + heading.height - 1).toBe(true);
    if (width >= 1181) {
      const content = await page.locator('.dashboard-home').boundingBox();
      expect(Math.abs((fig.x + fig.width / 2) - (content.x + content.width / 2))).toBeLessThanOrEqual(2); // centred
    }
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    // The figure never covers the heading, status, model text or the actions: each one is the element under its own centre.
    const covered = await page.evaluate(() => [
      '#home-assessment', '.assessment-badge', '.assessment-summary-copy p',
      '.dashboard-assessment .dashboard-cta',
    ].map(selector => {
      const el = document.querySelector(selector);
      if (!el || !el.getClientRects().length) return null;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return el === hit || el.contains(hit) ? null : `${selector} covered by ${hit?.className || hit?.tagName}`;
    }).filter(Boolean));
    expect(covered).toEqual([]);
    const cta = await page.locator('.dashboard-assessment .dashboard-cta').boundingBox();
    const overlaps = !(cta.x + cta.width <= fig.x || fig.x + fig.width <= cta.x || cta.y + cta.height <= fig.y || fig.y + fig.height <= cta.y);
    expect(overlaps).toBe(false);
  });
}

test('mobile: a vertical swipe over the anatomy still scrolls the page', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await home(page, request);
  await expect(anatomy(page)).toBeVisible();
  const blocking = await page.evaluate(() => {
    const figure = document.querySelector('.assessment-figure');
    return [figure, ...figure.querySelectorAll('*')].filter(el => el.tagName !== 'BUTTON' && el.tagName !== 'svg' && el.tagName !== 'path')
      .filter(el => ['none', 'pan-x'].includes(getComputedStyle(el).touchAction)).map(el => el.className || el.tagName);
  });
  expect(blocking).toEqual([]);
});

test('the anatomy pause control is reachable and operable from the keyboard', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await home(page, request);
  const pause = page.getByRole('button', { name: 'Pause anatomy animation' });
  await expect(pause).toBeVisible();
  await pause.focus();
  await expect(pause).toBeFocused();
  await page.keyboard.press('Enter');
  const resume = page.getByRole('button', { name: 'Resume anatomy animation' });
  await expect(resume).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause anatomy animation' })).toBeFocused();
});

test('no simulated phone chrome anywhere: sign-in, register, setup and Home', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const none = async label => expect(await page.locator('.system-bar, .setup-status').count(), label).toBe(0);
  await page.goto('/login'); await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible(); await none('sign-in');
  await page.goto('/register'); await expect(page.getByRole('heading', { name: 'Sign Up' })).toBeVisible(); await none('register');
  await page.goto('/forgot-password'); await none('reset');
  expect(await page.content()).not.toContain('9:41');
  await signIn(page, await makeAccount(request, 0));
  await expect(page.getByRole('heading', { name: 'Personal Information' })).toBeVisible(); await none('setup'); expect(await page.locator('body').innerText()).not.toContain('9:41');
  await page.context().clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); indexedDB.deleteDatabase('firebaseLocalStorageDb'); });
  await signIn(page, await makeAccount(request, 9));
  await expect(page.getByRole('heading', { name: /Good morning/i })).toBeVisible(); await none('home');
});

for (const width of [320, 390]) {
  test(`real mobile layout at ${width}: content starts at the top, no device frame, no horizontal overflow`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
    const login = await page.evaluate(() => { const s = document.querySelector('section'); const r = s.getBoundingClientRect(); return { top: r.top, left: r.left, width: r.width, radius: getComputedStyle(s).borderTopLeftRadius, h1: document.querySelector('h1').getBoundingClientRect().top }; });
    expect(login).toMatchObject({ top: 0, left: 0, width, radius: '0px' });
    expect(login.h1).toBeLessThan(140);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.goto('/register'); expect(await overflow(page)).toBeLessThanOrEqual(0);
    await signIn(page, await makeAccount(request, 0));
    await expect(page.getByRole('heading', { name: 'Personal Information' })).toBeVisible();
    const setup = await page.evaluate(() => ({ head: document.querySelector('.workflow-heading').getBoundingClientRect().top, back: document.querySelector('.setup-mobile-header button').getBoundingClientRect().top, radius: getComputedStyle(document.querySelector('.workflow-heading')).borderTopLeftRadius }));
    expect(setup.head).toBe(0); expect(setup.back).toBeLessThan(30); expect(setup.radius).toBe('0px');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.context().clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); indexedDB.deleteDatabase('firebaseLocalStorageDb'); });
    await signIn(page, await makeAccount(request, 9));
    await expect(page.getByRole('heading', { name: /Good morning/i })).toBeVisible();
    const homeTop = await page.evaluate(() => document.querySelector('.dashboard-mobile-header').getBoundingClientRect().top);
    expect(homeTop).toBe(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test('installable web app: viewport-fit=cover, manifest, icons, apple-touch-icon and favicon all load', async ({ page, request }) => {
  await page.goto('/login');
  const head = await page.evaluate(() => ({
    viewport: document.querySelector('meta[name=viewport]').content,
    manifest: document.querySelector('link[rel=manifest]').href,
    touch: document.querySelector('link[rel=apple-touch-icon]').href,
    icon: document.querySelector('link[rel=icon]').href,
    capable: document.querySelector('meta[name=apple-mobile-web-app-capable]').content,
    mobileCapable: document.querySelector('meta[name=mobile-web-app-capable]').content,
    title: document.querySelector('meta[name=apple-mobile-web-app-title]').content,
    status: document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content,
  }));
  expect(head.viewport).toContain('viewport-fit=cover');
  expect(head).toMatchObject({ capable: 'yes', mobileCapable: 'yes', title: 'MedLink', status: 'default' });
  const manifestRes = await request.get(head.manifest);
  expect(manifestRes.ok()).toBeTruthy();
  const manifest = JSON.parse(await manifestRes.text());
  expect(manifest).toMatchObject({ name: 'MedLink', short_name: 'MedLink', display: 'standalone' });
  const size = buf => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
  for (const icon of manifest.icons) {
    const res = await request.get(new URL(icon.src, head.manifest).href);
    expect(res.ok(), icon.src).toBeTruthy();
    expect(res.headers()['content-type']).toContain('image/png');
    expect(`${size(await res.body()).w}x${size(await res.body()).h}`).toBe(icon.sizes);
  }
  expect(manifest.icons.map(i => i.purpose)).toContain('maskable');
  expect(new Set(manifest.icons.map(i => i.sizes))).toEqual(new Set(['192x192', '512x512']));
  const start = new URL(manifest.start_url, head.manifest), scope = new URL(manifest.scope, head.manifest);
  expect(start.pathname.startsWith(scope.pathname)).toBe(true);
  expect(new URL(head.manifest).pathname.replace(/manifest\.webmanifest$/, '')).toBe(scope.pathname);
  const touch = await request.get(head.touch);
  expect(touch.ok()).toBeTruthy(); expect(size(await touch.body())).toEqual({ w: 180, h: 180 });
  expect((await request.get(head.icon)).ok()).toBeTruthy();
});

for (const width of [320, 390]) {
  test(`public responder view /e/ renders immediately at ${width}px with safe-area changes`, async ({ page }) => {
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/e/#${'x'.repeat(43)}`);
    await expect(page.locator('.mid-page')).toBeVisible();
    expect(await page.locator('.system-bar, .setup-status').count()).toBe(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const top = await page.evaluate(() => document.querySelector('.mid-page').getBoundingClientRect().top);
    expect(top).toBe(0);
    expect(errors).toEqual([]);
  });
}
