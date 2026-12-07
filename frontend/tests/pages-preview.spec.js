import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const preview = process.env.MEDLINK_PAGES_QA_URL;
const emulator = 'http://127.0.0.1:9099';
const auth = emulator + '/identitytoolkit.googleapis.com/v1/accounts:';
const codes = emulator + '/emulator/v1/projects/demo-medlink/oobCodes';

test.skip(!preview, 'Run with the Pages preview and the Auth emulator.');

async function checkLayout(page, screen) {
  const viewport = page.viewportSize();
  for (const width of [320, 402, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 874 : 900 });
    const layout = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const clipped = [...document.querySelectorAll('main input:not([type=file]), main textarea, main select, main button, main a')]
        .filter(element => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && (rect.left < -1 || rect.right > width + 1);
        })
        .map(element => element.getAttribute('aria-label') || element.textContent.trim() || element.getAttribute('type'));
      return { overflow: document.documentElement.scrollWidth - width, clipped };
    });
    expect(layout, screen + ' at ' + width + 'px').toEqual({ overflow: 0, clipped: [] });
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
  await checkLayout(page, 'Login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(heading('Create your account')).toBeVisible();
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
  await button('Select blood type').click();
  await button('A+').click();
  await save.click();
  await expect(heading('Allergies')).toBeVisible();
  await checkLayout(page, 'Allergies');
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
  await button('A+').click();
  await button('O+').click();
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
  await page.getByRole('link', { name: '← Back', exact: true }).click();
  await expect(heading('Good morning, Updated')).toBeVisible();
  await page.locator('.dashboard-account summary').click();
  await button('Log out').click();
  await expect(heading('Welcome back')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('medlink-preview-draft'))).toBeNull();
  expect(jsErrors).toEqual([]);
  expect(failedImages).toEqual([]);
});
