// Home AI Assessment card (reference score-card layout): model score scale, states, RTL mirroring and reduced motion.
// Emulators and synthetic accounts only. The only metric is the saved Random Forest model score with the approved display bands.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticSummary8!';
const str = stringValue => ({ stringValue });

async function signIn(page, request, assessment, language = 'en') {
  const email = `summary-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const fields = { position: { integerValue: '9' }, values: { mapValue: { fields: { name: str('Synthetic Patient'), allergiesAnswer: str('No'), medicationsAnswer: str('No') } } } };
  if (assessment) fields.assessment = { mapValue: { fields: {
    disease_pattern: { booleanValue: assessment.pattern }, model: str(assessment.model ?? 'medlink-random-forest-6f-v2'), savedAt: { integerValue: String(Date.now()) },
    ...(assessment.score === undefined ? {} : { model_score: { doubleValue: assessment.score } }) } } };
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields } });
  expect(seeded.ok()).toBeTruthy();
  await page.addInitScript(lang => localStorage.setItem('medlink-language', lang), language);
  await page.goto('/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In|تسجيل الدخول)$/ }).click();
  await expect(page.locator('.dashboard-assessment')).toBeVisible();
}

const card = page => page.locator('.dashboard-assessment');
// Marker centre as a share of the track, measured from the inline start (left in LTR, right in RTL).
const markerShare = page => page.evaluate(() => {
  const track = document.querySelector('.assessment-scale-track').getBoundingClientRect();
  const marker = document.querySelector('.assessment-scale-marker').getBoundingClientRect();
  const centre = marker.left + marker.width / 2 - track.left;
  const share = (document.documentElement.dir === 'rtl' ? track.width - centre : centre) / track.width;
  return Math.round(share * 1000) / 10;
});

test('a saved score shows the value, band, scale marker, disclaimers and chips', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request, { pattern: true, score: 0.874 });
  await expect(card(page).locator('.assessment-value-number')).toHaveText('87.4%');
  await expect(card(page).locator('.assessment-badge')).toHaveText('High model confidence');
  await expect.poll(() => markerShare(page)).toBeCloseTo(87.4, 0);
  await expect(card(page).getByText('Experimental', { exact: true })).toBeVisible();
  await expect(card(page).getByText('This research score is not a diagnosis or your personal chance of heart disease.')).toBeVisible();
  await expect(card(page).getByText('Informational assessment only. This is not a diagnosis.')).toBeVisible();
  await expect(card(page).locator('.assessment-chips li')).toHaveText(['Disease-present pattern', 'Research result', 'Random Forest']);
  await expect(card(page).locator('.assessment-legend li')).toHaveText(['Low', 'Medium', 'High']);
  await expect(card(page).locator('.assessment-legend-caption')).toHaveText('Model confidence');
  // The pattern is a binary model output: its chip carries the neutral mark, never a band colour.
  await expect(card(page).locator('.assessment-chips li').first()).not.toHaveAttribute('data-band', /.*/);
  expect(await card(page).locator('.assessment-chips li').first().evaluate(el => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(169, 185, 201)');
  await expect(card(page).locator('.assessment-scale-ends')).toHaveText('0%100%');
  // The scale is decorative; the value and band are read from text, and no risk wording appears.
  await expect(card(page).locator('.assessment-scale')).toHaveAttribute('aria-hidden', 'true');
  await expect(card(page)).not.toContainText(/risk/i);
});

for (const [score, band, share] of [[0.55, 'Low', 55], [0.6, 'Medium', 60], [0.8, 'High', 80]]) {
  test(`score ${score} shows ${band} model confidence`, async ({ page, request }) => {
    await signIn(page, request, { pattern: false, score });
    await expect(card(page).locator('.assessment-badge')).toHaveText(`${band} model confidence`);
    await expect(card(page).locator('.assessment-chips li').first()).toHaveText('Disease-absent pattern');
    await expect.poll(() => markerShare(page)).toBeCloseTo(share, 0);
  });
}

test('no assessment shows no value or marker', async ({ page, request }) => {
  await signIn(page, request);
  await expect(card(page).locator('.assessment-badge')).toHaveText('Not assessed yet');
  await expect(card(page).locator('.assessment-value-number')).toHaveText('—');
  await expect(card(page).locator('.assessment-scale-marker')).toHaveCount(0);
  await expect(card(page).locator('.assessment-chips li')).toHaveText(['Random Forest']);
  await expect(card(page).getByText('Informational assessment only. This is not a diagnosis.')).toHaveCount(0);
});

test('a saved result without a score shows no marker and keeps the disclaimer', async ({ page: other, request }) => {
  await signIn(other, request, { pattern: true });
  await expect(card(other).locator('.assessment-badge')).toHaveText('Research result saved');
  await expect(card(other).getByText('Model score unavailable')).toBeVisible();
  await expect(card(other).locator('.assessment-scale-marker')).toHaveCount(0);
  await expect(card(other).getByText('Informational assessment only. This is not a diagnosis.')).toBeVisible();
});

test('Arabic mirrors the scale and keeps the value isolated', async ({ page, request }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await signIn(page, request, { pattern: true, score: 0.874 }, 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(card(page).locator('.assessment-badge')).toHaveText('ثقة النموذج مرتفعة');
  await expect(card(page).locator('.assessment-value-number')).toHaveText(/^٨٧٫٤٪\u061c?$/); // ar-EG adds an Arabic letter mark after the sign
  await expect.poll(() => markerShare(page)).toBeCloseTo(87.4, 0);
  const ends = await card(page).locator('.assessment-scale-ends bdi').evaluateAll(els => els.map(el => [el.textContent, Math.round(el.getBoundingClientRect().x)]));
  expect(ends[0][0]).toMatch(/^٠٪\u061c?$/);
  expect(ends[0][1]).toBeGreaterThan(ends[1][1]); // 0 % sits on the right in RTL
  await expect(card(page).locator('.assessment-legend li')).toHaveText(['منخفضة', 'متوسطة', 'مرتفعة']);
});

test('the marker glides between values', async ({ page, request }) => {
  await signIn(page, request, { pattern: true, score: 0.874 });
  expect(await card(page).locator('.assessment-scale-marker').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0.7s');
  await expect.poll(() => markerShare(page)).toBeCloseTo(87.4, 0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the marker has no transition', async ({ page, request }) => {
    await signIn(page, request, { pattern: true, score: 0.874 });
    expect(await card(page).locator('.assessment-scale-marker').evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s');
    expect(await markerShare(page)).toBeCloseTo(87.4, 0);
  });
});

for (const width of [320, 390, 768]) {
  test(`fits at ${width} with the figure clear of the panels and actions`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(page, request, { pattern: true, score: 0.874 });
    const result = await page.evaluate(() => {
      const fig = document.querySelector('.anatomy-spin').getBoundingClientRect();
      const boxes = [...document.querySelectorAll('.assessment-panel, .dashboard-assessment .dashboard-cta, #home-assessment')].map(el => el.getBoundingClientRect());
      return { overflow: document.documentElement.scrollWidth - innerWidth,
        overlaps: boxes.filter(b => !(b.right <= fig.left || fig.right <= b.left || b.bottom <= fig.top || fig.bottom <= b.top)).length };
    });
    expect(result).toEqual({ overflow: 0, overlaps: 0 });
  });
}

test('a result saved by an earlier model version is hidden until the assessment is run again', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request, { pattern: true, score: 0.874, model: 'medlink-random-forest-4f-v1' });
  await expect(card(page).getByText('Your saved result came from an earlier model version. Run the assessment again to update it.')).toBeVisible();
  await expect(card(page).locator('.assessment-value-number')).toHaveText('—');
  await expect(card(page).getByRole('button', { name: 'Remove saved assessment' })).toBeVisible();
});
