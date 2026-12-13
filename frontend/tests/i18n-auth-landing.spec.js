import { test, expect } from '@playwright/test';

const routes = [
  { path: '/', heading: /معلوماتك للطوارئ/, name: 'landing' },
  { path: '/login', heading: 'مرحبًا بعودتك', mobile: 'تسجيل الدخول', name: 'login' },
  { path: '/register', heading: 'أنشئ حسابك', mobile: 'إنشاء حساب', name: 'register' },
  { path: '/forgot-password', heading: 'إعادة تعيين كلمة المرور', name: 'forgot' },
];
const allowed = /MedLink|NFC|QR|AI|Firebase|BodyParts3D|CC Attribution 4\.0 International|English|example\.com|gmail\.com|outlook\.com|icloud\.com|yahoo\.com|[A-Za-z0-9+]{1,3}$|8f92|\/p\//;

const arabic = page => page.addInitScript(() => localStorage.setItem('medlink-language', 'ar'));
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const latinWords = page => page.evaluate(() => {
  const found = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!el || el.closest('script,style,noscript,[hidden]') || !node.textContent.trim()) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    for (const word of node.textContent.match(/[A-Za-z][A-Za-z0-9.@+\-/…]*/g) ?? []) found.add(word);
  }
  return [...found];
});

for (const route of routes) {
  test(`${route.name} renders fully in Arabic, RTL and without overflow`, async ({ page }) => {
    await arabic(page);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route.path);
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(width <= 720 ? route.mobile ?? route.heading : route.heading);
      await expect.poll(() => overflow(page)).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const stray = (await latinWords(page)).filter(word => !allowed.test(word));
    expect(stray).toEqual([]);
    expect(await page.evaluate(() => [...window.__medlinkMissingArabic])).toEqual([]);
  });
}

test('auth documents set a translated title', async ({ page }) => {
  await arabic(page);
  await page.goto('/login');
  await expect(page).toHaveTitle('MedLink | وصول المريض');
  await page.goto('/');
  await expect(page).toHaveTitle('MedLink | الملف الطبي للطوارئ');
});

test('login keeps English unchanged and the switch toggles language and persists', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome backSign In');
  const before = await page.getByRole('button', { name: /Log in|Sign In/ }).first().boundingBox();
  const toggle = page.getByRole('button', { name: 'العربية' });
  await expect(toggle).toBeVisible();
  const size = await toggle.boundingBox();
  expect(size.width).toBeGreaterThanOrEqual(44);
  expect(size.height).toBeGreaterThanOrEqual(44);
  await page.getByLabel('Email', { exact: true }).fill('a@example.test');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('مرحبًا بعودتك');
  await expect(page.getByLabel('البريد الإلكتروني', { exact: true })).toHaveValue('a@example.test'); // typed value survives the switch
  await expect(page.getByLabel('البريد الإلكتروني', { exact: true })).toHaveAttribute('dir', 'ltr');
  await page.goto('/register');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your accountSign Up');
  await page.goto('/login');
  const after = await page.getByRole('button', { name: /Log in|Sign In/ }).first().boundingBox();
  expect(after).toEqual(before);
});

test('Arabic validation, password toggle and email suggestions are localised', async ({ page }) => {
  await arabic(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/register');
  await expect(page.getByText('ثمانية أحرف على الأقل، مع رقم ورمز')).toBeVisible();
  const eye = page.getByRole('button', { name: 'إظهار كلمة المرور', exact: true });
  await eye.click();
  await expect(page.getByRole('button', { name: 'إخفاء كلمة المرور', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('الاسم الكامل').fill('Synthetic Patient');
  await page.getByLabel('البريد الإلكتروني', { exact: true }).fill('arabic@gma');
  await expect(page.getByRole('group', { name: 'اقتراحات نطاق البريد الإلكتروني' })).toBeVisible();
  await page.getByLabel('البريد الإلكتروني', { exact: true }).fill('arabic@example.test');
  await page.locator('#password').fill('abc12345');
  await page.locator('#confirm').fill('abc12345');
  await page.getByRole('button', { name: /إنشاء حساب/ }).first().click();
  await expect(page.getByRole('status')).toHaveText('راجع متطلبات كلمة المرور وتأكد من تطابق كلمتي المرور.');
  // Switching language re-translates the stored message.
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('status')).toHaveText('Check the password requirements and confirm both passwords match.');
});

test('Arabic login surfaces a translated Firebase error', async ({ page }) => {
  await arabic(page);
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني', { exact: true }).fill('nobody@example.test');
  await page.locator('#password').fill('wrong-password-1!');
  await page.getByRole('button', { name: /تسجيل الدخول/ }).first().click();
  await expect(page.getByRole('status')).toHaveText('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
});

test('landing language link keeps a shareable URL and switches without reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('link', { name: 'العربية' }).click();
  await expect(page).toHaveURL(/\?lang=ar$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).toHaveTitle('MedLink | الملف الطبي للطوارئ');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveTitle('MedLink | Emergency medical profile');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});
