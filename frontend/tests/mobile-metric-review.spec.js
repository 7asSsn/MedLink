import { test, expect } from '@playwright/test';

for (const language of ['ar', 'en']) {
  test('Mobile review preserves values and validates edits in ' + language, async ({ page }) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.addInitScript(lang => localStorage.setItem('medlink-language', lang), language);
    await page.goto('/assessment');
    await page.locator('.assessment-sample-hold').click();
    await page.locator('form .workflow-actions .assessment-primary').first().click();
    const review = page.locator('.metric-review');
    await expect(review).toBeVisible();
    const options = review.locator('.metric-options button');
    const original = await options.locator('bdi').allTextContents();
    await options.nth(2).click();
    const edit = review.locator('.metric-toolbar button').last();
    await edit.click();
    const input = review.getByRole('textbox');
    await input.fill('9999');
    await review.locator('form button.assessment-primary').click();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await review.locator('.metric-toolbar button').first().click();
    await expect(options.locator('bdi')).toHaveText(original);
    await edit.click();
    await input.fill(language === 'ar' ? '١٨٢' : '182');
    await review.getByRole('slider').press('ArrowRight');
    await expect(input).toHaveValue('183');
    await review.locator('form button.assessment-primary').click();
    original[2] = '183';
    await expect(options.locator('bdi')).toHaveText(original);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await review.locator('button.assessment-primary').click();
    await expect(page.locator('.assessment-result-values')).toContainText('183');
  });
}
