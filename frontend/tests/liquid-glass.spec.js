// Liquid Glass shell and theme (owner brief 2026-12-14): organic sidebar + search, centred free-standing anatomy,
// saved measurements bound to real data, dark theme with WCAG AA text contrast. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { lowContrastText } from './helpers-contrast.js';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticGlass8!';
const str = stringValue => ({ stringValue });
const int = value => ({ integerValue: String(value) });

async function account(request, assessment) {
  const email = `glass-${randomUUID()}@example.test`;
  const { localId } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const fields = { position: int(9), values: { mapValue: { fields: { name: str('Synthetic Patient'), allergiesAnswer: str('No'), medicationsAnswer: str('No') } } } };
  if (assessment) fields.assessment = { mapValue: { fields: assessment } };
  expect((await request.patch(`${documents}/patients/${localId}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields } })).ok()).toBeTruthy();
  return email;
}
async function login(page, email) {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#password').press('Enter');
  await expect(page.locator('.dashboard-home')).toBeVisible();
}
const saved = { disease_pattern: { booleanValue: false }, model_score: { doubleValue: 0.678 }, model: str('medlink-random-forest-6f-v2'),
  inputs: { mapValue: { fields: { age: int(54), trestbps: int(132), chol: int(210), thalach: int(154) } } } };

for (const lang of ['en', 'ar']) {
  test(`Home at 1440 (${lang}): no top navigation, organic sidebar and search, anatomy centred between balanced columns`, async ({ page, request }) => {
    await page.addInitScript(l => localStorage.setItem('medlink-language', l), lang);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, await account(request, saved));
    await expect(page.locator('.dashboard-topbar')).toHaveCount(0);
    // Both silhouettes are drawn as one continuous clipped path, decorative and out of the pointer's way.
    for (const host of ['.dashboard-nav', '.dashboard-search']) {
      const shape = page.locator(`${host} .glass-shape`);
      await expect(shape).toHaveAttribute('aria-hidden', 'true');
      expect(await shape.evaluate(el => getComputedStyle(el).pointerEvents)).toBe('none');
      expect(await shape.locator('.glass-shape-fill').evaluate(el => el.style.clipPath)).toMatch(/^path\("M/);
    }
    const g = await page.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect();
      return { aside: r('.dashboard-nav'), content: r('.dashboard-home'), model: r('.anatomy-spin'), start: r('.home-side-start'), end: r('.home-side-end'),
        overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(g.overflow).toBeLessThanOrEqual(0);
    expect(Math.abs((g.model.x + g.model.width / 2) - (g.content.x + g.content.width / 2))).toBeLessThanOrEqual(2);
    expect(Math.abs(g.start.width - g.end.width)).toBeLessThanOrEqual(1); // balanced tracks
    const [left, right] = lang === 'ar' ? [g.end, g.start] : [g.start, g.end];
    expect(left.right).toBeLessThanOrEqual(g.model.left + 1); // the columns never cover the model
    expect(right.left).toBeGreaterThanOrEqual(g.model.right - 1);
    if (lang === 'ar') expect(g.aside.x).toBeGreaterThan(1440 / 2); else expect(g.aside.x).toBeLessThan(1440 / 2);
  });
}

test('saved measurements show the stored values only; without a saved assessment an empty state shows', async ({ page, browser, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request, saved));
  const card = page.locator('.home-measurements');
  await expect(card.getByRole('heading', { name: 'Clinical measurements' })).toBeVisible();
  await expect(card.locator('dd')).toHaveText(['54 years', '132 mmHg', '210 mg/dL', '154 bpm']);
  await expect(card).not.toContainText(/normal|optimal|high|low/i); // no invented ranges or status labels
  const other = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: test.info().project.use.baseURL });
  const fresh = await other.newPage();
  await login(fresh, await account(request));
  await expect(fresh.locator('.home-measurements dd')).toHaveCount(0);
  await expect(fresh.locator('.home-measurements')).toContainText('Saved after you run and save an assessment.');
  await other.close();
});

test('sidebar destinations are icon-only with one accessible name each and a translated tooltip', async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem('medlink-language', 'ar'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  const nav = page.locator('nav.dashboard-nav-desktop');
  await expect(nav.getByRole('button', { name: 'الملف الطبي', exact: true })).toHaveAttribute('data-tooltip', 'الملف الطبي');
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  const item = nav.getByRole('button', { name: 'الإعدادات', exact: true });
  await item.hover();
  await expect.poll(() => item.evaluate(el => getComputedStyle(el, '::before').opacity)).toBe('1');
});

for (const theme of ['dark', 'light']) {
  test(`${theme} theme: every patient screen keeps WCAG AA text contrast`, async ({ page, request }) => {
    test.setTimeout(60000);
    await page.addInitScript(t => localStorage.setItem('medlink-theme', t), theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    expect(await lowContrastText(page), 'login').toEqual([]);
    await login(page, await account(request, saved));
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    expect(await lowContrastText(page), 'home').toEqual([]);
    const nav = page.locator('nav.dashboard-nav-desktop');
    for (const name of ['Medical Profile', 'NFC & Emergency']) {
      await nav.getByRole('button', { name }).click();
      await page.waitForTimeout(600);
      expect(await lowContrastText(page), name).toEqual([]);
    }
    await page.getByRole('button', { name: /Manage visibility/i }).first().click();
    await page.waitForTimeout(600);
    expect(await lowContrastText(page), 'visibility').toEqual([]);
    await nav.getByRole('link', { name: 'AI Assessment' }).click();
    await expect(page.getByRole('heading', { name: 'Clinical Information' })).toBeVisible();
    expect(await lowContrastText(page), 'assessment').toEqual([]);
  });
}

test('the theme choice persists, and the landing page and public responder view always stay light', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request));
  const toggle = page.getByRole('button', { name: 'Dark mode', exact: true });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  for (const path of ['/', '/e/']) {
    await page.goto(path);
    await page.waitForTimeout(500);
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  }
});

for (const lang of ['en', 'ar']) {
  test(`phone (${lang}): the tab bar holds only the five tabs; Settings › Preferences switches and keeps the theme`, async ({ page, request }) => {
    await page.addInitScript(l => localStorage.setItem('medlink-language', l), lang);
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, await account(request));
    // Owner decision 2026-12-14: on phones, language and theme live in Settings only.
    for (const tool of ['.sidebar-language', '.theme-switch']) await expect(page.locator(tool)).toBeHidden();
    await expect(page.locator('nav.dashboard-nav-mobile > :is(a, button)')).toHaveCount(5);
    await page.locator('nav.dashboard-nav-mobile > :is(a, button)').nth(4).click();
    await page.locator('.settings-tabs').getByRole('button', { name: lang === 'ar' ? 'التفضيلات' : 'Preferences' }).click();
    const appearance = page.getByRole('group', { name: lang === 'ar' ? 'المظهر' : 'Appearance' });
    const [light, dark] = lang === 'ar' ? ['فاتح', 'داكن'] : ['Light', 'Dark'];
    await expect(appearance.getByRole('button', { name: light })).toHaveAttribute('aria-pressed', 'true');
    await appearance.getByRole('button', { name: dark }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(appearance.getByRole('button', { name: dark })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('keyboard: every Home card control shows a focus ring that the glass wrapper does not clip; reduced motion hides the light', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await account(request, saved));
  const inCards = await page.evaluate(() => [...document.querySelectorAll('.home-glass')].flatMap(card =>
    [...card.querySelectorAll('a[href], button:not(:disabled), summary')].map(el => el.textContent.trim().slice(0, 30))));
  expect(inCards.length).toBeGreaterThanOrEqual(8);
  const seen = [];
  for (let step = 0; step < 60 && seen.length < inCards.length; step++) {
    await page.keyboard.press('Tab');
    const state = await page.evaluate(() => {
      const el = document.activeElement; const card = el?.closest('.home-glass');
      if (!card) return null;
      const s = getComputedStyle(el), r = el.getBoundingClientRect(), c = card.getBoundingClientRect();
      const width = parseFloat(s.outlineWidth) || 0, offset = parseFloat(s.outlineOffset) || 0;
      const reach = offset + width; // how far the ring extends outside the element
      const inside = r.left - reach >= c.left - .5 && r.right + reach <= c.right + .5 && r.top - reach >= c.top - .5 && r.bottom + reach <= c.bottom + .5;
      return { name: el.textContent.trim().slice(0, 30), ring: s.outlineStyle !== 'none' && width >= 2, inside };
    });
    if (state) seen.push(state);
  }
  expect(seen.map(s => s.name)).toEqual(inCards); // keyboard order = reading order of the card controls
  expect(seen.filter(s => !s.ring || !s.inside)).toEqual([]);
  // Reduced motion: the Spotlight light layers are hidden.
  expect(await page.locator('.home-glass .spotlight-card__light').first().evaluate(el => getComputedStyle(el).display)).toBe('none');
});

for (const lang of ['en', 'ar']) {
  test('Home scroll reaches the last action across breakpoints: ' + lang, async ({ page, request }) => {
    await page.addInitScript(l => localStorage.setItem('medlink-language', l), lang);
    await login(page, await account(request, saved));
    const bottom = page.locator('.dashboard-home .emergency-actions button').last();
    const heights = {};
    for (const width of [1081, 1080, 961, 960, 768, 721, 720, 390, 320]) {
      await page.setViewportSize({ width, height: 600 });
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
      await page.mouse.move(width / 2, 300);
      await page.mouse.wheel(0, 4000);
      await expect.poll(() => page.evaluate(() => Math.abs(document.scrollingElement.scrollHeight - innerHeight - scrollY))).toBeLessThan(2);
      heights[width] = await page.evaluate(() => document.scrollingElement.scrollHeight);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(bottom).toBeInViewport({ratio: 0.99});
      await expect.poll(() => bottom.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      })).toBe(true);
    }
    expect(Math.abs(heights[1081] - heights[1080])).toBeLessThan(120);
    await bottom.click();
    await expect(page.locator('.dashboard-home')).toHaveCount(0);
  });
}

test('Home assessment disclosures toggle by pointer and keyboard', async ({ page, request }) => {
  await login(page, await account(request));
  const disclosures = page.locator('.dashboard-home .assessment-panel details');
  await expect(disclosures).toHaveCount(2);
  for (const disclosure of await disclosures.all()) {
    const summary = disclosure.locator('summary');
    await summary.click();
    await expect(disclosure).toHaveJSProperty('open', false);
    await summary.press('Enter');
    await expect(disclosure).toHaveJSProperty('open', true);
  }
});

test('Home Scroll Reveal clears blur at the bottom and respects reduced motion', async ({page, request}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await login(page, await account(request, saved));
  const word = page.locator('#home-emergency .home-scroll-reveal > span').first();
  await expect(word).toHaveCSS('filter', /blur/);
  await page.mouse.move(190, 400);
  await page.mouse.wheel(0, 4000);
  await expect(word).toHaveCSS('filter', 'none');
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  await expect(word).toHaveCSS('filter', /blur/);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await expect(word).toHaveCSS('filter', 'none');
  await expect(word).toHaveCSS('opacity', '1');
});
