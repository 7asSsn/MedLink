import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH } from './emulators.js';

const preview = process.env.MEDLINK_PAGES_QA_URL;
const emulator = AUTH;
const auth = emulator + '/identitytoolkit.googleapis.com/v1/accounts:';
const codes = emulator + '/emulator/v1/projects/demo-medlink/oobCodes';

test.skip(!preview, 'Run with the Pages preview and the Auth emulator.');

async function checkLayout(page, screen) {
  const viewport = page.viewportSize();
  for (const width of [320, 402, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 874 : 900 });
    // The organic search draws its SVG outline after measuring the new width; wait for it (it must appear).
    if (await page.locator('.dashboard-search').isVisible()) {
      await page.waitForFunction(() => document.querySelector('.dashboard-search .glass-shape-line path')?.getAttribute('d'));
    }
    const layout = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const clipped = [...document.querySelectorAll('main input:not([type=file]), main textarea, main select, main button, main a')]
        .filter(element => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && (rect.left < -1 || rect.right > width + 1);
        })
        .map(element => element.getAttribute('aria-label') || element.textContent.trim() || element.getAttribute('type'));
      // Text-entry fields only: sliders (measurement scrubbers) and checkboxes have their own specs.
      const fields = document.querySelectorAll(
        'main input:not([type=file], [type=radio], [type=range], [type=checkbox], [aria-hidden]), main textarea, main select, .selection-trigger',
      );
      // Field style (glass setup, Dec 2026): every visible field on a screen shares one frame and text style, has a
      // visible border, readable text (WCAG AA 4.5:1 against its own fill over the page) and a distinct invalid frame.
      const parse = c => (c.match(/[\d.]+/g) ?? []).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
        .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
      const over = ([r, g, b, a = 1], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
      const page = parse(getComputedStyle(document.body).backgroundColor);
      const base = page.length >= 3 && (page[3] ?? 1) > 0 ? page : [255, 255, 255];
      // Border colours are compared as rendered (blended over white), within 16 levels per channel: a translucent
      // and an opaque border that look the same count as consistent. Width, radius and text colour must match exactly.
      const rendered = colour => over(parse(colour), [255, 255, 255]).map(Math.round);
      const signature = field => {
        const frame = field.closest('.contact-phone-input, .dashboard-search, .profile-toolbar label') ?? field;
        const f = getComputedStyle(frame);
        return { frame, border: rendered(f.borderTopColor), key: [f.borderTopWidth, f.borderTopLeftRadius, getComputedStyle(field).color].join('|') };
      };
      const near = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= 16);
      // The Home search is the approved organic glass shape: its outline is an SVG stroke, not a CSS border. It is
      // checked on its own (visible stroke, readable text) and left out of the CSS-frame comparison.
      const organic = field => field.closest('.dashboard-search')?.querySelector('.glass-shape-line path');
      const visible = [...fields].filter(field => field.getClientRects().length);
      // Read-only fields (for example the account email in Settings) are displays, styled without a frame on
      // purpose; they are checked for readable text only.
      const valid = visible.filter(field => !organic(field) && !field.readOnly && !signature(field).frame.hasAttribute('data-invalid'));
      const reference = valid[0] && signature(valid[0]);
      const inconsistentFields = visible.filter(field => {
        const shape = organic(field);
        if (shape) {
          const p = getComputedStyle(shape), text = over(parse(getComputedStyle(field).color), base);
          const [hi, lo] = [lum(text), lum(base)].sort((a, b) => b - a);
          return p.stroke === 'none' || !(parseFloat(p.strokeWidth) > 0) || (hi + .05) / (lo + .05) < 4.5;
        }
        if (field.readOnly) {
          const f = getComputedStyle(field), fill = over(parse(f.backgroundColor), base), text = over(parse(f.color), fill);
          const [hi, lo] = [lum(text), lum(fill)].sort((a, b) => b - a);
          return (hi + .05) / (lo + .05) < 4.5;
        }
        const { frame, key, border } = signature(field);
        const f = getComputedStyle(frame);
        const fill = over(parse(f.backgroundColor), base);
        const text = over(parse(getComputedStyle(field).color), fill);
        const [hi, lo] = [lum(text), lum(fill)].sort((a, b) => b - a);
        const unreadable = (hi + .05) / (lo + .05) < 4.5;
        if (f.borderTopWidth === '0px' || unreadable) return true;
        return frame.hasAttribute('data-invalid') ? near(border, reference?.border) : key !== reference?.key || !near(border, reference?.border);
      }).map(field => field.id || field.getAttribute('aria-label') || field.className || field.tagName);
      return { overflow: document.documentElement.scrollWidth - width, clipped, inconsistentFields };
    });
    expect(layout, screen + ' at ' + width + 'px').toEqual({ overflow: 0, clipped: [], inconsistentFields: [] });
  }
  await page.setViewportSize(viewport);
}

test('verified accounts open the responsive setup and retain the draft in the tab', async ({ page, request }, testInfo) => {
  const email = 'preview-' + randomUUID() + '@example.test';
  const password = 'SyntheticTest9!';
  const created = await request.post(auth + 'signUp?key=demo-key', {
    data: { email, password, returnSecureToken: true },
  });
  expect(created.ok()).toBeTruthy();
  const { idToken } = await created.json();
  expect((await request.post(auth + 'sendOobCode?key=demo-key', {
    data: { requestType: 'VERIFY_EMAIL', idToken },
  })).ok()).toBeTruthy();
  const { oobCodes } = await (await request.get(codes)).json();
  const { oobCode } = oobCodes.find(code => code.email === email);
  expect((await request.post(auth + 'update?key=demo-key', { data: { oobCode } })).ok()).toBeTruthy();
  const jsErrors = [];
  page.on('pageerror', error => jsErrors.push(error.message));
  const failedImages = [];
  page.on('response', response => {
    if (response.url().includes('/design/') && !response.ok() && response.status() !== 304) failedImages.push(response.url());
  });

  const heading = name => page.getByRole('heading', { name, exact: true });
  const button = name => page.getByRole('button', { name, exact: true });
  const save = button('Save & Continue');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(new URL('login', preview).href);
  await expect(heading('Welcome back')).toBeVisible();
  await expect(heading('Welcome back')).toHaveCSS('text-transform', 'capitalize');
  await expect(heading('Welcome back')).toHaveCSS('color', 'rgb(0, 27, 53)');
  await expect(page.getByText('Log in to manage your medical profile.')).toHaveCSS('color', 'rgb(1, 58, 103)');
  await expect(page.locator('.brand-content h2')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(page.locator('.brand-content h2')).toHaveCSS('text-transform', 'capitalize');
  const loginEmail = page.getByLabel('Email', { exact: true });
  // The brand and "Back to home" links lead back to the landing page and come before the form.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'MedLink home' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(loginEmail).toBeFocused();
  await expect(loginEmail).toHaveCSS('outline-style', 'solid');
  const showPassword = button('Show password');
  expect(await showPassword.evaluate(element => {
    const icon = getComputedStyle(element, '::before');
    return { color: icon.backgroundColor, mask: icon.maskImage };
  })).toEqual({ color: 'rgb(1, 58, 103)', mask: expect.stringContaining('imgIcon5.svg') });
  await showPassword.click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await button('Hide password').click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  for (const width of [320, 402, 721, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('button', { name: /^Sign in with/i })).toHaveCount(0);
  }
  await checkLayout(page, 'Login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(heading('Create your account')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Sign in with/i })).toHaveCount(0);
  await checkLayout(page, 'Register');
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(heading('Reset your password')).toBeVisible();
  await checkLayout(page, 'Password reset');
  await page.getByRole('link', { name: 'Back to log in' }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await button('Log in').click();
  await expect(heading('Personal Information')).toBeVisible();
  await checkLayout(page, 'Personal Information');
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('setup-desktop.png') });
  await page.setViewportSize({ width: 402, height: 874 });
  await expect.poll(async () => (await save.boundingBox())?.y).toBeGreaterThan(780);
  await expect(save).toBeInViewport();
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('setup-mobile.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(402);

  await page.getByLabel('Full Name', { exact: true }).fill('Sample Patient');
  await button('Female').click();
  await page.getByLabel('Address').fill('Sample Street');
  await save.click();
  await expect(heading('Emergency Contacts')).toBeVisible();
  await checkLayout(page, 'Emergency Contacts');
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('contacts-mobile.png') });
  await page.reload();
  await expect(heading('Emergency Contacts')).toBeVisible();
  await page.getByLabel('Full Name', { exact: true }).fill('Sample Contact');
  const primary = page.getByRole('region', { name: 'Primary Contact Required' });
  const secondary = page.getByRole('region', { name: 'Secondary Contact Optional' });
  const primaryNumber = primary.getByLabel('Phone number', { exact: true });
  await expect(primary.getByLabel('Country', { exact: true })).toHaveValue('EG');
  for (const width of [402, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(primary.getByRole('combobox', { name: 'Relationship' })).toHaveCSS('appearance', 'none');
    const select = await primary.getByRole('combobox', { name: 'Relationship' }).evaluate(element => {
      const style = getComputedStyle(element);
      return [parseFloat(style.paddingLeft), parseFloat(style.paddingRight), style.backgroundImage];
    });
    expect(select[0]).toBeGreaterThanOrEqual(12);
    expect(select[1]).toBeGreaterThanOrEqual(select[0] + 16);
    expect(select[2]).toContain('home-ChevronDown.svg');
    await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`contact-${width}.png`) });
  }
  await page.setViewportSize({ width: 402, height: 874 });
  await expect(primary.locator('#phone-prefix')).toHaveText('+20');
  await primaryNumber.fill('12345');
  await primary.getByLabel('Relationship').selectOption('Friend');
  await save.click();
  await expect(primary.getByRole('alert')).toHaveText('Enter a valid phone number for Egypt.');
  await expect(primaryNumber).toBeFocused();
  await primary.getByLabel('Country', { exact: true }).selectOption('US');
  await expect(primary.locator('#phone-prefix')).toHaveText('+1');
  await primaryNumber.fill('(202) 555-0100');
  await primary.getByRole('combobox', { name: 'Relationship' }).selectOption('Other');
  const primaryOther = primary.getByLabel('Specify relationship');
  await expect(primaryOther).toBeVisible();
  await primaryOther.fill('   ');
  await save.click();
  await expect(heading('Emergency Contacts')).toBeVisible();
  await expect(primaryOther).toBeFocused();
  await primaryOther.fill(' Housemate ');
  await button('Add secondary contact').click();
  await secondary.getByLabel('Full Name').fill('Sample Backup');
  await secondary.getByLabel('Country', { exact: true }).selectOption('GB');
  await expect(secondary.locator('#secondPhone-prefix')).toHaveText('+44');
  await secondary.getByLabel('Phone number').fill('020 7946 0000');
  const secondaryRelationship = secondary.getByRole('combobox', { name: 'Relationship' });
  await secondaryRelationship.selectOption('Other');
  await secondary.getByLabel('Specify relationship').fill('Volunteer');
  await secondaryRelationship.selectOption('Friend');
  await expect(secondary.getByLabel('Specify relationship')).toHaveCount(0);
  await secondaryRelationship.selectOption('Other');
  await expect(secondary.getByLabel('Specify relationship')).toHaveValue('');
  await secondary.getByLabel('Specify relationship').fill('Neighbor');
  await checkLayout(page, 'Expanded emergency contacts');
  await save.click();
  const contacts = await page.evaluate(() => JSON.parse(sessionStorage.getItem('medlink-preview-draft')).profile.values);
  expect(contacts).toMatchObject({
    phone: '+12025550100', phoneCountry: 'US', relationship: 'Other', relationshipOther: 'Housemate',
    secondPhone: '+442079460000', secondPhoneCountry: 'GB', secondRelationship: 'Other', secondRelationshipOther: 'Neighbor',
  });
  await page.reload();
  await page.locator('.setup-mobile-header').getByRole('button', { name: 'Back' }).click();
  await expect(primary.getByLabel('Country', { exact: true })).toHaveValue('US');
  await expect(primaryNumber).toHaveValue('2025550100');
  await expect(secondary.getByLabel('Country', { exact: true })).toHaveValue('GB');
  await expect(secondary.getByLabel('Phone number')).toHaveValue('2079460000');
  await expect(primaryOther).toHaveValue('Housemate');
  await expect(secondary.getByLabel('Specify relationship')).toHaveValue('Neighbor');
  await save.click();
  await expect(heading('Blood Type & Conditions')).toBeVisible();
  await checkLayout(page, 'Blood type and conditions');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.locator('input[name=blood-rh][value="+"]').check();
  await page.getByRole('radio', { name: 'No known conditions' }).check();
  await save.click();
  await expect(heading('Allergies')).toBeVisible();
  await checkLayout(page, 'Allergies');
  await button('Yes').click();
  const allergyType = page.getByRole('combobox', { name: 'Allergy Type' });
  await page.getByLabel('Allergy Name').fill('Sample allergy');
  await page.getByRole('radio', { name: 'Mild', exact: true }).check();
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('Select an allergy type.');
  await expect(allergyType).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const allergyOptions = page.getByRole('listbox', { name: 'Allergy Type' });
  await expect(allergyOptions.getByRole('option', { name: 'Insect' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(allergyType).toContainText('Drug');
  await allergyType.click();
  await expect(allergyOptions.getByRole('option', { name: 'Drug', selected: true })).toBeVisible();
  await checkLayout(page, 'Expanded allergy type menu');
  await allergyOptions.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('allergy-type-mobile.png') });
  await page.keyboard.press('Escape');
  await expect(allergyOptions).toBeHidden();
  await button('No').click();
  await save.click();
  await expect(heading('Medications')).toBeVisible();
  await checkLayout(page, 'Medications');
  await button('No').click();
  await save.click();
  await expect(heading('Medical Reports, Labs & Scans')).toBeVisible();
  await checkLayout(page, 'Setup reports');
  await button('Continue without file').click();
  await expect(heading('Surgical History')).toBeVisible();
  await checkLayout(page, 'Surgical history');
  await button('No').click();
  await save.click();
  await expect(heading('Note for Responders')).toBeVisible();
  await checkLayout(page, 'Responder note');
  await save.click();
  await expect(heading('Profile Setup Complete')).toBeVisible();
  await checkLayout(page, 'Setup complete');
  await button('Open Dashboard').click();
  await expect(heading('Good morning, Sample')).toBeVisible();
  await checkLayout(page, 'Dashboard');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(402);
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('home-mobile.png') });
  await page.setViewportSize({ width: 1682, height: 1051 });
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('home-desktop.png') });
  await page.getByRole('searchbox').fill('blood');
  await button('Blood Type A+').click();
  await expect(page.getByRole('radio', { name: 'A', exact: true })).toBeChecked();
  await expect(page.locator('input[name=blood-rh][value="+"]')).toBeChecked();
  await page.getByRole('radio', { name: 'O', exact: true }).check();
  await page.locator('input[name=blood-rh][value="+"]').check();
  await button('Save changes').click();
  await expect(button('Blood Type O+')).toBeVisible();
  await page.reload();
  await expect(button('Blood Type O+')).toBeVisible();
  await button('Medical Profile').click();
  await expect(heading('Medical Profile')).toBeVisible();
  await checkLayout(page, 'Medical Profile');
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('profile-desktop.png') });
  await page.setViewportSize({ width: 402, height: 874 });
  await expect(page.getByRole('navigation', { name: 'MedLink' }).getByRole('button', { name: 'Profile' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(402);
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('profile-mobile.png') });
  await button('Settings').click();
  await expect(heading('My Account')).toBeVisible();
  await checkLayout(page, 'My Account');
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('settings-mobile.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(heading('My Account')).toBeVisible();
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('settings-desktop.png') });
  await page.getByLabel('Full name').fill('Updated Sample');
  await button('Save changes').click();
  await expect(heading('Good morning, Updated')).toBeVisible();
  await button('Medical Reports').click();
  await expect(heading('Medical Reports')).toBeVisible();
  await checkLayout(page, 'Medical Reports');
  await button('Back').click();
  await page.getByRole('link', { name: 'Continue assessment' }).click();
  await expect(heading('Clinical Information')).toBeVisible();
  await checkLayout(page, 'AI Assessment');
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(heading('Good morning, Updated')).toBeVisible();
  await page.locator('.dashboard-account summary').click();
  await button('Log out').click();
  await expect(heading('Welcome back')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('medlink-preview-draft'))).toBeNull();
  expect(jsErrors).toEqual([]);
  expect(failedImages).toEqual([]);
});

test('email entry suggests domains and accepts a custom address', async ({ page }) => {
  await page.goto(new URL('login', preview).href);
  const email = page.getByLabel('Email', { exact: true });
  const suggestions = page.getByRole('group', { name: 'Email domain suggestions' });
  await expect(email).toHaveAttribute('type', 'email');
  await expect(email).toHaveAttribute('inputmode', 'email');
  await expect(email).toHaveAttribute('autocomplete', 'email');
  await email.fill('sample@');
  await expect(suggestions.getByRole('button')).toHaveCount(4);
  await email.fill('sample@out');
  await expect(suggestions.getByRole('button')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(suggestions.getByRole('button', { name: '@outlook.com' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(email).toHaveValue('sample@outlook.com');
  await expect(email).toBeFocused();
  await expect(suggestions).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 874 });
  await page.goto(new URL('register', preview).href);
  await email.fill('sample@');
  await expect(suggestions.getByRole('button')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await suggestions.getByRole('button', { name: '@icloud.com' }).click();
  await expect(email).toHaveValue('sample@icloud.com');

  await page.goto(new URL('forgot-password', preview).href);
  await email.fill('sample@school.example');
  await expect(suggestions).toHaveCount(0);
  expect(await email.evaluate(input => input.validity.valid)).toBe(true);
});

test('Pages report review keeps the document in the browser', async ({ page }) => {
  await page.goto(new URL('assessment', preview).href);
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from('age,trestbps,chol,thalach\n54,132,210,154'),
  });
  await expect(page.getByRole('heading', { name: 'Review Extracted Data' })).toBeVisible();
  await expect(page.getByText(/Saving to My Reports is unavailable here/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save to My Reports' })).toHaveCount(0);
  // A four-column CSV still imports; sex and chest pain type are then chosen on screen.
  await page.getByRole('radio', { name: 'Male', exact: true }).check();
  await page.getByRole('radio', { name: 'Typical angina', exact: true }).check();
  await page.getByRole('button', { name: 'Confirm values and continue' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByText('Model predictions are unavailable in this public preview.')).toBeVisible();
});
