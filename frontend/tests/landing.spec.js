import { expect, test } from '@playwright/test';

test('landing page uses the public root and connects the page sections and account routes', async ({ page }, testInfo) => {
  const url = process.env.MEDLINK_PAGES_QA_URL ?? '/';
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Emergency info. One NFC tap away.');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveCSS('color', 'rgb(0, 27, 53)');
  await expect(page.locator('.landing-hero-copy > p')).toHaveCSS('color', 'rgb(1, 58, 103)');
  await expect(heading).toHaveCSS('font-family', '"IBM Plex Sans", "IBM Plex Sans Arabic", sans-serif');
  expect(await heading.evaluate(async element =>
    (await document.fonts.load('700 32px "IBM Plex Sans"', element.textContent)).length)).toBeGreaterThan(0);
  await page.screenshot({ fullPage: true, path: testInfo.outputPath('landing-desktop.png') });
  for (const width of [320, 402, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({ width: 402, height: 874 });
  const menu = page.getByRole('button', { name: 'Main navigation' });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.screenshot({ fullPage: true, path: testInfo.outputPath('landing-mobile.png') });

  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Features' }).click();
  await expect(page).toHaveURL(/#features$/);
  await expect(nav).toBeHidden();
  await menu.click();
  await nav.getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/#privacy$/);
  await page.getByRole('link', { name: 'See how it works' }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await page.getByRole('button', { name: 'View sample' }).click();
  const sample = page.getByRole('dialog', { name: 'Sample emergency profile' });
  await expect(sample).toBeVisible();
  await expect(sample.getByText('Sample Patient')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sample).toBeHidden();
  const brokenImages = await page.locator('.landing img').evaluateAll(images =>
    images.filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src));
  expect(brokenImages).toEqual([]);

  await page.locator('.landing-header').getByRole('link', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/register\/?$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your accountSign Up');
  await page.goto(url);
  await page.getByRole('navigation', { name: 'Account', exact: true }).getByRole('link', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/login\/?$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome backSign In');
});

test('Arabic landing mirrors the layout and keeps navigation and the sample working', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(process.env.MEDLINK_PAGES_QA_URL ?? '/');
  await page.getByRole('link', { name: 'العربية' }).click();
  await expect(page).toHaveURL(/\?lang=ar$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveAccessibleName(/معلوماتك للطوارئ/);
  expect(await title.evaluate(async element => {
    const font = '700 32px "IBM Plex Sans Arabic"';
    const faces = await document.fonts.load(font, element.textContent);
    return faces.length > 0 && getComputedStyle(element).fontFamily.startsWith('"IBM Plex Sans Arabic"')
  })).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('landing-ar-desktop.png') });

  for (const width of [320, 402, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  await page.setViewportSize({ width: 402, height: 874 });
  await page.screenshot({ path: testInfo.outputPath('landing-ar-mobile.png') });
  await page.locator('.landing-menu-toggle').click();
  await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link', { name: 'الخصوصية' }).click();
  await expect(page).toHaveURL(/\?lang=ar#privacy$/);
  await page.getByRole('button', { name: 'عرض مثال' }).click();
  const sample = page.getByRole('dialog', { name: 'مثال لملف طوارئ' });
  await expect(sample.getByText('مريض افتراضي')).toBeVisible();
  await sample.getByRole('button', { name: 'إغلاق' }).click();
  await expect(sample).toBeHidden();

  await page.getByRole('link', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(title).toHaveAccessibleName('Emergency info. One NFC tap away.');
  await page.getByRole('link', { name: 'العربية' }).click();
  await page.locator('.landing-header').getByRole('link', { name: 'إنشاء حساب' }).click();
  await expect(page).toHaveURL(/\/register\/?$/);
  // The chosen language is remembered across routes: Register opens in Arabic, right-to-left.
  await expect(page.getByRole('heading', { level: 1, name: /أنشئ حسابك|إنشاء حساب/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
