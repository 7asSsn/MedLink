// Numeric drag handle on the AI Assessment page: single focus indicator, centered icon, accessible
// tooltip, and unchanged scrub semantics. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticScrubber8!';

async function signedInOnAssessment(page, request) {
  const email = `scrubber-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  const { localId: uid } = await created.json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.patch(`${documents}/patients/${uid}`, {
    headers: { Authorization: `Bearer ${idToken}` },
    data: { fields: { position: { integerValue: '9' }, values: { mapValue: { fields: { name: { stringValue: 'Synthetic Patient' } } } } } },
  });
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.goto('/assessment', { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: /Fine-tune Age|Enter Age first/ })).toBeVisible();
}

const handle = page => page.locator('.measurement-scrubber').first();
const ageInput = page => page.getByLabel('Age', { exact: true });

test('scrubber semantics: type, arrows, Shift, clamp, drag', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signedInOnAssessment(page, request);
  await ageInput(page).fill('50');
  await handle(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(ageInput(page)).toHaveValue('51');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(ageInput(page)).toHaveValue('49');
  await page.keyboard.press('Shift+ArrowUp');
  await expect(ageInput(page)).toHaveValue('59');
  await ageInput(page).fill('128');
  await handle(page).focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(ageInput(page)).toHaveValue('130');
  const box = await handle(page).boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await ageInput(page).fill('40');
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 35, cy, { steps: 5 });
  await page.mouse.up();
  await expect(ageInput(page)).toHaveValue('43');
});

test('scrubber disabled state while empty value does not change input', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signedInOnAssessment(page, request);
  await expect(handle(page)).toHaveAttribute('aria-label', 'Enter Age first, then drag to fine-tune.');
  await handle(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(ageInput(page)).toHaveValue('');
});

for (const dpr of [1, 2]) {
  test(`single focus indicator and centered icon at ${dpr}x`, async ({ browser, request }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
    const page = await context.newPage();
    await signedInOnAssessment(page, request);
    await ageInput(page).fill('50');
    const read = () => handle(page).evaluate(el => {
      const style = getComputedStyle(el), after = getComputedStyle(el, '::after');
      const rect = el.getBoundingClientRect(), svg = el.querySelector('svg').getBoundingClientRect();
      return {
        boxShadow: style.boxShadow, outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth,
        afterDisplay: after.display, scale: new DOMMatrix(style.transform === 'none' ? undefined : style.transform).a, tooltip: !!document.querySelector('[role=tooltip]'),
        dx: svg.x + svg.width / 2 - (rect.x + rect.width / 2), dy: svg.y + svg.height / 2 - (rect.y + rect.height / 2),
        w: rect.width, h: rect.height,
        offsetY: rect.y + rect.height / 2 - (el.parentElement.getBoundingClientRect().y + el.parentElement.getBoundingClientRect().height / 2),
      };
    });
    // Resting: no ring, no outline.
    let s = await read();
    expect(s.boxShadow).toBe('none');
    expect(s.outlineStyle).toBe('none');
    expect(Math.abs(s.dx)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(s.dy)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(s.offsetY)).toBeLessThanOrEqual(0.5);
    expect(s.w).toBe(24);
    expect(s.h).toBe(24);
    // Hover: no ring, no scale, no star-border.
    await handle(page).hover();
    s = await read();
    expect(s.boxShadow).toBe('none');
    expect(s.afterDisplay).toBe('none');
    expect(s.outlineStyle).toBe('none');
    expect(s.scale).toBe(1);
    expect(Math.abs(s.offsetY)).toBeLessThanOrEqual(0.5);
    await page.mouse.move(5, 5);
    // Keyboard focus: exactly one outline.
    await ageInput(page).focus();
    await page.keyboard.press('Tab');
    await expect(handle(page)).toBeFocused();
    s = await read();
    expect(s.boxShadow).toBe('none');
    expect(s.afterDisplay).toBe('none');
    expect(s.outlineStyle).toBe('solid');
    expect(s.outlineWidth).toBe('2px');
    await context.close();
  });
}

for (const width of [1440, 1280]) {
  test(`tooltip is visible, linked and unclipped at ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedInOnAssessment(page, request);
    await ageInput(page).fill('50');
    const button = handle(page);
    await expect(button).not.toHaveAttribute('title', /.+/);
    await button.hover();
    await expect(page.locator('html')).not.toHaveClass(/medlink-custom-cursor/);
    // The custom cursor is not rendered on /assessment at all, so it can never sit over the tooltip.
    await expect(page.locator('.medlink-cursor')).toHaveCount(0);
    const tip = page.getByRole('tooltip');
    await expect(tip).toBeVisible();
    await expect(tip).toHaveText('Drag left or right to fine-tune this measured value');
    const id = await tip.getAttribute('id');
    expect(await button.getAttribute('aria-describedby')).toBe(id);
    const box = await tip.boundingBox();
    const view = page.viewportSize();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    // Rendered outside every overflow-clipping ancestor of the handle.
    expect(await tip.evaluate(el => el.parentElement === document.body)).toBe(true);
    const handleBox = await button.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(handleBox.y);
    expect(box.width).toBeLessThanOrEqual(240);
    // Hides on Escape and does not reappear without a new gesture.
    await page.keyboard.press('Escape');
    await expect(tip).toHaveCount(0);
    // Keyboard focus shows it too, and blur hides it.
    await ageInput(page).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tooltip')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tooltip')).toHaveCount(0);
  });
}

test('tooltip hides when a drag starts', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signedInOnAssessment(page, request);
  await ageInput(page).fill('50');
  await handle(page).hover();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.mouse.down();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.mouse.up();
});

test('mobile 402: no hover tooltip, no overlay on value or next field, focus still works', async ({ browser, request }) => {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await signedInOnAssessment(page, request);
  await ageInput(page).fill('50');
  await handle(page).focus();
  await handle(page).dispatchEvent('mouseenter');
  await page.waitForTimeout(450);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await expect(handle(page)).toHaveAttribute('aria-describedby', /.+/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(402);
  await handle(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(ageInput(page)).toHaveValue('51');
  await context.close();
});
