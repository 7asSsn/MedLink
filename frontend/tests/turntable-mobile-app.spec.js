// Home 360 turntable and the real-mobile-web-app pass (no fake phone chrome, safe areas, installable manifest).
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
const turntable = page => page.locator('[data-turntable="frames"]');
const frameOf = async page => Number(await turntable(page).getAttribute('data-frame'));
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const spunHome = async (page, request) => {
  await home(page, request);
  await expect(turntable(page)).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(3000);
  await expect.poll(() => frameOf(page)).toBe(0);
};

test('turntable: 48 frames load, one 2.4s turn visits many frames and rests on frame 000', async ({ page, request }) => {
  const failed = [];
  page.on('response', r => { if (r.url().includes('anatomy-turntable') && !r.ok()) failed.push(r.url()); });
  await page.addInitScript(() => {
    window.__frames = [];
    new MutationObserver(() => {
      const el = document.querySelector('[data-turntable="frames"]');
      if (el) { const f = Number(el.dataset.frame); if (window.__frames.at(-1) !== f) window.__frames.push(f); }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-frame'], childList: true });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await home(page, request);
  await expect(turntable(page)).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(3200);
  const frames = await page.evaluate(() => window.__frames);
  expect(new Set(frames).size).toBeGreaterThan(30);
  expect(frames.at(-1)).toBe(0);
  expect(await frameOf(page)).toBe(0);
  expect(failed).toEqual([]);
  const loaded = await page.evaluate(async () => (await Promise.all(Array.from({ length: 48 }, (_, i) => fetch(`/design/anatomy-turntable/frame-${String(i).padStart(3, '0')}.webp`).then(r => r.ok && r.headers.get('content-type') === 'image/webp')))).every(Boolean));
  expect(loaded).toBe(true);
  expect(await turntable(page).locator('img').getAttribute('src')).toContain('frame-000.webp');
  await page.screenshot({ path: '/private/tmp/claude-501/s/089692390147/scratchpad/shots/final/turntable-rest-1440.png' });
});

test('turntable: mouse drag right and left rotate in opposite directions and wrap across 047/000', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await spunHome(page, request);
  const box = await turntable(page).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const drag = async dx => {
    const seen = [await frameOf(page)];
    await page.mouse.move(cx, cy); await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(cx + (dx * i) / 10, cy); seen.push(await frameOf(page)); }
    await page.mouse.up();
    return { seen, end: await frameOf(page) };
  };
  const right = await drag(60);
  const afterRight = right.end;
  await turntable(page).focus(); await page.keyboard.press('Home');
  expect(await frameOf(page)).toBe(0);
  const left = await drag(-60);
  const near0 = f => (f >= 1 && f <= 14) ? 'up' : (f >= 34 && f <= 47) ? 'down' : 'other';
  expect([near0(afterRight), near0(left.end)].sort()).toEqual(['down', 'up']);
  // Wrap: a long drag crosses 047 <-> 000 without a jump or a blank frame.
  const seamless = seq => {
    expect(seq.some(f => f >= 40) && seq.some(f => f <= 8)).toBe(true);
    for (let i = 1; i < seq.length; i++) expect(Math.min((seq[i] - seq[i - 1] + 48) % 48, (seq[i - 1] - seq[i] + 48) % 48), `step ${i}`).toBeLessThanOrEqual(8);
  };
  await page.keyboard.press('Home');
  seamless((await drag(250)).seen); // 000 -> 047 -> ... downwards
  seamless((await drag(-250)).seen); // back up across 047 -> 000
  await expect(turntable(page).locator('img')).toHaveAttribute('src', /frame-\d{3}\.webp$/);
  await page.screenshot({ path: '/private/tmp/claude-501/s/089692390147/scratchpad/shots/final/turntable-dragged-1440.png' });
});

test('turntable: arrow keys rotate with a visible focus ring and an accessible name', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await spunHome(page, request);
  const t = page.getByRole('slider', { name: '3D anatomy model. Drag or use the arrow keys to rotate' });
  await t.focus();
  expect(await t.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  await page.keyboard.press('ArrowLeft'); expect(await frameOf(page)).toBe(1);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); expect(await frameOf(page)).toBe(47);
  await page.keyboard.press('ArrowRight'); expect(await frameOf(page)).toBe(46);
  await page.keyboard.press('Home'); expect(await frameOf(page)).toBe(0);
});

test('turntable: reduced motion shows the front frame and never spins; drag stays user-initiated', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    window.__frames = [];
    new MutationObserver(() => { const el = document.querySelector('[data-turntable="frames"]'); if (el) window.__frames.push(el.dataset.frame); })
      .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-frame'], childList: true });
  });
  await home(page, request);
  await expect(turntable(page)).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(3000);
  expect(new Set(await page.evaluate(() => window.__frames.filter(f => f !== '0')))).toEqual(new Set());
  expect(await turntable(page).locator('img').getAttribute('src')).toContain('frame-000.webp');
});

test('Home at 1440 keeps heading, status text and button readable and uncovered by the figure', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await spunHome(page, request);
  const rect = async sel => page.locator(sel).first().boundingBox();
  const fig = await turntable(page).boundingBox();
  for (const sel of ['#home-assessment', '.assessment-badge', '.assessment-hero-copy p:not(.assessment-badge):not(.assessment-mobile-state)', '.dashboard-cta']) {
    const r = await rect(sel);
    expect(r.x + r.width, sel).toBeLessThanOrEqual(fig.x + 1);
  }
  expect((await page.evaluate(() => document.elementFromPoint(
    document.querySelector('.dashboard-cta').getBoundingClientRect().x + 20, document.querySelector('.dashboard-cta').getBoundingClientRect().y + 20).closest('.dashboard-cta') !== null))).toBe(true);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

for (const width of [320, 390]) {
  test(`Home at ${width}: compact figure never covers heading, text or button; no horizontal overflow`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 844 });
    await spunHome(page, request);
    const fig = await turntable(page).boundingBox();
    expect(fig.width).toBeGreaterThan(60);
    for (const sel of ['#home-assessment', '.assessment-mobile-state', '.assessment-hero-copy p:not(.assessment-badge):not(.assessment-mobile-state)']) {
      const r = await page.locator(sel).first().boundingBox();
      expect(r.x + r.width, sel).toBeLessThanOrEqual(fig.x + 1);
    }
    const cta = await page.locator('.dashboard-cta').first().boundingBox();
    expect(cta.y).toBeGreaterThanOrEqual(fig.y + fig.height - 1);
    const top = await page.evaluate(() => document.elementFromPoint(innerWidth / 2, document.querySelector('.dashboard-cta').getBoundingClientRect().y + 20).closest('.dashboard-cta') !== null);
    expect(top).toBe(true);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `/private/tmp/claude-501/s/089692390147/scratchpad/shots/final/home-${width}-final.png` });
  });
}

test('mobile touch: a horizontal drag rotates the figure, a vertical swipe on it still scrolls the page', async ({ browser, request }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await spunHome(page, request);
  const cdp = await context.newCDPSession(page);
  const touch = async (points) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] });
    for (const p of points.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const box = await turntable(page).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const line = (x0, y0, x1, y1) => Array.from({ length: 12 }, (_, i) => ({ x: x0 + ((x1 - x0) * (i + 1)) / 12, y: y0 + ((y1 - y0) * (i + 1)) / 12 }));
  await touch([{ x, y }, ...line(x, y, x - 80, y)]);
  const turned = await frameOf(page);
  expect(turned).not.toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await touch([{ x, y }, ...line(x, y, x, y - 220)]);
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 3000 }).toBeGreaterThan(40);
  expect(await frameOf(page)).toBe(turned);
  await context.close();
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
    await page.screenshot({ path: `/private/tmp/claude-501/s/089692390147/scratchpad/shots/final/setup-${width}-final.png` });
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
