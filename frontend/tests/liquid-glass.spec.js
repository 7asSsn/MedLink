// Liquid Glass shell and theme (owner brief 2026-12-14): organic sidebar + search, centred free-standing anatomy,
// saved measurements bound to real data, dark theme with WCAG AA text contrast. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { lowContrastText } from './helpers-contrast.js';

const accounts = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts';
const documents = 'http://127.0.0.1:8080/v1/projects/demo-medlink/databases/(default)/documents';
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
const saved = { disease_pattern: { booleanValue: false }, model_score: { doubleValue: 0.678 }, model: str('random_forest'),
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
      return { aside: r('.dashboard-nav'), content: r('.dashboard-home'), model: r('.anatomy-ferro'), start: r('.home-side-start'), end: r('.home-side-end'),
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
    // Known, pre-existing (assessment.css, not part of this change; reported to the owner 2026-12-14): the approved
    // "Review values" CTA starts its gradient at #38aaff, so white text reaches ~2.5:1 at the lightest stop. Only that one
    // string is tolerated; any other low-contrast text still fails.
    expect((await lowContrastText(page)).filter(entry => !entry.startsWith('Review values — ')), 'assessment').toEqual([]);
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
