// Directional icons follow reading direction: back/previous point to the start edge, forward/next to the end edge,
// and they flip when the language changes at runtime. Vertical (dropdown) chevrons never flip. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const accounts = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts';
const documents = 'http://127.0.0.1:8080/v1/projects/demo-medlink/databases/(default)/documents';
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

test('Settings tab chevrons point to the reading end and flip when the language changes', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request, 11), 'en');
  const chevron = page.locator('.settings-tabs button img:last-child').first();
  await expect(chevron).toBeVisible();
  expect(await direction(chevron)).toBe(1);
  await page.locator('.settings-tabs').getByRole('button', { name: 'Preferences' }).click();
  // The Preferences tab's own language control (the utility bar has a second, equivalent switch).
  await page.locator('.settings-language').getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await direction(chevron)).toBe(-1);
  await page.locator('.settings-language').getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await direction(chevron)).toBe(1);
});

for (const [lang, end] of [['en', 1], ['ar', -1]]) {
  test(`Directional icons in ${lang}: forward points ${end > 0 ? 'right' : 'left'}, back the other way`, async ({ page, request }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, await makeAccount(request, 12), lang);
    const manage = page.locator('.profile-visibility button img:last-child');
    await expect(manage).toBeVisible();
    expect(await direction(manage)).toBe(end);

    await page.goto(`/assessment?lang=${lang}`);
    const review = page.locator('.assessment .cta-chevron');
    await expect(review).toBeVisible();
    expect(await direction(review)).toBe(end); // regression: two RTL rules used to cancel each other out

    await page.goto(`/?lang=${lang}`);
    const controls = page.locator('.motion-carousel-controls').first();
    await controls.scrollIntoViewIfNeeded();
    expect(await direction(controls.locator('button').first().locator('svg'), -1)).toBe(-end); // previous
    expect(await direction(controls.locator('button').last().locator('svg'))).toBe(end); // next
    expect(await direction(page.locator('.landing-cta-hero img'))).toBe(end);
  });
}

test('Profile setup back button carries a start-pointing arrow in Arabic', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request, 1), 'ar');
  const back = page.locator('.workflow-controls button').first();
  await expect(back).toHaveText('→ رجوع');
  await expect(page.getByRole('button', { name: 'رجوع', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileBack = page.locator('.setup-mobile-header button img');
  await expect(mobileBack).toBeVisible();
  // The artwork is a down chevron rotated to point at the start edge: right in Arabic.
  expect(await mobileBack.evaluate(el => Math.round(new DOMMatrix(getComputedStyle(el).transform).c))).toBe(1);
});

test('English profile setup back chevron still points left', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, await makeAccount(request, 1), 'en');
  const mobileBack = page.locator('.setup-mobile-header button img');
  await expect(mobileBack).toBeVisible();
  expect(await mobileBack.evaluate(el => Math.round(new DOMMatrix(getComputedStyle(el).transform).c))).toBe(-1);
});
