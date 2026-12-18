// Motion pass: reduced-motion fallbacks, real save states, instantly usable rows, gauge text, no motion on /e/.
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTH, FIRESTORE, storageObjects } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticMotion8!';
const str = stringValue => ({ stringValue });
const src = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

async function signIn(page, request) {
  const email = `motion-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: { integerValue: '9' }, values: { mapValue: { fields: { name: str('Synthetic Patient'), allergiesAnswer: str('No'), medicationsAnswer: str('No') } } } } } });
  expect(seeded.ok()).toBeTruthy();
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
}
const openReports = async page => {
  await page.getByRole('button', { name: 'Medical Reports', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Medical Reports', exact: true })).toBeVisible();
};
const pdf = { name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% synthetic\n') };
const png = { name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]) };
const chip = page => page.locator('[data-motion="call-chip"]');
const storage = storageObjects;

test('reduced motion: landing and Home effects fall back to static, nothing animates', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#features-title').scrollIntoViewIfNeeded();
  await page.locator('#how-title').scrollIntoViewIfNeeded();
  await page.locator('#responders-title').scrollIntoViewIfNeeded();
  // Approved landing (2026-12-17): no Swarm or Ferrofluid; the NFC card orbit and the heading reveal stop under reduced motion.
  await expect(page.locator('[data-motion="swarm"], [data-motion="ferrofluid"]')).toHaveCount(0);
  const landing = await page.evaluate(() => ({
    words: [...document.querySelectorAll('#how-title [data-reveal-word]')].map(w => [getComputedStyle(w).opacity, getComputedStyle(w).filter]),
    running: document.getAnimations().filter(a => a.effect?.target?.closest?.('.landing-card-stage, .landing-hero-copy') && a.playState === 'running').length,
  }));
  expect(landing.words.length).toBeGreaterThan(1);
  for (const word of landing.words) expect(word).toEqual(['1', 'none']);
  expect(landing.running).toBe(0);
  await signIn(page, request);
  await expect(page.locator('.motion-dither-canvas')).toHaveCount(0);
  const home = await page.evaluate(() => ({
    tiles: [...document.querySelectorAll('.motion-reveal')].map(el => { const s = getComputedStyle(el); return [s.opacity, s.transform]; }),
    running: document.getAnimations().filter(a => a.effect?.target?.closest?.('[data-motion], .motion-pass') && a.playState === 'running').length,
  }));
  expect(home.tiles.length).toBeGreaterThan(3);
  for (const tile of home.tiles) expect(tile).toEqual(['1', 'none']);
  expect(home.running).toBe(0);
});

test('Home: tiles are usable immediately, the gauge shows its value as text, and the CTA does not shift', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  const cta = page.getByRole('link', { name: 'Continue assessment' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500); // let fonts and first layout settle, then measure
  const before = await cta.boundingBox();
  const gauge = page.locator('.motion-slosh');
  await expect(gauge.locator('.motion-slosh-text')).toHaveText(/^\d+%$/);
  const text = await gauge.locator('.motion-slosh-text').textContent();
  await expect(gauge.getByRole('progressbar', { name: 'Profile completion' })).toHaveAttribute('aria-valuenow', text.replace('%', ''));
  await page.waitForTimeout(2500);
  expect(await cta.boundingBox()).toEqual(before); // the one-time light pass draws on a pseudo-element: no layout shift
  await page.reload();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('button', { name: /Blood Type/ }).click(); // mid-reveal click works
  await expect(page.getByRole('heading', { name: /Good morning/ })).toHaveCount(0);
});

test('Reports: Save to My Reports shows pending, then success only after the upload resolves', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  await openReports(page);
  let release; const gate = new Promise(resolve => { release = resolve; });
  let held = 0;
  await page.route(storage, async route => { if (route.request().method() === 'POST' || route.request().method() === 'PUT') { held++; await gate; } await route.continue(); });
  await page.locator('input[type=file]').first().setInputFiles(pdf);
  await page.getByRole('button', { name: 'Save to My Reports' }).click();
  await expect(chip(page)).toHaveAttribute('data-state', 'pending');
  await expect(chip(page)).toContainText('Saving');
  await page.waitForTimeout(600);
  await expect(chip(page)).toHaveAttribute('data-state', 'pending'); // still pending while the upload is held
  await expect(page.locator('[data-motion="call-chip"][data-state="success"]')).toHaveCount(0);
  expect(held).toBeGreaterThan(0);
  release();
  await expect(chip(page)).toHaveAttribute('data-state', 'success');
  await expect(page.getByText('Saved to My Reports.')).toBeVisible();
});

test('Reports: a failed upload shows the failure chip and an error, never success', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  await openReports(page);
  await page.route(storage, route => (['POST', 'PUT'].includes(route.request().method()) ? route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: { code: 403, message: 'Permission denied.' } }) }) : route.continue()));
  await page.locator('input[type=file]').first().setInputFiles(pdf);
  await page.getByRole('button', { name: 'Save to My Reports' }).click();
  await expect(chip(page)).toHaveAttribute('data-state', 'failed', { timeout: 20000 });
  await expect(chip(page)).toContainText('Not saved');
  await expect(page.getByText(/report operation failed|Choose a valid|Try again/i).first()).toBeVisible();
  await expect(page.locator('[data-motion="call-chip"][data-state="success"]')).toHaveCount(0);
});

test('Reports: rows and actions are usable at once; Gooey tabs filter without moving the labels', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  await openReports(page);
  for (const file of [pdf, png]) {
    await page.locator('input[type=file]').first().setInputFiles(file);
    await page.getByRole('button', { name: 'Save to My Reports' }).click();
    await expect(page.getByText('Saved to My Reports.')).toBeVisible();
  }
  await expect(page.locator('.report-library-card')).toHaveCount(2);
  const tabs = page.getByRole('group', { name: 'Filter reports' }).getByRole('button');
  await expect(tabs).toHaveText(['All', 'PDFs', 'Images']);
  const boxes = async () => Promise.all([0, 1, 2].map(i => tabs.nth(i).boundingBox()));
  const rest = await boxes();
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.report-library-card')).toHaveCount(1);
  await expect(page.locator('.report-library-card')).toContainText('synthetic.pdf');
  expect(await boxes()).toEqual(rest);
  await tabs.nth(2).click();
  await expect(page.locator('.report-library-card')).toContainText('synthetic.png');
  await tabs.nth(0).click();
  await expect(page.locator('.report-library-card')).toHaveCount(2);
  // Actions work with no waiting for the entrance.
  await page.reload();
  await openReports(page);
  const row = page.locator('.report-library-card').first();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Delete report' }).click();
  await expect(row.getByRole('button', { name: 'Confirm deletion' })).toBeVisible();
  expect(await row.evaluate(el => getComputedStyle(el).pointerEvents)).not.toBe('none');
});

test('Landing: the NFC card turns by drag and Flip card toggles on mobile; View sample opens the sample', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const spin = page.locator('.landing-card-spin');
  const camera = page.locator('.landing-card-camera');
  await camera.scrollIntoViewIfNeeded();
  const before = await spin.evaluate(el => el.style.transform);
  const box = await camera.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2 + i * 8, box.y + box.height / 2);
  await page.mouse.up();
  await expect.poll(() => spin.evaluate(el => el.style.transform)).not.toBe(before);
  const flip = page.getByRole('button', { name: 'Flip card' });
  await flip.click();
  await expect(flip).toHaveAttribute('aria-pressed', 'true');
  await expect(spin).toHaveAttribute('style', /rotateY\(180deg\)/);
  await flip.click();
  await expect(flip).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'View sample' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'View sample' }).click();
  await expect(page.getByRole('dialog', { name: 'Sample emergency profile' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('the public /e/ responder view loads no motion components and runs no effect', async ({ page }) => {
  // Static: nothing reachable from the responder entry imports the motion folder.
  const seen = new Set(); const hits = [];
  const walk = file => {
    if (seen.has(file) || !existsSync(file)) return; seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const [, spec] of text.matchAll(/from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g).map(m => [m[0], m[1] ?? m[2]])) {
      if (/ui\/(motion|ferrofluid|masked-heading|background-box|hold-button|global-cursor)/.test(spec)) hits.push(`${file} -> ${spec}`);
      const target = resolve(dirname(file), spec);
      for (const candidate of [target, `${target}.js`, `${target}.jsx`]) if (/\.(jsx?)$/.test(candidate)) walk(candidate);
    }
  };
  walk(resolve(src, 'medical-id.jsx'));
  expect(hits).toEqual([]);
  // Runtime: the page renders immediately with no effect hooks, canvases or running animations.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/e/#' + 'A'.repeat(43));
  await expect(page.locator('main, [role="alert"], h1').first()).toBeVisible();
  expect(await page.evaluate(() => ({
    motion: document.querySelectorAll('[data-motion], canvas, .motion-pass').length,
    running: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('[class*="motion-"]')).length,
  }))).toEqual({ motion: 0, running: 0 });
});

test('Wake slider glows while dragging only, and typing and arrow keys still work', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  await page.getByRole('link', { name: 'Continue assessment' }).click();
  const age = page.getByLabel('Age', { exact: false }).first();
  await age.fill('54');
  const handle = page.getByRole('button', { name: /Fine-tune Age/ });
  expect(await handle.getAttribute('data-dragging')).toBeNull();
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 35, box.y + box.height / 2, { steps: 5 });
  await expect(handle).toHaveAttribute('data-dragging', 'true');
  await expect(handle).toHaveAttribute('data-dir', '1');
  expect(Number(await age.inputValue())).toBeGreaterThan(54);
  await page.mouse.up();
  await expect(handle).not.toHaveAttribute('data-dragging', 'true');
  await handle.focus();
  const typed = Number(await age.inputValue());
  await page.keyboard.press('ArrowLeft');
  expect(Number(await age.inputValue())).toBe(typed - 1);
});

test('Arabic (RTL) mobile: the card control and sample are translated and nothing overflows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?lang=ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const flip = page.getByRole('button', { name: 'اقلب البطاقة' });
  await flip.scrollIntoViewIfNeeded();
  await flip.click();
  await expect(flip).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'عرض مثال' }).click();
  await expect(page.getByRole('dialog', { name: 'مثال لملف طوارئ' })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('forced colors: landing headings rest as plain readable text', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('#responders-title').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const headings = await page.evaluate(() => ['#landing-title', '#features-title', '#responders-title', '#how-title'].map(id => {
    const el = document.querySelector(id); const s = getComputedStyle(el);
    return { id, fill: s.webkitTextFillColor, color: s.color };
  }));
  for (const h of headings) {
    expect(h.fill, h.id).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(h.color, h.id).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  }
});

test('Reports: the Saved chip is cleared when a report is deleted', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  await openReports(page);
  await page.locator('input[type=file]').first().setInputFiles(pdf);
  await page.getByRole('button', { name: 'Save to My Reports' }).click();
  await expect(chip(page)).toHaveAttribute('data-state', 'success');
  const row = page.locator('.report-library-card').first();
  await row.getByRole('button', { name: 'Delete report' }).click();
  await row.getByRole('button', { name: 'Confirm deletion' }).click();
  await expect(page.getByText('Report deleted.')).toBeVisible();
  await expect(chip(page)).toHaveCount(0);
});
