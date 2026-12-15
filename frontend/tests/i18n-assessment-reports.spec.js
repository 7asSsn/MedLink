// Arabic / RTL pass for the AI Assessment page and My Reports. Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticArabic88!';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function makeAccount(request) {
  const email = `arabic-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: { integerValue: '9' }, values: { mapValue: { fields: { name: { stringValue: 'Synthetic Patient' } } } } } } });
  expect(seeded.ok()).toBeTruthy();
  return email;
}
async function signIn(page, email) {
  await page.goto('/login?lang=en');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: /Good morning/i })).toBeVisible();
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// Latin words that may legitimately stay in English (product, file formats, units, model name, CSV columns, synthetic file name).
const allowed = /Random Forest|MedLink|NFC|QR|PDFs?|JPG|PNG|CSV|OCR|AI|CDC|mg\/dL|mmHg|bpm|age|trestbps|chol|thalach|sex|cp|Cleveland|report\.png/g;
const latinWords = async (page, selector) => {
  // The shared HoldButton's screen-reader hint (src/ui/hold-button.jsx) is translated by another workstream, so it is excluded here.
  const text = await page.locator(selector).first().evaluate(root => {
    const copy = root.cloneNode(true);
    copy.querySelectorAll('.hold-button__sr').forEach(node => node.remove());
    return copy.innerText ?? copy.textContent;
  });
  return (text.replace(allowed, ' ').match(/[A-Za-z]{2,}/g) ?? []);
};
// Strings this workstream owns that fell back to English (shared sidebar text belongs to another workstream).
const missingInside = (page, selector) => page.evaluate(selectorText => {
  const root = document.querySelector(selectorText);
  const area = root ? root.innerText : '';
  return [...window.__medlinkMissingArabic].filter(text => area.includes(text) || (root && [...root.querySelectorAll('[aria-label]')].some(el => el.getAttribute('aria-label') === text)));
}, selector);

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 900 }); });

test('Assessment in Arabic: RTL, steps, validation, range notice, service error', async ({ page, request }) => {
  await signIn(page, await makeAccount(request));
  await page.goto('/assessment?lang=ar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'المعلومات السريرية' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'رفع تقرير طبي' })).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // Numeric inputs stay LTR; units stay Latin.
  await expect(page.getByLabel('العمر', { exact: true })).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('.assessment-field').first().locator('input')).toHaveAttribute('placeholder', 'سنة');
  await expect(page.getByRole('button', { name: /اضبط «العمر» بدقة|أدخل «العمر» أولًا/ })).toBeVisible();

  // Validation error from the schema
  await page.getByLabel('العمر', { exact: true }).fill('5.5');
  await page.getByRole('button', { name: /مراجعة القيم/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'أدخل العمر بالسنوات الكاملة.' })).toBeVisible();

  // Out-of-range value: model range notice in Arabic
  await page.getByLabel('العمر', { exact: true }).fill('54');
  await page.getByLabel('الكوليسترول الكلي', { exact: true }).fill('700');
  await page.getByLabel('ضغط الدم الانقباضي أثناء الراحة', { exact: true }).fill('132');
  await page.getByLabel('أقصى معدل لضربات القلب تم بلوغه', { exact: true }).fill('154');
  await page.getByRole('radio', { name: 'ذكر' }).check();
  await page.getByRole('radio', { name: 'ألم غير ناتج عن ذبحة' }).check();
  await page.getByRole('button', { name: /مراجعة القيم/ }).click();
  await expect(page.getByRole('heading', { name: 'مراجعة القيم السريرية' })).toBeVisible();
  await expect(page.locator('.assessment-result-notice')).toContainText('خارج نطاق بيانات هذا العرض التجريبي');
  await expect(page.getByRole('button', { name: 'تشغيل التقييم التجريبي' })).toBeDisabled();

  // Fix the value, run with a mocked Flask 400 (error mapping), then the real service
  await page.getByLabel('الكوليسترول الكلي', { exact: true }).fill('210');
  await page.getByRole('button', { name: /مراجعة القيم/ }).click();
  await page.route('**/api/assessment', route => route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Provide all six assessment inputs.' }) }));
  await page.getByRole('button', { name: 'تشغيل التقييم التجريبي' }).click();
  await expect(page.locator('.assessment-body > [role="status"]')).toContainText('أدخل مدخلات التقييم الستة جميعها.');
  await page.unroute('**/api/assessment');
  await page.getByRole('button', { name: 'تشغيل التقييم التجريبي' }).click();
  await expect(page.getByText('هذا التقييم لأغراض معلوماتية فقط ولا يُعدّ تشخيصًا.')).toBeVisible();
  await expect(page.getByText('هذه النتيجة البحثية ليست تشخيصًا ولا تمثل احتمال إصابتك الشخصي بأمراض القلب.')).toBeVisible();
  await expect(page.locator('.assessment-accuracy')).toHaveAttribute('aria-label', /Random Forest.*ثقة النموذج (مرتفعة|متوسطة|منخفضة)/);
  await expect(page.locator('.assessment-accuracy-count strong')).toHaveText(['83.6% · 51/61', '75.6%']); // holdout, then cross-validation
  await expect(page.getByRole('button', { name: 'حفظ التقييم' })).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await latinWords(page, '.assessment-body')).toEqual([]);
  expect(await missingInside(page, '.assessment-body')).toEqual([]);
});

test('OCR review dialog and My Reports in Arabic, English unchanged', async ({ page, request }) => {
  await signIn(page, await makeAccount(request));
  await page.goto('/account?view=reports&lang=ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'رفع تقرير طبي' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'لا توجد تقارير بعد' })).toBeVisible();
  await page.locator('input[type=file]').first().setInputFiles({ name: 'report.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('report.png')).toBeVisible();
  await page.getByRole('button', { name: 'حفظ في تقاريري' }).click();
  await expect(page.getByText('تم الحفظ في تقاريري.')).toBeVisible();
  await expect(page.getByRole('group', { name: 'تصفية التقارير' })).toBeVisible();
  await page.getByRole('button', { name: 'ملفات PDF' }).click();
  await expect(page.getByText('لا توجد تقارير PDF محفوظة.')).toBeVisible();
  await page.getByRole('button', { name: 'الصور' }).click();
  await page.getByRole('button', { name: 'حذف التقرير' }).click();
  await expect(page.getByRole('button', { name: 'تأكيد الحذف' })).toBeVisible();
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await latinWords(page, '.reports-panel')).toEqual([]);
  expect(await missingInside(page, '.reports-panel')).toEqual([]);
  await page.getByRole('button', { name: 'إلغاء', exact: true }).click();

  // OCR review of the saved image: Arabic chrome around the extracted fields
  await page.getByRole('link', { name: 'مراجعة باستخدام OCR' }).click();
  await expect(page.getByRole('heading', { name: 'مراجعة البيانات المستخرجة' })).toBeVisible();
  await expect(page.getByText('هذا التقرير موجود في مكتبتك الخاصة.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'تأكيد القيم والمتابعة' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'لم يتم العثور على قياسات مطابقة' })).toBeVisible({ timeout: 60000 });
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(await missingInside(page, '.assessment-body')).toEqual([]);

  await page.goto('/assessment?lang=en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Clinical Information' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload Medical Report' })).toBeVisible();
  await page.goto('/account?view=reports');
  await expect(page.getByRole('heading', { name: 'Upload a medical report' })).toBeVisible();
});
