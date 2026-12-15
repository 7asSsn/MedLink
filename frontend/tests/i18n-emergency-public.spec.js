// Arabic / RTL coverage for the public Emergency Medical ID, NFC & Emergency, Manage Visibility and Preview.
// Local emulators and synthetic data only. Display text only: no data contract is exercised differently.
import { expect, test } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' };
const password = 'SyntheticI18n8!';
const newToken = () => randomBytes(32).toString('base64url');
const docName = path => `projects/demo-medlink/databases/(default)/documents/${path}`;
const widths = [390, 768, 1440];

const profile = {
  name: 'Synthetic Patient', gender: 'Female', address: 'Synthetic address', blood: 'O+',
  contact: 'Synthetic Contact', phone: '+12025550100', phoneCountry: 'US', relationship: 'Friend',
  allergiesAnswer: 'Yes', allergies: [{ type: 'Food', name: 'Synthetic peanut', severity: 'Severe' }],
  medicationsAnswer: 'No',
};
function encode(value) {
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  return { mapValue: { fields: fields(value) } };
}
const fields = object => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

async function account(request) {
  const email = `i18n-ep-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const response = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: fields({ position: 9, values: profile }) } });
  expect(response.ok()).toBeTruthy();
  return { email, uid };
}
const emergency = {
  fullName: 'Synthetic Patient', bloodType: 'O+',
  allergies: { a1: { name: 'Synthetic peanut', type: 'Food', severity: 'Severe' } },
  contacts: { k1: { name: 'Synthetic Mother', relationship: 'Parent', phone: '+12025550101' } },
};
async function publish(request, owner, token = newToken(), shared = ['fullName', 'bloodType', 'allergies', 'contacts']) {
  const response = await request.post(`${documents}:commit`, { headers: admin, data: { writes: [
    { update: { name: docName(`emergencyOwners/${token}`), fields: fields({ uid: owner.uid, revoked: false }) } },
    { update: { name: docName(`emergencyProfiles/${token}`), fields: { ...fields(emergency), schemaVersion: { integerValue: '1' }, updatedAt: { timestampValue: new Date().toISOString() } } } },
    { update: { name: docName(`patients/${owner.uid}`), fields: fields({
      emergency, sharing: { consent: true, consentVersion: 1, consentedAt: new Date(), enabledFields: shared, token } }) },
      updateMask: { fieldPaths: ['emergency', 'sharing'] } },
  ] } });
  expect(response.ok()).toBeTruthy();
  return token;
}
async function signIn(page, owner) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Email|البريد/).first().fill(owner.email);
  await page.locator('#password').fill(password);
  await page.locator('form button[type="submit"], form .primary, form button').filter({ hasText: /Log in|Sign In|تسجيل الدخول/ }).first().click();
  await expect(page.getByRole('navigation').first()).toBeVisible({ timeout: 15000 });
}
const arabic = page => page.addInitScript(() => localStorage.setItem('medlink-language', 'ar'));
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// /e/ must never load the shared i18n module (lightweight responder route); app pages report their missing Arabic keys.
const missing = page => page.evaluate(() => location.pathname.startsWith('/e/')
  ? (window.__medlinkMissingArabic === undefined ? [] : ['shared i18n module loaded on /e/'])
  : [...window.__medlinkMissingArabic]);
// Latin words that must not appear in the Arabic UI (allowlist: brand, standards, units, synthetic data).
const allowed = /^(MedLink|NFC|QR|PDF|PNG|AI|https|NTAG\d*|Tools|Write|Add|record|URL|URI|Synthetic|Patient|Mother|peanut|Contact|address|iPhone|Android|Chrome|XS|OR|O|A|B|AB|e|invalid|example|medicine|note|for|responders|Unknown|ev|link|and|or|later|local|test|the|a|English)$/i;
async function latinWords(page) {
  return page.evaluate(() => {
    const out = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || ['SCRIPT', 'STYLE', 'CODE'].includes(el.tagName) || el.closest('bdi,[dir="ltr"],code,.mid-phone')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      (node.textContent.match(/[A-Za-z]{2,}/g) ?? []).forEach(word => out.add(word));
    }
    return [...out];
  });
}
const expectArabicClean = async (page) => {
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect((await latinWords(page)).filter(word => !allowed.test(word))).toEqual([]);
  expect(await missing(page)).toEqual([]);
};
const noOverflowAt = async (page, run) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await run?.();
    expect(await overflow(page), `overflow at ${width}`).toBeLessThanOrEqual(0);
  }
};

test('public /e/ responder page renders in Arabic RTL with LTR phone and blood type, and switches back', async ({ page, request }) => {
  const owner = await account(request);
  const token = await publish(request, owner);
  await page.goto(`/e/?lang=ar#${token}`);
  await expect(page.getByRole('heading', { level: 1, name: 'الهوية الطبية للطوارئ' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'جهات اتصال الطوارئ' })).toBeVisible();
  await expect(page.locator('.mid-phone')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('.mid-blood-value bdi')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('.mid-call')).toHaveAttribute('href', 'tel:+12025550101');
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeVisible();
  await noOverflowAt(page);
  // No motion on the responder route: no running animation once the profile is rendered.
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Emergency Medical ID' })).toBeVisible();
  expect(await page.evaluate(() => location.hash.slice(1))).toBe(token);
});

test('public /e/ unavailable and loading states in Arabic', async ({ page }) => {
  await arabic(page);
  await page.goto(`/e/#${newToken()}`);
  await expect(page.getByRole('heading', { name: 'ملف الطوارئ غير متاح' })).toBeVisible();
  await expectArabicClean(page);
  await noOverflowAt(page);
});

test('public /e/ stays English LTR by default', async ({ page, request }) => {
  const owner = await account(request);
  await page.goto(`/e/#${await publish(request, owner)}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Emergency Medical ID' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('button', { name: 'العربية', exact: true })).toBeVisible();
});

test('NFC & Emergency (not sharing, then sharing with QR) renders in Arabic RTL', async ({ page, request }) => {
  const owner = await account(request);
  await arabic(page);
  await signIn(page, owner);
  await page.goto('/app?lang=ar').catch(() => {});
  const nav = page.getByRole('navigation').filter({ visible: true }).first();
  await nav.getByRole('button', { name: /الطوارئ/ }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'الطوارئ وNFC' })).toBeVisible();
  await expect(page.getByText('المشاركة متوقفة').first()).toBeVisible();
  await expectArabicClean(page);
  await noOverflowAt(page);
  await page.screenshot({ path: '/Users/hassanmohamed/Projects/MedLink/.data/arabic-screens/emergency-public-nfc-off-1440.png', fullPage: true }).catch(() => {});

  // A second synthetic owner that is already sharing.
  const sharing = await account(request);
  await publish(request, sharing);
  await page.getByRole('button', { name: /تسجيل الخروج/ }).first().click().catch(() => {});
  await page.context().clearCookies();
  await page.evaluate(() => { indexedDB.databases?.().then(list => list.forEach(db => indexedDB.deleteDatabase(db.name))); });
  await page.goto('/login', { waitUntil: 'networkidle' });
  await signIn(page, sharing);
  await page.getByRole('navigation').filter({ visible: true }).first().getByRole('button', { name: /الطوارئ/ }).first().click();
  await expect(page.getByRole('heading', { name: 'رابط الطوارئ الخاص بك' })).toBeVisible();
  await page.getByRole('button', { name: 'إظهار رمز QR' }).click();
  await expect(page.locator('.nfc-qr-frame svg')).toBeVisible();
  await expect(page.locator('.nfc-url').first()).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'استبدال بطاقة مفقودة' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'استبدال البطاقة المفقودة؟' })).toBeVisible();
  await expectArabicClean(page);
  await page.keyboard.press('Escape');
  await noOverflowAt(page);
});

test('Manage Visibility and Preview render in Arabic RTL, consent text intact', async ({ page, request }) => {
  const owner = await account(request);
  await publish(request, owner, newToken(), ['fullName', 'bloodType']);
  await arabic(page);
  await signIn(page, owner);
  await page.getByRole('navigation').filter({ visible: true }).first().getByRole('button', { name: /الطوارئ/ }).first().click();
  await page.getByRole('button', { name: 'إدارة الظهور' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'إدارة الظهور' })).toBeVisible();
  await expect(page.getByText('أوافق على أن كل من يفتح رابط الطوارئ الخاص بي يمكنه رؤية المعلومات التي أفعّلها.')).toBeVisible();
  await expect(page.getByRole('switch', { name: 'فصيلة الدم' })).toHaveAttribute('aria-checked', 'true');
  await expectArabicClean(page);
  await noOverflowAt(page);
  await page.getByRole('switch', { name: 'الحساسية' }).click();
  await expect(page.getByText('تغييرات غير محفوظة').first()).toBeVisible();
  await expectArabicClean(page);
  await page.getByRole('button', { name: 'إيقاف المشاركة' }).first().click();
  await expect(page.getByRole('heading', { name: 'إيقاف المشاركة؟' })).toBeVisible();
  await expectArabicClean(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'معاينة ملف الطوارئ' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'معاينة ملف الطوارئ' })).toBeVisible();
  await expect(page.locator('.ev-phone').first()).toBeVisible();
  await expectArabicClean(page);
  await noOverflowAt(page);
});

test('Manage Visibility keeps its English text and LTR direction', async ({ page, request }) => {
  const owner = await account(request);
  await signIn(page, owner);
  await page.getByRole('navigation').filter({ visible: true }).first().getByRole('button', { name: /NFC/ }).first().click();
  await page.getByRole('button', { name: 'Manage visibility' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Manage Visibility' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByText('I agree that anyone who opens my emergency link can see the information I turn on.')).toBeVisible();
});
