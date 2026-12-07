import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const preview = process.env.MEDLINK_PAGES_QA_URL;
const emulator = 'http://127.0.0.1:9099';
const auth = emulator + '/identitytoolkit.googleapis.com/v1/accounts:';
const codes = emulator + '/emulator/v1/projects/demo-medlink/oobCodes';

test.skip(!preview, 'Run with the Pages preview and the Auth emulator.');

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
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await button('Log in').click();
  await expect(heading('Personal Information')).toBeVisible();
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
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('contacts-mobile.png') });
  await page.reload();
  await expect(heading('Emergency Contacts')).toBeVisible();
  await page.getByLabel('Full Name', { exact: true }).fill('Sample Contact');
  await page.getByLabel('Phone number').fill('2025550100');
  await page.getByLabel('Relationship').selectOption('Friend');
  await save.click();
  await button('Select blood type').click();
  await button('A+').click();
  await save.click();
  await button('No').click();
  await save.click();
  await button('No').click();
  await save.click();
  await button('Continue without file').click();
  await button('No').click();
  await save.click();
  await save.click();
  await button('Open Dashboard').click();
  await expect(heading('Good morning, Sample')).toBeVisible();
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
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('profile-desktop.png') });
  await page.setViewportSize({ width: 402, height: 874 });
  await expect(page.getByRole('navigation', { name: 'MedLink' }).getByRole('button', { name: 'Profile' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(402);
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('profile-mobile.png') });
  await button('Settings').click();
  await expect(heading('My Account')).toBeVisible();
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('settings-mobile.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(heading('My Account')).toBeVisible();
  await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('settings-desktop.png') });
  await page.getByLabel('Full name').fill('Updated Sample');
  await button('Save changes').click();
  await expect(heading('Good morning, Updated')).toBeVisible();
  await page.locator('.dashboard-account summary').click();
  await button('Log out').click();
  await expect(heading('Welcome back')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('medlink-preview-draft'))).toBeNull();
  expect(jsErrors).toEqual([]);
  expect(failedImages).toEqual([]);
});
