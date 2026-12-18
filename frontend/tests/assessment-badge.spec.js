// Latest Assessment badge: completely still from the first render, no entrance and no status dot (emulators, synthetic data).
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticBadge8!';
const str = stringValue => ({ stringValue });

async function signIn(page, request) {
  const email = `badge-${randomUUID()}@example.test`;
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
const badge = page => page.locator('.assessment-badge');
const running = page => badge(page).evaluate(el => el.getAnimations().filter(a => a.playState === 'running').length);
const settled = page => badge(page).evaluate(el => {
  const s = getComputedStyle(el);
  return { animations: el.getAnimations().length, opacity: s.opacity, transform: s.transform };
});
const nav = page => page.getByRole('navigation', { name: 'MedLink' }).filter({ visible: true });

test('is completely still from the first render, with no status dot, through hover, scroll, re-render and return visits', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  await expect(badge(page)).toContainText('Not assessed yet');
  // No entrance animation at all, from the very first frame.
  expect(await badge(page).evaluate(el => ({ name: getComputedStyle(el).animationName, running: el.getAnimations().length }))).toEqual({ name: 'none', running: 0 });
  expect(await settled(page)).toEqual({ animations: 0, opacity: '1', transform: 'none' });
  // The label is plain text: no status dot, icon or extra child element.
  await expect(badge(page)).toHaveText('Not assessed yet');
  await expect(badge(page).locator('img, svg, picture, strong, span')).toHaveCount(0);
  expect(await badge(page).evaluate(el => ['::before', '::after'].map(p => getComputedStyle(el, p).content))).toEqual(['none', 'none']);

  // Completely still: no movement over two seconds, and nothing restarts it. The badge has no motion of its own;
  // its glass card has a short entrance slide (a few px, under 0.5 s, none with reduced motion), so the baseline is
  // taken once that card has settled.
  // The card animation starts asynchronously on first intersection. A
  // transform of 'none' before that callback is not the settled state.
  await badge(page).evaluate(async el => {
    await document.fonts.ready;
    await new Promise(resolve => {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        requestAnimationFrame(() => resolve());
      });
      observer.observe(el.closest('.home-glass'));
    });
  });
  await expect.poll(() => badge(page).evaluate(el => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      if (n.matches('.home-glass') && n.style.opacity !== '') return false;
      const t = getComputedStyle(n).transform;
      if (t !== 'none' && t !== 'matrix(1, 0, 0, 1, 0, 0)') return false;
    }
    return true;
  })).toBe(true);
  const box = await badge(page).boundingBox();
  await page.waitForTimeout(2000);
  expect(await badge(page).boundingBox()).toEqual(box);
  await badge(page).hover();
  await page.mouse.wheel(0, 400); await page.waitForTimeout(150); await page.mouse.wheel(0, -400);
  await page.setViewportSize({ width: 1400, height: 900 }); // forces a React layout/re-render pass
  await page.getByRole('searchbox').first().fill('synthetic'); // state update on the same page
  await page.waitForTimeout(200);
  expect(await running(page)).toBe(0);
  expect(await settled(page)).toEqual({ animations: 0, opacity: '1', transform: 'none' });

  // Leave and come back: still no entrance.
  await nav(page).getByRole('button', { name: /Medical Profile/ }).click();
  await expect(badge(page)).toHaveCount(0);
  await nav(page).getByRole('button', { name: /Home/ }).click();
  await expect(badge(page)).toBeVisible();
  expect(await settled(page)).toEqual({ animations: 0, opacity: '1', transform: 'none' });
});

test('reduced motion shows the badge immediately with no animation', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  expect(await settled(page)).toEqual({ animations: 0, opacity: '1', transform: 'none' });
});

test('mobile shows the status as still text inside the result summary and runs no badge animation', async ({ page, request }) => {
  // The redesigned card moves the status next to the result ring, which is shown on mobile too.
  await page.setViewportSize({ width: 402, height: 874 });
  await signIn(page, request);
  await expect(badge(page)).toHaveText('Not assessed yet');
  expect(await settled(page)).toEqual({ animations: 0, opacity: '1', transform: 'none' });
});
