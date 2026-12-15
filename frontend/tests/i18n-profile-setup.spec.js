// Arabic / RTL coverage for the profile setup and edit workflow (emulator-backed app, synthetic accounts only).
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticProfile8!';

const encode = value => {
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (value && typeof value === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)])) } };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (typeof value === 'boolean') return { booleanValue: value };
  return { stringValue: String(value) };
};

async function makeAccount(request, position, values = { name: 'Synthetic Patient' }) {
  const email = `i18n-setup-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: encode(position), values: encode(values) } } });
  expect(seeded.ok()).toBeTruthy();
  return email;
}

// Sign in through the English login form, then open the account in the requested language.
async function signIn(page, email, lang = 'ar') {
  await page.goto('/login?lang=en');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await page.waitForURL(url => !url.pathname.includes('/login'));
  await page.goto(`/account?lang=${lang}`);
}

// Reads the saved patient document back through the emulator REST API (owner token) so a test can prove that
// choices made in the Arabic UI are stored as the English canonical values, never as Arabic display labels.
async function storedValues(request, email) {
  const { idToken, localId } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const response = await request.get(`${documents}/patients/${localId}`, { headers: { Authorization: `Bearer ${idToken}` } });
  expect(response.ok()).toBeTruthy();
  return JSON.stringify((await response.json()).fields?.values ?? {});
}
const arabicLetters = /[\u0600-\u06FF]/;

const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const missing = page => page.evaluate(() => [...window.__medlinkMissingArabic]);
const allowed = /^(English|MedLink|NFC|QR|PDF|OCR|AI|JPG|PNG|MB|mg|RxNorm|Wikidata|INN|WHO|Firebase|Firestore|Synthetic|Patient|Contact|dust|condition|peanut|AB)$/;
async function latinWords(page) {
  const text = await page.locator('main').first().innerText();
  // Option text inside selects (country names) is rendered by Intl in Arabic; any remaining Latin word is flagged.
  return [...new Set(text.match(/[A-Za-z]{2,}/g) ?? [])].filter(word => !allowed.test(word));
}
async function expectRtl(page) {
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
}
async function expectNoOverflow(page) {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const extra = await overflow(page);
    const culprits = extra > 0 ? await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > window.innerWidth + 1 || el.getBoundingClientRect().left < -1).slice(0, 6).map(el => el.tagName + '.' + el.className)) : [];
    expect(extra, `overflow at ${width}: ${culprits.join(' | ')}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('Arabic setup: personal information, contacts and validation', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const email = await makeAccount(request, 0);
  await signIn(page, email);
  await expect(page.getByRole('heading', { name: 'المعلومات الشخصية' })).toBeVisible();
  await expectRtl(page);
  await expect(page.getByRole('button', { name: 'حفظ ومتابعة' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'تسجيل الخروج' }).first()).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'تقدّم إعداد الملف الطبي' })).toBeVisible();
  await expect(page.getByText('الجنس')).toBeVisible();
  await expect(page.getByRole('button', { name: 'ذكر' })).toBeVisible();
  expect(await latinWords(page)).toEqual([]);
  await expectNoOverflow(page);
  expect(await missing(page)).toEqual([]);

  await page.getByRole('button', { name: 'أنثى' }).click();
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();
  await expect(page.getByRole('heading', { name: 'جهات اتصال الطوارئ' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /جهة الاتصال الأساسية/ })).toBeVisible();
  // Phone and prefix stay left-to-right inside the Arabic form.
  await expect(page.locator('.contact-phone-input').first()).toHaveAttribute('dir', 'ltr');
  await page.getByRole('button', { name: 'إضافة جهة اتصال ثانوية' }).click();
  await expect(page.getByRole('button', { name: 'إزالة جهة الاتصال الثانوية' })).toBeVisible();
  await page.getByRole('button', { name: 'إزالة جهة الاتصال الثانوية' }).dispatchEvent('click');
  await expect(page.getByRole('button', { name: 'إضافة جهة اتصال ثانوية' })).toBeVisible();
  await page.getByLabel('الاسم الكامل').fill('Synthetic Contact');
  await page.getByLabel('رقم الهاتف').fill('123');
  await page.getByLabel('صلة القرابة').selectOption('Parent');
  await expect(page.getByLabel('صلة القرابة')).toHaveValue('Parent');
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'أدخل رقم هاتف صالحًا' })).toBeVisible();
  expect(await latinWords(page)).toEqual([]);
  await expectNoOverflow(page);
  expect(await missing(page)).toEqual([]);

  await page.getByLabel('رقم الهاتف').fill('1001234567');
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();
  await expect(page.getByRole('heading', { name: 'فصيلة الدم والأمراض المزمنة' })).toBeVisible();
  const saved = await storedValues(request, email);
  expect(saved).toContain('"Female"');
  expect(saved).toContain('"Parent"');
  expect(saved).not.toMatch(arabicLetters);
});

test('Arabic setup: blood type, conditions, allergies and medications', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const email = await makeAccount(request, 2);
  await signIn(page, email);
  await expect(page.getByRole('heading', { name: 'فصيلة الدم والأمراض المزمنة' })).toBeVisible();
  await expectRtl(page);
  await expect(page.getByRole('radio', { name: 'A', exact: true })).toBeVisible();
  await expect(page.getByText('لا أعرف')).toBeVisible();
  await page.getByRole('radio', { name: 'O', exact: true }).check();
  await page.locator('input[name=blood-rh][value="−"]').check();
  await expect(page.getByRole('button', { name: 'مسح الاختيار' })).toBeVisible();

  // Validation: no answer, then Yes without a selection, then Other without text.
  await page.getByRole('button', { name: 'اختر إجابة' }).click();
  await expect(page.getByRole('alert')).toContainText('اختر إجابة عن الأمراض المزمنة للمتابعة.');
  await page.getByRole('radio', { name: 'نعم' }).check();
  await expect(page.getByRole('button', { name: 'داء السكري' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'الربو' })).toBeVisible();
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();
  await expect(page.getByRole('alert')).toContainText('اختر مرضًا واحدًا على الأقل');
  await page.getByRole('button', { name: 'أخرى' }).click();
  await page.getByLabel('مرض آخر').fill('Synthetic condition');
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();
  await expect(page.getByRole('alert')).toContainText('اضغط «إضافة» لإدراج');
  await page.getByLabel('مرض آخر').fill('Asthma');
  await page.getByRole('button', { name: 'إضافة', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('موجود في القائمة أعلاه');
  await page.getByLabel('مرض آخر').fill('Synthetic condition');
  await page.getByRole('button', { name: 'إضافة', exact: true }).click();
  await expect(page.getByRole('list', { name: 'الأمراض المضافة' })).toBeVisible();
  await page.getByRole('button', { name: 'الربو' }).click();
  expect(await latinWords(page)).toEqual([]);
  await expectNoOverflow(page);
  expect(await missing(page)).toEqual([]);
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();

  // Allergies
  await expect(page.getByRole('heading', { name: 'الحساسية', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'اختر إجابة' })).toBeVisible();
  await page.getByRole('button', { name: 'نعم', exact: true }).click();
  await expect(page.getByText('الحساسية 1')).toBeVisible();
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click(); // required type shows the menu error
  await expect(page.getByRole('alert')).toContainText('اختر نوع الحساسية.');
  await page.getByRole('combobox', { name: 'نوع الحساسية' }).click();
  await expect(page.getByRole('option', { name: 'دواء' })).toBeVisible();
  await page.getByRole('option', { name: 'غذاء' }).click();
  await page.getByLabel('اسم مسبب الحساسية').fill('Synthetic peanut');
  await page.getByRole('radio', { name: 'شديدة', exact: true }).check();
  await expect(page.getByRole('radio', { name: 'شديدة' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'شديدة' })).toHaveValue('Severe');
  await expectNoOverflow(page);
  expect(await missing(page)).toEqual([]);
  await page.getByRole('button', { name: 'حفظ ومتابعة' }).click();

  // Medications: names stay as typed, the helper text is Arabic.
  await expect(page.getByRole('heading', { name: 'الأدوية', exact: true })).toBeVisible();
  const saved = await storedValues(request, email);
  for (const canonical of ['"Asthma"', '"Food"', '"Severe"', '"Yes"']) expect(saved).toContain(canonical);
  expect(saved).toMatch(/"O[−-]"/);
  expect(saved).not.toMatch(arabicLetters);
  await page.getByRole('button', { name: 'نعم', exact: true }).click();
  const medication = page.getByRole('combobox', { name: 'اسم الدواء' });
  await medication.fill('paracetamol');
  await expect(page.getByRole('listbox', { name: 'اقتراحات الأدوية' })).toBeVisible();
  await expect(page.getByRole('option').first()).toContainText(/paracetamol/i);
  await expect(page.getByRole('option').last()).toContainText('استخدام');
  await medication.fill('zzzzqqq');
  await expect(page.getByText('لا توجد نتيجة مطابقة في الدليل')).toBeVisible();
  await expect(page.getByText('ابحث بالاسم العلمي')).toBeVisible();
  await expectNoOverflow(page);
  expect(await missing(page)).toEqual([]);
});

test('Arabic completed profile: allergy manager add, edit, remove, undo', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const email = await makeAccount(request, 9, {
    name: 'Synthetic Patient', allergiesAnswer: 'Yes', blood: 'A+', conditionsAnswer: 'No', medicationsAnswer: 'No',
    allergies: [{ name: 'Synthetic dust', type: 'Environmental', severity: 'Mild' }],
  });
  await signIn(page, email);
  await page.goto('/account?view=profile&lang=ar');
  await expectRtl(page);
  await page.getByRole('button', { name: /الحساسية/ }).first().click();
  await expect(page.getByRole('heading', { name: 'حساسيتك (1)' })).toBeVisible();
  await expect(page.getByText('حافظ على تحديث معلومات الحساسية')).toBeVisible();
  await expect(page.getByText('خفيفة', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'رجوع', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'حفظ التغييرات' })).toBeVisible();
  await page.getByRole('button', { name: 'تعديل Synthetic dust' }).click();
  await expect(page.getByRole('button', { name: 'تم التعديل' })).toBeVisible();
  await page.getByRole('button', { name: 'تم التعديل' }).click();
  await page.getByRole('button', { name: 'إزالة Synthetic dust' }).click();
  await expect(page.getByText(/هل تريد إزالة/)).toBeVisible();
  expect(await missing(page)).toEqual([]);
  await page.getByRole('button', { name: 'إلغاء' }).click();
  await page.getByRole('button', { name: 'إزالة Synthetic dust' }).click();
  await page.getByRole('button', { name: 'إزالة الحساسية' }).click();
  await expect(page.getByRole('button', { name: 'التراجع عن الإزالة' })).toBeVisible();
  await expect(page.getByText('لا توجد حساسية معروفة', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: 'التراجع عن الإزالة' }).click();
  await expect(page.getByRole('heading', { name: 'حساسيتك (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'إضافة حساسية' }).click();
  await expect(page.getByRole('combobox', { name: 'نوع الحساسية' })).toBeVisible();
  await expectNoOverflow(page);
  expect(await missing(page)).toEqual([]);
});

test('Arabic review step and the profile photo editor', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, await makeAccount(request, 6));
  await expect(page.getByRole('heading', { name: 'السجل الجراحي' })).toBeVisible();
  await expect(page.getByText('هل أجريت عملية جراحية؟')).toBeVisible();
  await expect(page.getByRole('button', { name: 'رجوع', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /←/ })).toHaveCount(0);
  await expectRtl(page);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(await missing(page)).toEqual([]);
});

test('Arabic profile photo editor dialog', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request, 9));
  await page.goto('/account?view=settings&lang=ar');
  await page.getByRole('button', { name: 'تعديل الصورة' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'الصورة الشخصية' })).toBeVisible();
  await expect(dialog.getByText('أنت وحدك ترى صورتك')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'اختيار صورة' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'إغلاق' })).toBeVisible();
  await page.locator('[data-testid="photo-input"]').setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not a photo') });
  await expect(dialog.getByRole('alert')).toContainText('اختر صورة بصيغة JPG أو PNG.');
  expect(await missing(page)).toEqual([]);
});

test('English stays unchanged: headings, plain Back label and left-to-right layout', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, await makeAccount(request, 3), 'en');
  await expect(page.getByRole('heading', { name: 'Allergies', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  const back = page.locator('.workflow-controls').getByRole('button', { name: 'Back', exact: true });
  await expect(back).toBeVisible();
  await expect(back).toHaveText('Back');
  await expect(page.getByRole('button', { name: 'Choose an answer' })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test('setup preferences keep blood choices and unfinished custom text', async ({ page, request }) => {
  await signIn(page, await makeAccount(request, 2), 'en');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.locator('input[name=blood-rh][value="+"]').check();
  await page.getByRole('radio', { name: 'Yes', exact: true }).check();
  await page.getByRole('button', { name: 'Other', exact: true }).click();
  const field = page.locator('.other-conditions input');
  await field.fill('Synthetic condition');
  await page.locator('.setup-tools button').first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const theme = page.locator('.setup-tools button').last();
  const before = await theme.getAttribute('aria-pressed');
  await theme.click();
  await expect(theme).not.toHaveAttribute('aria-pressed', before);
  await expect(field).toHaveValue('Synthetic condition');
  await expect(page.getByRole('radio', { name: 'A', exact: true })).toBeChecked();
  await expect(page.locator('input[name=blood-rh][value="+"]')).toBeChecked();
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
});
