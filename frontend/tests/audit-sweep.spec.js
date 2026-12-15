// Audit sweep (2026-12-14): every primary destination, at phone, tablet and desktop widths, in English and Arabic.
// Checks that no image is broken, no request 404s, nothing logs a console error, the page never scrolls sideways
// and the document title never contains "undefined"; visible text meets WCAG AA contrast (soft check, reports all pages). Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { lowContrastText } from './helpers-contrast.js';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticAudit8!';
const str = stringValue => ({ stringValue });
const values = { name: str('Synthetic Audit Patient'), gender: str('Female'), address: str('Synthetic address'), blood: str('O+'),
  contact: str('Synthetic Contact'), phone: str('+12025550100'), phoneCountry: str('US'), relationship: str('Friend'),
  allergiesAnswer: str('No'), medicationsAnswer: str('No') };

async function account(request) {
  const email = `audit-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, {
    headers: { Authorization: 'Bearer owner' }, data: { localId, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  expect((await request.patch(`${documents}/patients/${localId}`, { headers: { Authorization: `Bearer ${idToken}` },
    data: { fields: { position: { integerValue: '9' }, values: { mapValue: { fields: values } } } } })).ok()).toBeTruthy();
  return email;
}

function watch(page) {
  const problems = [];
  page.on('console', message => { if (message.type() === 'error') problems.push(`console: ${message.text().slice(0, 160)}`); });
  page.on('pageerror', error => problems.push(`pageerror: ${String(error).slice(0, 160)}`));
  page.on('response', response => { if (response.status() === 404) problems.push(`404: ${new URL(response.url()).pathname}`); });
  return problems;
}

async function pageHealth(page) {
  return page.evaluate(() => ({
    title: document.title,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    broken: [...document.images].filter(img => img.complete && img.naturalWidth === 0 && img.getAttribute('src'))
      .map(img => img.getAttribute('src')),
  }));
}

const widths = [[390, 844], [768, 1024], [1440, 900]];
for (const language of ['en', 'ar']) {
  for (const [width, height] of widths) {
    test(`every destination is healthy at ${width}px (${language})`, async ({ page, request }) => {
      test.setTimeout(90000);
      const email = await account(request);
      await page.setViewportSize({ width, height });
      await page.addInitScript(lang => localStorage.setItem('medlink-language', lang), language);
      const problems = watch(page);
      await page.goto('/login', { waitUntil: 'networkidle' });
      await page.locator('input[type="email"]').fill(email);
      await page.locator('#password').fill(password);
      await page.locator('form button.primary').click();
      await expect(page.locator('.dashboard-home')).toBeVisible();

      const nav = page.locator(width <= 720 ? 'nav.dashboard-nav-mobile' : 'nav.dashboard-nav-desktop');
      const count = await nav.locator(':scope > :is(a, button)').count();
      expect(count).toBeGreaterThanOrEqual(5);
      const visited = [];
      for (let i = 0; i < count; i++) {
        const item = nav.locator(':scope > :is(a, button)').nth(i);
        await item.click();
        await expect(item).toHaveAttribute('aria-current', /.+/);
        await page.waitForTimeout(1500); // Firestore keeps a channel open, so the network never goes idle
        const health = await pageHealth(page);
        visited.push(health.title);
        expect(health.title, `title on item ${i}`).not.toMatch(/undefined|null/);
        expect(health.overflow, `horizontal overflow on "${health.title}"`).toBeLessThanOrEqual(1);
        expect(health.broken, `broken images on "${health.title}"`).toEqual([]);
        expect.soft(await lowContrastText(page), `text below WCAG AA on "${health.title}"`).toEqual([]);
      }
      expect(new Set(visited).size).toBe(count); // each destination has its own title
      expect(problems).toEqual([]);
    });
  }
}
