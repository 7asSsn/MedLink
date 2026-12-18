// Directional icons follow reading direction: back/previous point to the start edge, forward/next to the end edge,
// and they flip when the language changes at runtime. Vertical (dropdown) chevrons never flip. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticRtlArrows8!';
const str = stringValue => ({ stringValue });

async function makeAccount(request, position) {
  const email = `rtlarrows-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: { integerValue: String(position) },
    values: { mapValue: { fields: { name: str('Synthetic Patient'), blood: str('O+'), conditionsAnswer: str('No'), allergiesAnswer: str('No'), medicationsAnswer: str('No') } } } } } });
  expect(seeded.ok()).toBeTruthy();
  return email;
}
async function signIn(page, email, lang) {
  await page.goto(`/login?lang=${lang}`);
  await page.getByLabel(/Email|البريد/).first().fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In|تسجيل الدخول)$/ }).click();
}

// Rendered horizontal direction (-1 left, 1 right) of a glyph whose artwork points right (or left with `intrinsic: -1`),
// composing transform, scale and rotate on the element and every ancestor, so a double flip shows up as the wrong sign.
const direction = (locator, intrinsic = 1) => locator.evaluate((el, x) => {
  let m = new DOMMatrix();
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    const cs = getComputedStyle(node);
    let own = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
    if (cs.scale && cs.scale !== 'none') { const [sx, sy = sx] = cs.scale.split(' ').map(Number); own = new DOMMatrix().scale(sx, sy).multiply(own); }
    if (cs.rotate && cs.rotate !== 'none') own = new DOMMatrix().rotate(parseFloat(cs.rotate)).multiply(own);
    m = own.multiply(m);
  }
  return Math.sign(Math.round(m.a * x));
}, intrinsic);

// The Settings tabs no longer carry chevrons (removed by design, 14 Dec 2026). What must still hold: each tab's icon
// sits on the reading-start side of its label, the layout mirrors when the language changes at runtime, no
// directional glyph is left behind, and the tabs stay reachable and operable from the keyboard.
test('Settings tabs follow the reading direction, mirror on a language change and work from the keyboard', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request, 11), 'en');
  const tabs = page.locator('.settings-tabs button');
  await expect(tabs).toHaveCount(4);
  await expect(tabs.locator('img')).toHaveCount(4); // one icon per tab, no trailing chevron
  // +1 when the icon is left of the label (LTR start side), -1 when right of it (RTL start side).
  const iconSide = () => tabs.first().evaluate(b => {
    const icon = b.querySelector('img').getBoundingClientRect(), text = b.querySelector('span').getBoundingClientRect();
    return Math.sign(text.left - icon.left);
  });
  expect(await iconSide()).toBe(1);
  await page.locator('.settings-tabs').getByRole('button', { name: 'Preferences' }).click();
  await page.locator('.settings-language').getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await iconSide()).toBe(-1);
  // Keyboard: Tab moves through the tabs in order and Enter opens the focused one.
  await tabs.first().focus();
  await page.keyboard.press('Tab');
  await expect(tabs.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'page');
  await page.locator('.settings-tabs button').last().click();
  await page.locator('.settings-language').getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await iconSide()).toBe(1);
});

for (const [lang, end] of [['en', 1], ['ar', -1]]) {
  test(`Directional icons in ${lang}: forward points ${end > 0 ? 'right' : 'left'}, back the other way`, async ({ page, request, browser }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, await makeAccount(request, 12), lang);
    const manage = page.locator('.profile-visibility button img:last-child');
    await expect(manage).toBeVisible();
    expect(await direction(manage)).toBe(end);

    await page.goto(`/assessment?lang=${lang}`);
    const review = page.locator('.assessment .cta-chevron');
    await expect(review).toBeVisible();
    expect(await direction(review)).toBe(end); // regression: two RTL rules used to cancel each other out

    // The approved landing (2026-12-17) has no carousel or hero arrow; the auth pages' "Back to home" arrow points back.
    const signedOut = await browser.newContext({ baseURL: page.url(), viewport: { width: 390, height: 844 } });
    const auth = await signedOut.newPage();
    await auth.goto(`/login?lang=${lang}`);
    expect(await direction(auth.locator('.auth-home-arrow'), -1)).toBe(-end);
    await signedOut.close();
  });
}

for (const [lang, label] of [['ar', 'رجوع'], ['en', 'Back']]) {
  test(`Profile setup navigation uses text only in ${lang}`, async ({ page, request }) => {
    await signIn(page, await makeAccount(request, 1), lang);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const back = page.getByRole('button', { name: label, exact: true });
      await expect(back).toBeVisible();
      await expect(back).toHaveText(label);
      await expect(back.locator('img, svg')).toHaveCount(0);
      await expect(page.locator('.workflow-controls')).not.toContainText(/[←→]/);
    }
  });
}
