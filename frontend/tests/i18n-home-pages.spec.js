// Arabic + RTL for Home, Medical Profile summary and Settings (shared i18n core). Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticI18nHome8!';
const str = stringValue => ({ stringValue });

async function makeAccount(request, position = 9) {
  const email = `i18nhome-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: { integerValue: String(position) },
    values: { mapValue: { fields: { name: str('Synthetic Patient'), blood: str('O+'), conditionsAnswer: str('Yes'),
      conditions: { arrayValue: { values: [str('Diabetes'), str('Asthma')] } }, allergiesAnswer: str('No'), medicationsAnswer: str('No') } } } } } });
  expect(seeded.ok()).toBeTruthy();
  return email;
}
async function signIn(page, email) {
  await page.goto('/login');
  await page.getByLabel(/Email|البريد/).first().fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In|تسجيل الدخول)$/ }).click();
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const nav = (page, name) => page.getByRole('button', { name, exact: true }).locator('visible=true').first();

// Latin words in visible text and accessible names, minus the approved exceptions.
async function latinWords(page) {
  const words = await page.evaluate(() => {
    const found = new Set();
    const skip = el => el.closest('script, style, svg, [aria-hidden="true"], bdi, [dir="ltr"], kbd, [lang="en"]');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || skip(el) || !el.checkVisibility?.()) continue;
      for (const w of node.textContent.match(/[A-Za-z][A-Za-z+−-]{1,}/g) ?? []) found.add(w);
    }
    for (const el of document.querySelectorAll('[aria-label], [placeholder], [title]')) {
      if (el.closest('svg, bdi, [dir="ltr"], .anatomy-spin')) continue; // anatomy widget copy belongs to another workstream
      for (const attr of ['aria-label', 'placeholder', 'title']) for (const w of (el.getAttribute(attr) ?? '').match(/[A-Za-z][A-Za-z+−-]{1,}/g) ?? []) found.add(w);
    }
    return [...found];
  });
  const allowed = new Set(['MedLink', 'NFC', 'QR', 'PDF', 'OCR', 'AI', 'Random', 'Forest', 'Synthetic', 'Patient', 'SP']);
  return words.filter(word => !allowed.has(word) && !/^(AB|A|B|O)[+−]$/.test(word)); // blood types stay as entered
}
// Keys owned by other workstreams (route loading screen, photo dialog) are excluded; everything else on these pages must be translated.
const foreign = /^(Loading your|YOUR PRIVATE|Getting your dashboard|Profile photo|Choose photo|Only you can see your photo)/;
const missingHome = page => page.evaluate(source => [...window.__medlinkMissingArabic].filter(key => !/^[\d\W]+$/.test(key) && !new RegExp(source).test(key)), foreign.source);

test('Arabic Home: RTL document, sidebar on the right, translated content, no overflow', async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem('medlink-language', 'ar'));
  const email = await makeAccount(request);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, email);
  await expect(page.getByRole('heading', { name: /صباح الخير/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('main.dashboard')).not.toHaveAttribute('dir', /.*/);
  await expect(page.getByRole('heading', { name: 'تقييم الذكاء الاصطناعي' })).toBeVisible();
  await expect(page.getByText('هذا التقييم لأغراض معلوماتية فقط ولا يُعدّ تشخيصًا.').or(page.getByText('لم تُجرِ تقييمًا بعد'))).toBeVisible();
  await expect(page.getByRole('link', { name: 'متابعة التقييم' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'تعديل الصورة' }).first()).toBeAttached();
  // The organic sidebar floats on the right; the anatomy WebGL figure is unmodified.
  const box = await page.locator('aside.dashboard-nav').boundingBox();
  expect(1440 - (box.x + box.width)).toBeGreaterThanOrEqual(16); // floating glass sidebar, inset 16-24px from the right edge
  expect(1440 - (box.x + box.width)).toBeLessThanOrEqual(24);
  await expect(page.locator('.anatomy-spin')).toHaveCount(1);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await overflow(page), `overflow at ${width}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await latinWords(page)).toEqual([]);
  expect(await missingHome(page)).toEqual([]);
});

test('Arabic Medical Profile summary and Settings, with the language switch', async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem('medlink-language', 'ar'));
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request));
  await expect(page.getByRole('heading', { name: /صباح الخير/ })).toBeVisible();

  await nav(page, 'الملف الطبي').click();
  await expect(page.getByRole('heading', { name: 'الملف الطبي', level: 1 })).toBeVisible();
  await expect(page.getByText('داء السكري، الربو')).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await overflow(page), `profile overflow at ${width}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await latinWords(page)).toEqual([]);

  await nav(page, 'الإعدادات').click();
  await expect(page.getByRole('navigation', { name: 'الإعدادات' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'حسابي' }).first()).toBeVisible();
  expect(await latinWords(page)).toEqual([]);
  for (const tab of ['الأمان', 'الخصوصية والوصول', 'التفضيلات']) {
    await page.getByRole('navigation', { name: 'الإعدادات' }).getByRole('button', { name: tab, exact: true }).click();
    expect(await latinWords(page), tab).toEqual([]);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await overflow(page), `${tab} overflow at ${width}`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  // Language setting switches live and persists; stored profile values are untouched.
  // Settings › Preferences has its own language control; the utility bar offers the same switch.
  await expect(page.locator('.settings-language').getByRole('button', { name: 'العربية', pressed: true })).toBeVisible();
  await page.locator('.settings-language').getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByText('There are no preferences to set yet.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('medlink-language'))).toBe('en');
  expect(await missingHome(page)).toEqual([]);
});

test('Home language button toggles through the shared core and keeps working', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request));
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.getByRole('heading', { name: /صباح الخير/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(page.getByRole('heading', { name: /صباح الخير/ })).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue assessment' })).toBeVisible();
});

test('English Home, Medical Profile and Settings keep their original text', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request));
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await nav(page, 'Medical Profile').click();
  await expect(page.getByRole('heading', { name: 'Medical Profile', level: 1 })).toBeVisible();
  await expect(page.getByText('Diabetes, Asthma')).toBeVisible();
  await nav(page, 'Settings').click();
  await expect(page.getByRole('heading', { name: 'My Account' }).first()).toBeVisible();
  const box = await page.locator('aside.dashboard-nav').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(16); // floating glass sidebar on the left, inset 16-24px
  expect(box.x).toBeLessThanOrEqual(24);
});
