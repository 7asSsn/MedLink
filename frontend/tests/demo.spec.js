import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const authBase = 'http://127.0.0.1:9099';
const project = 'demo-medlink';
const actionApi = authBase + '/identitytoolkit.googleapis.com/v1/accounts';
const password = 'SyntheticDemo8!';
function syntheticReport() {
  const stream = 'BT /F1 12 Tf 50 740 Td (Resting systolic blood pressure: 132 mmHg) Tj 0 -22 Td (Total cholesterol: 210 mg/dL) Tj 0 -22 Td (Maximum heart rate achieved: 154 bpm) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += (i + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset;
  });
  const xref = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(pdf);
}

async function signInToken(request, email) {
  const response = await request.post(actionApi + ':signInWithPassword?key=demo-key', {
    data: { email, password, returnSecureToken: true },
  });
  expect(response.ok()).toBeTruthy();
  return response.json();
}

async function useActionCode(request, email, kind) {
  const endpoint = authBase + '/emulator/v1/projects/' + project + '/oobCodes';
  let code;
  await expect.poll(async () => {
    const body = await (await request.get(endpoint)).json();
    code = body.oobCodes.find(item => item.email === email && item.requestType === kind);
    return Boolean(code);
  }).toBe(true);
  return code.oobCode;
}

test('patient journey, profile and assessment saves, search, report removal and ownership', async ({ page, request }) => {
  const email = 'qa-' + randomUUID() + '@example.test';
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Synthetic Patient');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#confirm').fill(password);
  await page.locator('button.primary').click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  await page.getByRole('button', { name: "I've verified my email" }).click();
  await expect(page.getByText(/then try again/)).toBeVisible();
  const code = await useActionCode(request, email, 'VERIFY_EMAIL');
  expect((await request.post(actionApi + ':update?key=demo-key', { data: { oobCode: code } })).ok()).toBeTruthy();
  await page.getByRole('button', { name: "I've verified my email" }).click();
  await expect(page.getByRole('heading', { name: 'Personal Information' })).toBeVisible();
  const save = page.getByRole('button', { name: 'Save & Continue', exact: true });
  await page.getByLabel('Address').fill('Synthetic address');
  await save.click();
  await expect(page.getByRole('heading', { name: 'Emergency Contacts' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Emergency Contacts' })).toBeVisible();
  await page.getByLabel('Full Name').fill('Synthetic Contact');
  await page.getByLabel('Country', { exact: true }).selectOption('US');
  await page.getByLabel('Phone number').fill('2025550100');
  await page.getByLabel('Relationship').selectOption('Friend');
  await page.getByRole('button', { name: 'Add secondary contact' }).click();
  await page.getByRole('button', { name: 'Remove secondary contact' }).click();
  await save.click();
  await page.getByRole('button', { name: 'Select blood type', exact: true }).click();
  await page.getByRole('button', { name: 'A+', exact: true }).click();
  await save.click();
  await expect(page.getByRole('heading', { name: 'Allergies', exact: true })).toBeVisible();
  await save.click();
  await expect(page.getByText('Choose Yes or No to continue.')).toBeVisible();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByRole('combobox', { name: 'Allergy Type' }).click();
  await page.getByRole('option', { name: 'Food', exact: true }).click();
  await page.getByLabel('Allergy Name').fill('Synthetic allergy');
  await page.getByLabel('Severity').selectOption('Mild');
  await page.getByRole('button', { name: 'Add another allergy' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await save.click();
  await expect(page.getByRole('heading', { name: 'Medications', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await save.click();
  const reportInput = page.locator('input[type=file]').first();
  await reportInput.setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('invalid') });
  await expect(page.getByText(/Choose a valid PDF/)).toBeVisible();
  await reportInput.setInputFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: syntheticReport() });
  await expect(page.getByText('Report uploaded.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Review with OCR' }).click();
  await expect(page.getByText(/Page 1 · Maximum heart rate achieved/)).toBeVisible();
  await page.getByRole('link', { name: '← Back', exact: true }).click();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await expect(page.getByText('Report removed.')).toBeVisible();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Surgical History' })).toBeVisible();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await save.click();
  await expect(page.getByRole('heading', { name: 'Note for Responders' })).toBeVisible();
  await save.click();
  await page.getByRole('button', { name: 'Open Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Synthetic' })).toBeVisible();
  await page.getByRole('searchbox').fill('unmatched');
  await expect(page.getByText('No matching sections.')).toBeVisible();
  await page.getByRole('searchbox').fill('blood');
  await page.getByRole('button', { name: 'Blood Type A+' }).click();
  await page.getByRole('button', { name: 'A+', exact: true }).click();
  await page.getByRole('button', { name: 'O+', exact: true }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Blood Type O+' })).toBeVisible();
  await page.getByRole('link', { name: 'Continue assessment' }).click();
  await page.getByRole('button', { name: 'Load sample values' }).click();
  await page.getByRole('button', { name: 'Review values' }).click();
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByText(/Cleveland holdout accuracy/)).toBeVisible();
  await page.getByRole('button', { name: 'Save assessment' }).click();
  await expect(page.getByText('Assessment saved.')).toBeVisible();
  await page.goto('/account');
  await expect(page.getByText(/Research result:/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove saved assessment' }).click();
  await expect(page.getByText('Not assessed yet', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Not assessed yet', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Medical Reports', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Medical Reports', exact: true })).toBeVisible();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Full name').fill('Updated Synthetic Patient');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Updated' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('Full name')).toHaveValue('Updated Synthetic Patient');
  const { localId } = await signInToken(request, email);
  const strangerEmail = 'qa-other-' + randomUUID() + '@example.test';
  const stranger = await (await request.post(actionApi + ':signUp?key=demo-key', {
    data: { email: strangerEmail, password, returnSecureToken: true },
  })).json();
  const strangerVerification = await request.post(actionApi + ':sendOobCode?key=demo-key', {
    data: { requestType: 'VERIFY_EMAIL', idToken: stranger.idToken },
  });
  expect(strangerVerification.ok()).toBeTruthy();
  const strangerCode = await useActionCode(request, strangerEmail, 'VERIFY_EMAIL');
  expect((await request.post(actionApi + ':update?key=demo-key', { data: { oobCode: strangerCode } })).ok()).toBeTruthy();
  const verifiedStranger = await signInToken(request, strangerEmail);
  const documentUrl = 'http://127.0.0.1:8080/v1/projects/' + project + '/databases/(default)/documents/patients/' + localId;
  expect((await request.get(documentUrl)).status()).toBe(403);
  const headers = { Authorization: 'Bearer ' + verifiedStranger.idToken };
  expect((await request.get(documentUrl, { headers })).status()).toBe(403);
  expect((await request.patch(documentUrl, { headers, data: { fields: { position: { integerValue: '0' } } } })).status()).toBe(403);
  const storage = 'http://127.0.0.1:9199/v0/b/demo-medlink.appspot.com/o';
  const prefix = 'patients/' + localId + '/reports/';
  const listing = storage + '?prefix=' + encodeURIComponent(prefix) + '&delimiter=%2F';
  expect((await request.get(listing)).status()).toBe(403);
  expect((await request.get(listing, { headers })).status()).toBe(403);
  await page.getByRole('button', { name: 'Security', exact: true }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/);
});

test('assessment input, file review, failed request and responsive layout', async ({ page, request }) => {
  await page.goto('/assessment');
  for (const [width, height] of [[1440, 900], [874, 402], [402, 874], [320, 720]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from('age,trestbps,chol,thalach\n54,132,210,154'),
  });
  await expect(page.getByText('Imported CSV · thalach')).toBeVisible();
  await page.getByRole('button', { name: 'Review values' }).click();
  await page.route('**/api/assessment', route => route.fulfill({ status: 503, json: { error: 'The assessment service is unavailable.' } }));
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByText('The assessment service is unavailable.')).toBeVisible();
  await page.unroute('**/api/assessment');
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByText(/Cleveland holdout accuracy/)).toBeVisible();
  const response = await request.post('/api/assessment', { data: { age: 23, trestbps: 132, chol: 210, thalach: 154 } });
  expect(response.status()).toBe(400);
});

test('password reset with a synthetic emulator mailbox', async ({ page, request }) => {
  const email = 'qa-reset-' + randomUUID() + '@example.test';
  expect((await request.post(actionApi + ':signUp?key=demo-key', { data: { email, password } })).ok()).toBeTruthy();
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/check your inbox/)).toBeVisible();
  const code = await useActionCode(request, email, 'PASSWORD_RESET');
  const newPassword = 'UpdatedDemo9!';
  expect((await request.post(actionApi + ':resetPassword?key=demo-key', { data: { oobCode: code, newPassword } })).ok()).toBeTruthy();
  await page.getByRole('link', { name: 'Back to log in' }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await page.locator('button.primary').click();
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  await page.locator('#password').fill(newPassword);
  await page.locator('button.primary').click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { name: /Verify your email|Personal Information/ })).toBeVisible();
});
