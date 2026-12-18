import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE, STORAGE } from './emulators.js';

const authBase = AUTH;
const project = 'demo-medlink';
const actionApi = authBase + '/identitytoolkit.googleapis.com/v1/accounts';
const password = 'SyntheticDemo8!';
const measurements = [
  'Resting systolic blood pressure: 132 mmHg',
  'Total cholesterol: 210 mg/dL',
  'Maximum heart rate achieved: 154 bpm',
];

function pdfDocument(objects) {
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset;
  });
  const xref = pdf.length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n'
    + offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(pdf);
}

function syntheticReport(pages = [measurements]) {
  const pagesList = pages.map((_lines, index) => `${4 + index * 2} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pagesList}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...pages.flatMap((lines, index) => {
      const stream = 'BT /F1 14 Tf 50 740 Td ' + lines.map(line => '(' + line + ') Tj').join(' 0 -22 Td ') + ' ET';
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + index * 2} 0 R >>`,
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      ];
    }),
  ];
  return pdfDocument(objects);
}

// The local demo helpers ("Verify demo account", local password reset) exist only when the page is served from
// 127.0.0.1/localhost. medlink.localhost reaches the same dev server (Chrome resolves *.localhost to loopback),
// but the app does not treat it as loopback, so it shows the production email verification and reset-link flows.
const productionLike = (baseURL, path) => { const url = new URL(path, baseURL); url.hostname = 'medlink.localhost'; return url.href; };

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

test('outside loopback, registration requires the real email verification step (no demo shortcut)', async ({ page, request, baseURL }) => {
  const email = 'qa-verify-' + randomUUID() + '@example.test';
  await page.goto(productionLike(baseURL, '/register'));
  await page.getByLabel('Full name').fill('Synthetic Patient');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#confirm').fill(password);
  await page.locator('button.primary').click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Verify demo account' })).toHaveCount(0);
  await page.getByRole('button', { name: "I've verified my email" }).click();
  // Still unverified: the app says where the link is and stays on this screen.
  await expect(page.getByRole('status')).toHaveText('Check the emulator terminal for the verification link.');
  await expect(page.getByRole('heading', { name: 'Personal Information' })).toHaveCount(0);
  const code = await useActionCode(request, email, 'VERIFY_EMAIL');
  expect((await request.post(actionApi + ':update?key=demo-key', { data: { oobCode: code } })).ok()).toBeTruthy();
  await page.getByRole('button', { name: "I've verified my email" }).click();
  await expect(page.getByRole('heading', { name: 'Personal Information' })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('patient journey, profile and assessment saves, search, report removal and ownership', async ({ page, request }) => {
  const email = 'qa-' + randomUUID() + '@example.test';
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Synthetic Patient');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#confirm').fill(password);
  await page.locator('button.primary').click();
  await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible();
  // Loopback emulator demo: one click applies the emulator's own verification code. The production path
  // (email link, then "I've verified my email") is covered by the medlink.localhost test below.
  await expect(page.getByRole('button', { name: "I've verified my email" })).toHaveCount(0);
  await page.getByRole('button', { name: 'Verify demo account' }).click();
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
  await expect(page.getByRole('radio', { checked: true, name: /^(A|B|AB|O)[+−]$/ })).toHaveCount(0);
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.locator('input[name=blood-rh][value="+"]').check();
  await page.getByRole('button', { name: 'Choose an answer' }).click();
  await expect(page.getByText('Choose an answer about medical conditions to continue.')).toBeVisible();
  await page.getByRole('radio', { name: 'No known conditions' }).check();
  await save.click();
  await expect(page.getByRole('heading', { name: 'Allergies', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Choose an answer' }).click();
  await expect(page.getByText('Choose Yes or No to continue.')).toBeVisible();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByRole('combobox', { name: 'Allergy Type' }).click();
  await page.getByRole('option', { name: 'Food', exact: true }).click();
  await page.getByLabel('Allergy Name').fill('Synthetic allergy');
  await page.getByRole('radio', { name: 'Mild', exact: true }).check();
  await page.getByRole('button', { name: 'Add another allergy' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await save.click();
  await expect(page.getByRole('heading', { name: 'Medications', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await save.click();
  const reportInput = page.locator('input[type=file]').first();
  await reportInput.setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('invalid') });
  const saveReport = page.getByRole('button', { name: 'Save to My Reports' });
  await saveReport.click();
  await expect(page.getByText(/Choose a valid PDF/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel upload' }).click();
  await expect(saveReport).toHaveCount(0);
  await reportInput.setInputFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: syntheticReport() });
  await expect(page.getByText('Saved to My Reports.')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No reports yet' })).toBeVisible();
  await saveReport.click();
  await expect(page.getByText('Saved to My Reports.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Review with OCR' }).click();
  await expect(page.getByText(/Page 1 · Maximum heart rate achieved/)).toBeVisible();
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete report', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('synthetic.pdf', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete report', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm deletion' }).click();
  await expect(page.getByText('Report deleted.')).toBeVisible();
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
  await expect(page.getByRole('radio', { name: 'A', exact: true })).toBeChecked();
  await expect(page.locator('input[name=blood-rh][value="+"]')).toBeChecked();
  await page.getByRole('radio', { name: 'O', exact: true }).check();
  await page.locator('input[name=blood-rh][value="+"]').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Blood Type O+' })).toBeVisible();
  await page.getByRole('link', { name: 'Continue assessment' }).click();
  await page.getByRole('button', { name: 'Load sample values' }).click();
  await page.getByRole('button', { name: 'Review values' }).click();
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByRole('img', { name: /Separate Cleveland validation accuracy/ })).toBeVisible();
  await expect(page.getByText('Informational assessment only. This is not a diagnosis.')).toBeVisible();
  await page.getByRole('button', { name: 'Save assessment' }).click();
  await expect(page.getByText('Assessment saved.')).toBeVisible();
  await page.goto('/account');
  // The Home card shows the saved pattern and "Research result" as separate chips (reference score-card layout).
  await expect(page.locator('.assessment-chips li').filter({ hasText: /^Disease-(absent|present) pattern$/ })).toBeVisible();
  await expect(page.locator('.assessment-chips li').filter({ hasText: /^Research result$/ })).toBeVisible();
  await expect(page.getByText('Informational assessment only. This is not a diagnosis.')).toBeVisible();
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
  const documentUrl = FIRESTORE + '/v1/projects/' + project + '/databases/(default)/documents/patients/' + localId;
  expect((await request.get(documentUrl)).status()).toBe(403);
  const headers = { Authorization: 'Bearer ' + verifiedStranger.idToken };
  expect((await request.get(documentUrl, { headers })).status()).toBe(403);
  expect((await request.patch(documentUrl, { headers, data: { fields: { position: { integerValue: '0' } } } })).status()).toBe(403);
  const storage = STORAGE + '/v0/b/demo-medlink.appspot.com/o';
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
  // Measurement fields are announced by their visible clinical labels, not their unit placeholders.
  for (const name of ['Age', 'Resting systolic blood pressure', 'Total cholesterol', 'Maximum heart rate achieved']) {
    await expect(page.getByRole('textbox', { name, exact: true })).toBeVisible();
  }
  for (const unit of ['years', 'mmHg', 'mg/dL', 'bpm']) {
    await expect(page.getByRole('textbox', { name: unit, exact: true })).toHaveCount(0);
  }
  for (const [width, height] of [[1440, 900], [874, 402], [402, 874], [320, 720]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from('age,trestbps,chol,thalach,sex,cp\n54,132,210,154,1,3'),
  });
  await expect(page.getByText('Imported CSV · thalach')).toBeVisible();
  // The optional coded columns select the matching options.
  await expect(page.getByRole('radio', { name: 'Male', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Non-anginal pain' })).toBeChecked();
  await page.getByRole('button', { name: 'Confirm values and continue' }).click();
  // At phone width (the loop above ends at 320px) confirmed values open the measurement review first.
  await expect(page.getByRole('region', { name: 'Review measurements' })).toBeVisible();
  await page.getByRole('button', { name: 'Review all values' }).click();
  await page.route('**/api/assessment', route => route.fulfill({ status: 503, json: { error: 'The assessment service is unavailable.' } }));
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByText('The assessment service is unavailable.')).toBeVisible();
  await page.unroute('**/api/assessment');
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  await expect(page.getByRole('img', { name: /Separate Cleveland validation accuracy/ })).toBeVisible();
  const response = await request.post('/api/assessment', { data: { age: 23, trestbps: 132, chol: 210, thalach: 154, sex: 1, cp: 3 } });
  expect(response.status()).toBe(422);
  const uncoded = await request.post('/api/assessment', { data: { age: 54, trestbps: 132, chol: 210, thalach: 154, sex: 2, cp: 3 } });
  expect(uncoded.status()).toBe(400);
});

test('password reset by email link outside loopback (synthetic emulator mailbox)', async ({ page, request, baseURL }) => {
  const email = 'qa-reset-' + randomUUID() + '@example.test';
  expect((await request.post(actionApi + ':signUp?key=demo-key', { data: { email, password } })).ok()).toBeTruthy();
  await page.goto(productionLike(baseURL, '/login'));
  await page.getByRole('link', { name: 'Forgot password?' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible();
  await expect(page.locator('input[type=password]')).toHaveCount(0);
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

test('local demo reset sets a new password directly, validates it and signs in', async ({ page, request }) => {
  const email = 'qa-demo-reset-' + randomUUID() + '@example.test';
  expect((await request.post(actionApi + ':signUp?key=demo-key', { data: { email, password } })).ok()).toBeTruthy();
  await page.goto('/forgot-password');
  await expect(page.getByRole('button', { name: 'Send reset link' })).toHaveCount(0);
  await page.getByLabel('Email', { exact: true }).fill(email);
  // Too short: the browser blocks the submit (minlength 8), as on registration.
  await page.getByLabel('New password', { exact: true }).fill('short1!');
  await page.getByLabel('Confirm password', { exact: true }).fill('short1!');
  await page.getByRole('button', { name: 'Reset password and log in' }).click();
  expect(await page.locator('#password').evaluate(input => input.validity.tooShort)).toBe(true);
  await expect(page).toHaveURL(/\/forgot-password$/);
  // Long enough but no symbol: the app's own rule explains what is missing.
  await page.getByLabel('New password', { exact: true }).fill('longpassword1');
  await page.getByLabel('Confirm password', { exact: true }).fill('longpassword1');
  await page.getByRole('button', { name: 'Reset password and log in' }).click();
  await expect(page.getByRole('status')).toHaveText('Check the password requirements and confirm both passwords match.');
  const newPassword = 'UpdatedDemo9!';
  await page.getByLabel('New password', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirm password', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Show new password' }).click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Reset password and log in' }).click();
  await expect(page).toHaveURL(/\/account$/);
  // The old password no longer works; the new one does.
  expect((await request.post(actionApi + ':signInWithPassword?key=demo-key', { data: { email, password } })).ok()).toBeFalsy();
  expect((await request.post(actionApi + ':signInWithPassword?key=demo-key', { data: { email, password: newPassword } })).ok()).toBeTruthy();
});

test('an unknown address gets a clear local reset error and no account is created', async ({ page, request }) => {
  const email = 'qa-nobody-' + randomUUID() + '@example.test';
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('New password', { exact: true }).fill('UpdatedDemo9!');
  await page.getByLabel('Confirm password', { exact: true }).fill('UpdatedDemo9!');
  await page.getByRole('button', { name: 'Reset password and log in' }).click();
  await expect(page.getByRole('status')).not.toBeEmpty();
  await expect(page).toHaveURL(/\/forgot-password$/);
  expect((await request.post(actionApi + ':signInWithPassword?key=demo-key', { data: { email, password: 'UpdatedDemo9!' } })).ok()).toBeFalsy();
});

test('optional report save preserves OCR review and supports reopening before setup completes', async ({ page, request }, testInfo) => {
  const email = 'reports-' + randomUUID() + '@example.test';
  const created = await (await request.post(actionApi + ':signUp?key=demo-key', {
    data: { email, password, returnSecureToken: true },
  })).json();
  expect((await request.post(actionApi + ':sendOobCode?key=demo-key', {
    data: { requestType: 'VERIFY_EMAIL', idToken: created.idToken },
  })).ok()).toBeTruthy();
  const code = await useActionCode(request, email, 'VERIFY_EMAIL');
  expect((await request.post(actionApi + ':update?key=demo-key', { data: { oobCode: code } })).ok()).toBeTruthy();
  const session = await signInToken(request, email);

  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.locator('button.primary').click();
  await expect(page.getByRole('heading', { name: 'Personal Information' })).toBeVisible();
  await page.goto('/assessment');
  await page.getByRole('button', { name: 'Load sample values' }).click();
  const reportInput = page.locator('input[type=file]');
  const report = { name: 'review.pdf', mimeType: 'application/pdf',
    buffer: syntheticReport([measurements, ['Total cholesterol: 220 mg/dL']]) };
  await reportInput.setInputFiles(report);

  await expect(page.getByRole('heading', { name: 'Review Extracted Data' })).toBeVisible();
  await expect(page.getByText(/Conflicting values/)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Report page 1 of 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('img', { name: 'Report page 2 of 2' })).toBeVisible();
  const zoom = page.getByRole('button', { name: 'Zoom report' });
  await zoom.click();
  await expect(zoom).toHaveAttribute('aria-pressed', 'true');
  await zoom.click();
  for (const width of [320, 402, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width !== 320) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(`ocr-review-${width}.png`) });
    }
  }
  const assessmentRequests = [];
  page.on('request', request => { if (request.url().endsWith('/api/assessment')) assessmentRequests.push(request); });
  const storageUrl = STORAGE + '/v0/b/demo-medlink.appspot.com/o';
  const prefix = 'patients/' + session.localId + '/reports/';
  const listing = storageUrl + '?prefix=' + encodeURIComponent(prefix) + '&delimiter=%2F';
  const headers = { Authorization: 'Bearer ' + session.idToken };
  expect((await (await request.get(listing, { headers })).json()).items ?? []).toHaveLength(0);
  await page.getByRole('button', {name:'Edit manually'}).click();
  await expect(page.getByRole('textbox', { name: /Total cholesterol/ })).toHaveValue('210');
  await reportInput.setInputFiles(report);
  const cholesterol = page.getByRole('textbox', { name: /Total cholesterol/ });
  await expect(cholesterol).toHaveValue('');
  await cholesterol.fill('215');
  const uploadRoute = '**/v0/b/demo-medlink.appspot.com/o?**';
  await page.route(uploadRoute, async route => {
    if (route.request().method() !== 'POST') return route.continue();
    const written = await route.fetch();
    expect(written.ok()).toBeTruthy();
    await route.fulfill({ status: 403, json: { error: { message: 'Synthetic lost acknowledgment' } } });
  });
  await page.getByRole('button', { name: 'Save to My Reports' }).click();
  await expect(page.getByText('Could not save the report. Try again.')).toBeVisible();
  await page.unroute(uploadRoute);
  await page.getByRole('button', { name: 'Save to My Reports' }).click();
  await expect(page.getByText('Saved to My Reports.', { exact: true })).toBeVisible();
  await expect(cholesterol).toHaveValue('215');
  await expect(page.getByRole('button', { name: 'Save to My Reports' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Confirm values and continue' }).click();
  await expect(page.getByText('215 mg/dL')).toBeVisible();
  expect(assessmentRequests).toHaveLength(0);

  const stored = (await (await request.get(listing, { headers })).json()).items;
  expect(stored).toHaveLength(1);
  const attachment = storageUrl + '/' + encodeURIComponent(stored[0].name) + '?alt=media';
  expect((await request.get(attachment)).status()).toBe(403);
  const otherEmail = 'other-report-owner-' + randomUUID() + '@example.test';
  const other = await (await request.post(actionApi + ':signUp?key=demo-key', {
    data: { email: otherEmail, password, returnSecureToken: true },
  })).json();
  expect((await request.post(actionApi + ':sendOobCode?key=demo-key', {
    data: { requestType: 'VERIFY_EMAIL', idToken: other.idToken },
  })).ok()).toBeTruthy();
  const otherCode = await useActionCode(request, otherEmail, 'VERIFY_EMAIL');
  expect((await request.post(actionApi + ':update?key=demo-key', { data: { oobCode: otherCode } })).ok()).toBeTruthy();
  const otherSession = await signInToken(request, otherEmail);
  expect((await request.get(attachment, { headers: { Authorization: 'Bearer ' + otherSession.idToken } })).status()).toBe(403);
  await page.goto('/account?view=reports');
  await expect(page.getByText('review.pdf', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('review.pdf', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 402, height: 874 });
  await page.screenshot({ path: testInfo.outputPath('my-reports-mobile.png') });
  await page.getByRole('link', { name: 'Review with OCR' }).click();
  await expect(page.getByText(/This report is in your private library/)).toBeVisible();
  await page.getByRole('link', { name: 'Open My Reports' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Personal Information' })).toBeVisible();
});

test('review displays an image report and a scanned PDF with OCR candidates', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/assessment');
  const raster = await page.evaluate(lines => {
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 320;
    const context = canvas.getContext('2d');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'black';
    context.font = '32px Arial';
    lines.forEach((line, index) => context.fillText(line, 44, 75 + index * 70));
    return {
      jpeg: canvas.toDataURL('image/jpeg', 0.95).split(',')[1],
      png: canvas.toDataURL('image/png').split(',')[1],
    };
  }, measurements);

  const fileInput = page.locator('input[type=file]');
  await fileInput.setInputFiles({ name: 'scan.png', mimeType: 'image/png', buffer: Buffer.from(raster.png, 'base64') });
  await expect(page.getByRole('img', { name: 'Uploaded report' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /Total cholesterol/ })).toHaveValue('210', { timeout: 35000 });
  await expect(page.getByRole('textbox', { name: /Age/ })).toHaveValue('');

  await expect(page.getByRole('textbox', { name: /Resting systolic blood pressure/ })).toHaveValue('132');
  await expect(page.getByRole('textbox', { name: /Maximum heart rate achieved/ })).toHaveValue('154');
  const bytes = Buffer.from(raster.jpeg, 'base64').toString('hex') + '>';
  const content = 'q 1000 0 0 320 0 0 cm /Scan Do Q';
  const pdf = pdfDocument([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1000 320] /Resources << /XObject << /Scan 4 0 R >> >> /Contents 5 0 R >>',
    `<< /Type /XObject /Subtype /Image /Width 1000 /Height 320 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${bytes.length} >>\nstream\n${bytes}\nendstream`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ]);
  await fileInput.setInputFiles({ name: 'scanned.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByRole('img', { name: 'Report page 1 of 1' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /Resting systolic blood pressure/ })).toHaveValue('132', { timeout: 35000 });
  await expect(page.getByRole('textbox', { name: /Total cholesterol/ })).toHaveValue('210');
  await expect(page.getByRole('textbox', { name: /Maximum heart rate achieved/ })).toHaveValue('154');
  await expect(page.getByRole('textbox', { name: /Age/ })).toHaveValue('');
  await expect(page.getByText(/Page 1 · Resting systolic blood pressure/)).toBeVisible();
});

test('report import fills labeled age and lab results without using reference ranges', async ({ page }) => {
  await page.goto('/assessment');
  const age = page.getByRole('textbox', { name: /^Age/ });
  const cholesterol = page.getByRole('textbox', { name: /Total cholesterol/ });
  const pressure = page.getByRole('textbox', { name: /Resting systolic blood pressure/ });
  const exerciseRate = page.getByRole('textbox', { name: /Maximum heart rate achieved/ });
  const file = page.locator('input[type=file]');
  await age.fill('30');
  await file.setInputFiles({
    name: 'synthetic-lipid-panel.pdf', mimeType: 'application/pdf',
    buffer: syntheticReport([[
      'Age / Sex: 41 Years / Male',
      'CHOLESTEROL, TOTAL 164 <200 mg/dL',
      'Non-HDL cholesterol 190 mg/dL',
      'Resting heart rate: 65 bpm',
    ]]),
  });
  await expect(age).toHaveValue('41');
  await expect(page.getByText(/Page 1 · Age \/ Sex: 41/)).toBeVisible();
  await expect(cholesterol).toHaveValue('164');
  await expect(pressure).toHaveValue('');
  await expect(exerciseRate).toHaveValue('');
  await page.getByRole('button', { name: 'Edit manually' }).click();
  await expect(age).toHaveValue('30');

  await file.setInputFiles({
    name: 'synthetic-reference-only.pdf', mimeType: 'application/pdf',
    buffer: syntheticReport([[
      'Total Cholesterol <200 mg/dL',
      'LDL Cholesterol 115 mg/dL',
      'Total Cholesterol',
      'Triglycerides 218 mg/dL',
    ]]),
  });
  await expect(page.getByText('No matching measurements found. Enter measured values manually.')).toBeVisible();
  await expect(cholesterol).toHaveValue('');
});

test('assessment accepts keyboard edits and preserves partial measurements outside model eligibility', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto('/assessment');
  const age = page.getByRole('textbox', { name: 'Age', exact: true });
  const pressure = page.getByRole('textbox', { name: 'Resting systolic blood pressure' });
  const exerciseRate = page.getByRole('textbox', { name: 'Maximum heart rate achieved' });
  await expect(age).toHaveAttribute('inputmode', 'numeric');
  await expect(age).toHaveCSS('padding-left', '24px');
  await expect(age).toHaveCSS('padding-right', '24px');
  await expect(pressure).toHaveAttribute('inputmode', 'decimal');
  await age.pressSequentially('23');
  await age.pressSequentially('abc');
  await expect(age).toHaveValue('23');

  let resumePdf;
  const pdfReady = new Promise(resolve => { resumePdf = resolve; });
  await page.route(/pdf\.worker\.min\.mjs/, async route => {
    await pdfReady;
    await route.continue();
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'synthetic-clinical-report.pdf', mimeType: 'application/pdf',
    buffer: syntheticReport([['Age: 41 Years', 'Resting systolic blood pressure: 132 mmHg', 'Total Cholesterol 218 mg/dL', 'Resting heart rate: 65 bpm']]),
  });
  await expect(page.getByText('Reading report…')).toBeVisible();
  await expect(pressure).toHaveCSS('padding-left', '24px');
  await expect(pressure).toHaveCSS('padding-right', '24px');
  await pressure.click();
  await page.keyboard.insertText('120 mmHg');
  await expect(pressure).toHaveValue('');
  await page.keyboard.insertText('١٢٠٫٥');
  await expect(pressure).toHaveValue('١٢٠٫٥');
  resumePdf();
  await expect(age).toHaveValue('41');
  await expect(pressure).toHaveValue('١٢٠٫٥');
  await age.clear();
  await age.pressSequentially('23.5');
  await expect(exerciseRate).toHaveValue('');
  const confirm = page.getByRole('button', { name: 'Confirm values and continue' });
  await confirm.click();
  await expect(age).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toHaveText('Enter age in whole years.');
  await age.clear();
  await age.pressSequentially('23');
  await confirm.click();
  // Phone width: the measurement review comes first and keeps the partial values; then the full review.
  const metrics = page.getByRole('region', { name: 'Review measurements' });
  await expect(metrics.getByRole('button', { name: /^Age 23 years/ })).toBeVisible();
  await metrics.getByRole('button', { name: 'Review all values' }).click();

  const review = page.locator('.assessment-result');
  await expect(review.getByText('23 years', { exact: true })).toBeVisible();
  await expect(review.getByText('120.5 mmHg')).toBeVisible();
  await expect(review.getByText('218 mg/dL')).toBeVisible();
  await expect(review.getByText('Not entered')).toHaveCount(3); // exercise rate, sex, chest pain type
  await expect(review.getByText('Age: 23 years is outside this demo’s data range (29–77 years).', { exact: true })).toBeVisible();
  const run = review.getByRole('button', { name: 'Run demo assessment' });
  await expect(run).toBeDisabled();

  await age.fill('41');
  await page.getByRole('button', { name: 'Review values' }).click();
  await metrics.getByRole('button', { name: 'Review all values' }).click();
  await expect(review.getByText('The current demo needs all six inputs to run.')).toBeVisible();
  await expect(run).toBeDisabled();
  await exerciseRate.pressSequentially('154');
  await page.getByRole('button', { name: 'Review values' }).click();
  await metrics.getByRole('button', { name: 'Review all values' }).click();
  await expect(review.getByText('Still needed: Sex, Chest pain type.')).toBeVisible();
  await expect(run).toBeDisabled();
  await page.getByRole('radio', { name: 'Female' }).check();
  await page.getByRole('radio', { name: 'Atypical angina' }).check();
  await page.getByRole('button', { name: 'Review values' }).click();
  await metrics.getByRole('button', { name: 'Review all values' }).click();
  await expect(review.getByText('Atypical angina', { exact: true })).toBeVisible();
  await expect(run).toBeEnabled();
  await page.getByText('How to measure blood pressure').click();
  await expect(page.getByText(/Take two readings one minute apart/)).toBeVisible();
  await page.getByRole('button', { name: 'I don’t have a blood pressure reading' }).click();
  await expect(pressure).toHaveValue('');
  await page.getByRole('button', { name: 'Review values' }).click();
  await metrics.getByRole('button', { name: 'Review all values' }).click();
  await expect(review.getByText('Still needed: Resting systolic blood pressure.')).toBeVisible();
  await expect(run).toBeDisabled();
});

test('mobile login keeps the session through setup when browser storage is blocked', async ({ page, request }) => {
  const email = 'qa-session-' + randomUUID() + '@example.test';
  const headers = { Authorization: 'Bearer owner' };
  const { localId } = await (await request.post(actionApi + ':signUp?key=demo-key', {
    data: { email, password, returnSecureToken: true },
  })).json();
  expect(localId).toBeTruthy();
  try {
    const verified = await request.post(actionApi + ':update?key=demo-key', {
      headers, data: { localId, emailVerified: true },
    });
    expect(verified.ok()).toBeTruthy();
    await page.setViewportSize({ width: 402, height: 682 });
    await page.addInitScript(() => {
      for (const key of ['indexedDB', 'localStorage', 'sessionStorage']) {
        Object.defineProperty(window, key, { get() { throw new DOMException('Blocked', 'SecurityError'); } });
      }
    });
    await page.goto('/login');
    await page.fill('#email', email);
    await page.fill('#password', password);
    await page.click('button.primary');
    await expect(page).toHaveURL(/\/account$/);
    await page.getByPlaceholder('Enter your full name').fill('Test Patient');
    await page.getByText('Male', { exact: true }).click();
    await page.getByRole('button', { name: 'Save & Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Emergency Contacts' })).toBeVisible();
  } finally {
    await request.delete(FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents/patients/' + localId, { headers });
    await request.post(actionApi + ':delete?key=demo-key', { headers, data: { localId } });
  }
});

test('OCR worker failure offers manual recovery without leaking diagnostics or guessing', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class { constructor() { throw new Error('Synthetic worker diagnostic'); } };
  });
  await page.goto('/assessment');
  const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
  await page.locator('input[type=file]').setInputFiles({
    name: 'blank.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  });
  await expect(page.getByText('Could not read this report. Enter measured values manually.')).toBeVisible();
  await expect(page.getByText(/Synthetic worker diagnostic/)).toHaveCount(0);
  const cholesterol = page.getByRole('textbox', { name: /Total cholesterol/ });
  await expect(cholesterol).toHaveValue('');
  await cholesterol.fill('185');
  await expect(cholesterol).toHaveValue('185');
});

test('synthetic OCR benchmark across typography and contrast', async ({ page }) => {
  test.setTimeout(150000);
  await page.goto('/assessment');
  for (const [font, ink, bp, chol, rate] of [
    ['30px Arial', '#222', 124, 189, 145],
    ['bold 34px Arial', '#555', 138, 236, 168],
    ['32px Georgia', '#333', 116, 204, 152],
  ]) {
    const image = await page.evaluate(({font, ink, lines}) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1100;
      canvas.height = 340;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 1100, 340);
      ctx.fillStyle = ink;
      ctx.font = font;
      lines.forEach((line, index) => ctx.fillText(line, 32, 60 + index * 63));
      return canvas.toDataURL().split(',')[1];
    }, {font, ink, lines: [`Resting BP: ${bp} mmHg`, `Total cholesterol: ${chol} mg/dL`,
      `Peak exercise heart rate: ${rate} bpm`, 'LDL cholesterol: 112 mg/dL', 'Resting pulse: 65 bpm']});
    await page.locator('input[type=file]').setInputFiles({
      name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64'),
    });
    await expect(page.locator('.report-scan')).toHaveCount(0, { timeout: 65000 });
    for (const [name, value] of [[/Resting systolic blood pressure/, bp], [/Total cholesterol/, chol],
      [/Maximum heart rate achieved/, rate], [/Age/, '']]) {
      await expect(page.getByRole('textbox', { name }), font).toHaveValue(String(value));
    }
    await page.getByRole('button', {name:'Edit manually'}).click();
  }
});
