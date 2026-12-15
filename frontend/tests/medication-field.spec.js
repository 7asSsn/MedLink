// Medication autocomplete in the browser (emulator-backed app, synthetic data). Real: UI, saved profile, route-abort.
// Simulated: unavailable catalog (aborted request), emergency mapping (pure module, no publishing).
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticProfile8!';
const catalogUrl = /\/catalog\/medications\.v1\.json/;
const str = stringValue => ({ stringValue });

async function owner(request) {
  const email = `med-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const headers = { Authorization: `Bearer ${idToken}` };
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers, data: { fields: {
    position: { integerValue: '4' }, values: { mapValue: { fields: { name: str('Synthetic Patient'), allergiesAnswer: str('No') } } } } } });
  expect(seeded.ok()).toBeTruthy();
  return { email, uid, headers };
}

async function open(page, request, { yes = true } = {}) {
  const user = await owner(request);
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Medications', exact: true })).toBeVisible();
  if (yes) await page.getByRole('button', { name: 'Yes', exact: true }).click();
  return user;
}
const name = page => page.getByRole('combobox', { name: 'Medication Name' });
const options = page => page.getByRole('option');

test('catalog is not requested before focus, then loads once and shows attribution from the index', async ({ page, request }) => {
  const requested = [];
  page.on('request', r => { if (catalogUrl.test(r.url())) requested.push(r.url()); });
  await open(page, request);
  await page.waitForTimeout(400);
  expect(requested).toHaveLength(0);
  await name(page).first().focus();
  await expect(page.getByText('Medication names from RxNorm (U.S. NLM) and Wikidata')).toBeVisible();
  expect(requested).toHaveLength(1);
  await page.getByText('Medication names from RxNorm (U.S. NLM) and Wikidata').click();
  await expect(page.getByText(/courtesy of the U\.S\. National Library of Medicine/)).toBeVisible();
  await expect(page.getByText(/P2275/)).toBeVisible();
});

test('paracetamol and acetaminophen suggest the same ingredient; keyboard selection never happens automatically', async ({ page, request }) => {
  await open(page, request);
  const box = name(page);
  await box.fill('acetaminophen');
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await expect(options(page).first()).toContainText(/paracetamol/i);
  await expect(options(page).first()).toContainText('US: acetaminophen');
  await expect(box).not.toHaveAttribute('aria-activedescendant', /.+/);
  await expect(box).toHaveValue('acetaminophen');
  await box.press('Enter'); // no active option: nothing is chosen
  await expect(box).toHaveValue('acetaminophen');
  await box.fill('paracetamol');
  await expect(options(page).first()).toContainText(/paracetamol/i);
  await expect(page.getByRole('listbox')).toHaveAttribute('aria-busy', 'false');
  await box.press('ArrowDown');
  const first = await options(page).first().getAttribute('id');
  await expect(box).toHaveAttribute('aria-activedescendant', first);
  await box.press('ArrowUp'); // wraps to the as-typed option
  await expect(options(page).last()).toHaveAttribute('aria-selected', 'true');
  await expect(options(page).last()).toContainText('as typed');
  await box.press('Escape');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toHaveValue('paracetamol');
  await box.press('ArrowDown');
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(box).toHaveValue(/^paracetamol/);
});

test('typo, Arabic query and unverified Arabic labelling', async ({ page, request }) => {
  await open(page, request);
  const box = name(page);
  await box.fill('amoxicilin');
  await expect(options(page).first()).toContainText(/amoxicillin/i);
  await box.fill('باراسيتامول');
  const arabic = options(page).first();
  await expect(arabic).toContainText('باراسيتامول');
  await expect(arabic).toContainText(/paracetamol/i);
  await expect(arabic.locator('bdi[lang="ar"]')).toHaveAttribute('dir', 'auto');
  await expect(page.getByRole('listbox')).toContainText(/Arabic name unverified|Arabic INN via Wikidata|WHO INN via Wikidata/);
});

test('as-typed text is saved verbatim, restored after reload, and holds no catalog link', async ({ page, request }) => {
  const user = await open(page, request);
  await name(page).fill('My own remedy 5%');
  await expect(options(page).last()).toContainText('Use “My own remedy 5%” as typed');
  await options(page).last().click();
  await expect(name(page)).toHaveValue('My own remedy 5%');
  await page.getByLabel('Dosage').fill('1 spoon');
  await page.getByLabel('Time / Schedule').fill('Morning');
  await page.getByRole('button', { name: 'Save & Continue', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
  const doc = await (await request.get(`${documents}/patients/${user.uid}`, { headers: user.headers })).json();
  const saved = doc.fields.values.mapValue.fields.medications.arrayValue.values[0].mapValue.fields;
  expect(saved.name.stringValue).toBe('My own remedy 5%');
  expect(saved.rxcui).toBeUndefined();
  await page.reload();
  await page.locator('.workflow-controls').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(name(page)).toHaveValue('My own remedy 5%');
});

test('selecting a product fills a short editable name, leaves dose and schedule empty, and editing clears the catalog link', async ({ page, request }) => {
  const user = await open(page, request);
  const box = name(page);
  await box.fill('metformin');
  const product = options(page).filter({ hasText: /\d+ mg/ }).first();
  await expect(product).toContainText(/\d+ mg/);
  await expect(product).not.toContainText(/\bMG\b/);
  await product.click();
  const filled = await box.inputValue();
  expect(filled.length).toBeLessThanOrEqual(60);
  expect(filled).toMatch(/^metformin /i);
  await expect(page.getByText(/Filled from the catalog/)).toBeVisible();
  await expect(page.getByLabel('Dosage')).toHaveValue('');
  await expect(page.getByLabel('Time / Schedule')).toHaveValue('');
  await expect(page.getByText('Dose you take, as prescribed.')).toBeVisible();
  await page.getByLabel('Dosage').fill('500 mg');
  await page.getByLabel('Time / Schedule').fill('Twice daily');
  await page.getByRole('button', { name: 'Save & Continue', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
  let doc = await (await request.get(`${documents}/patients/${user.uid}`, { headers: user.headers })).json();
  const linked = doc.fields.values.mapValue.fields.medications.arrayValue.values[0].mapValue.fields;
  expect(Number(linked.rxcui.integerValue)).toBeGreaterThan(0);
  expect(linked.catalogSource.stringValue).toBe('RxNorm');
  // Back, edit the text: the link must go.
  await page.locator('.workflow-controls').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByText(/Linked to a catalog entry/)).toBeVisible();
  await name(page).fill(filled + ' (own brand)');
  await expect(page.getByText(/Linked to a catalog entry/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Save & Continue', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
  doc = await (await request.get(`${documents}/patients/${user.uid}`, { headers: user.headers })).json();
  const edited = doc.fields.values.mapValue.fields.medications.arrayValue.values[0].mapValue.fields;
  expect(edited.rxcui).toBeUndefined();
  expect(edited.catalogKind).toBeUndefined();
  expect(edited.name.stringValue).toBe((filled + ' (own brand)').slice(0, 60));
});

test('multiple entries, duplicate warning is advisory, any entry can be removed', async ({ page, request }) => {
  await open(page, request);
  await name(page).first().fill('ibuprofen');
  await name(page).first().press('Escape');
  await page.getByRole('button', { name: 'Add another medication' }).click();
  await name(page).nth(1).fill('Ibuprofen');
  await expect(page.getByText(/looks the same as Medication 1/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save & Continue', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await expect(name(page)).toHaveCount(1);
  await expect(page.getByText(/looks the same/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear' })).toBeVisible();
});

test('catalog unavailable falls back to plain typing (simulated by aborting the request)', async ({ page, request }) => {
  await page.route(catalogUrl, route => route.abort());
  await open(page, request);
  await name(page).focus();
  await expect(page.getByText('Medication catalog unavailable — type the name.')).toBeVisible();
  await name(page).fill('Typed without catalog');
  await expect(name(page)).toHaveValue('Typed without catalog');
  await page.getByLabel('Dosage').fill('1');
  await page.getByLabel('Time / Schedule').fill('Daily');
  await page.getByRole('button', { name: 'Save & Continue', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
});

test('published emergency profile keeps only name, dose and schedule (real mapping module, no publishing)', async ({ page }) => {
  await page.goto('/login');
  const emergency = await page.evaluate(async () => (await import('/src/emergency-mapping.js')).mapProfileToEmergency({ medicationsAnswer: 'Yes', medications: [
    { name: 'paracetamol 500 mg', dose: '500 mg', schedule: 'Daily', rxcui: 161, catalogSource: 'RxNorm', catalogKind: 'ingredient' }] }));
  expect(JSON.stringify(emergency)).not.toMatch(/rxcui|catalogSource|catalogKind|161/);
  expect(JSON.stringify(emergency)).toContain('paracetamol 500 mg');
});

test('no horizontal overflow at 320, 402, 768, 1024, 1440 with suggestions open', async ({ page, request }) => {
  await open(page, request);
  await name(page).fill('metformin');
  await expect(options(page).first()).toBeVisible();
  for (const width of [320, 402, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `width ${width}`).toBeLessThanOrEqual(width);
  }
});

test('brand queries do not suggest unrelated drugs and the help text says so', async ({ page, request }) => {
  await open(page, request);
  await expect(page.getByText(/Brand names aren't in the catalog yet/)).toBeVisible();
  for (const brand of ['panadol', 'xanax', 'valium']) {
    await name(page).fill(brand);
    await expect(options(page)).toHaveCount(1);
    await expect(options(page).first()).toContainText(`Use “${brand}” as typed`);
    await expect(page.getByText('No catalog match. You can use what you typed.')).toBeVisible();
  }
  await name(page).fill('nexium');
  for (const o of await options(page).all()) if (!(await o.innerText()).includes('as typed')) await expect(o).toContainText('Not an exact match — check spelling');
});

test('products of one ingredient show the INN with the US name, units are readable, INN rows say WHO INN', async ({ page, request }) => {
  await open(page, request);
  await name(page).fill('acetaminophen 500');
  const row = options(page).filter({ hasText: '500 mg' }).first();
  await expect(row).toContainText('paracetamol');
  await expect(row).toContainText('US: acetaminophen');
  await expect(row).toContainText('RxNorm · INN name via Wikidata');
  await row.click();
  await expect(name(page)).toHaveValue(/^paracetamol 500 mg /);
});

test('long product names are rebuilt from ingredients, or shortened at whole words with omitted ingredients named', async ({ page, request }) => {
  await open(page, request);
  await name(page).fill('chlorpheniramine codeine pseudoephedrine');
  await options(page).filter({ hasText: 'pseudoephedrine hydrochloride' }).first().click();
  await expect(name(page)).toHaveValue('chlorpheniramine / codeine / pseudoephedrine'); // all three ingredients kept
  await expect(page.getByText(/Filled from the catalog: chlorpheniramine \/ codeine \/ pseudoephedrine \(RxNorm: chlorpheniramine maleate/)).toBeVisible();
  // Nine ingredients cannot fit: whole-word prefix, and every omitted ingredient is listed.
  await name(page).fill('ascorbic acid biotin folic acid niacinamide pantothenic');
  const row = options(page).filter({ hasText: 'vitamin B12' }).first();
  await expect(row).toBeVisible();
  await row.click();
  const filled = await name(page).inputValue();
  expect(filled.length).toBeLessThanOrEqual(60);
  expect(filled).toMatch(/^ascorbic acid \/ /);
  expect(filled).not.toMatch(/ \/ ?$/);
  const warning = await page.getByText(/^Shortened to fit 60 characters — also contains:/).innerText();
  for (const ingredient of ['vitamin B12', 'thiamine']) expect(filled + warning).toContain(ingredient);
  for (const part of filled.split(' / ')) expect(warning).not.toContain(part + ',');
});

test('fast typing then Enter never selects a stale suggestion; blur keeps typed text', async ({ page, request }) => {
  await open(page, request);
  const box = name(page);
  await box.focus();
  await box.pressSequentially('metformin', { delay: 0 });
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(box).toHaveValue(/^(metformin|metformin .*)$/);
  await box.fill('zzqxkjw');
  await expect(options(page)).toHaveCount(1); // single result: only "as typed", never auto-selected
  await expect(box).not.toHaveAttribute('aria-activedescendant', /.+/);
  await page.getByLabel('Dosage').click();
  await expect(box).toHaveValue('zzqxkjw');
  await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('Home and End move the highlight; Arabic product rows show Arabic, INN, strength and an unverified label', async ({ page, request }) => {
  await open(page, request);
  const box = name(page);
  await box.fill('باراسيتامول');
  await expect(options(page).nth(1)).toBeVisible();
  const row = options(page).filter({ hasText: /\d+ mg/ }).first();
  await expect(row).toContainText('باراسيتامول');
  await expect(row).toContainText('paracetamol');
  await expect(row).toContainText('Arabic name unverified');
  await expect(row).not.toContainText('Product ·');
  await expect(page.getByRole('listbox')).toHaveAttribute('aria-busy', 'false');
  await box.press('ArrowDown');
  await box.press('End');
  await expect(options(page).last()).toHaveAttribute('aria-selected', 'true');
  await box.press('Home');
  await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
});

test('same catalog entry twice warns by rxcui even when the text was edited', async ({ page, request }) => {
  await open(page, request);
  await name(page).first().fill('metformin');
  await options(page).filter({ hasText: /\d+ mg/ }).first().click();
  await page.getByRole('button', { name: 'Add another medication' }).click();
  await name(page).nth(1).fill('metformin');
  await options(page).filter({ hasText: /\d+ mg/ }).first().click();
  await expect(page.getByText(/looks the same as Medication 1/)).toBeVisible();
  await name(page).nth(1).fill('my metformin');
  await expect(page.getByText(/looks the same/)).toHaveCount(0); // edit removed the link and the text differs
});

test('schedule supports multiple times, cancellation, and free text', async ({page, request}) => {
  await open(page, request);
  const schedule = page.getByLabel('Time / Schedule');
  await page.getByRole('button', {name:'Morning', exact:true}).click();
  for (const time of ['14:30', '20:15']) {
    await page.getByRole('button', {name:/Add time/}).click();
    await page.locator('input[type=time]').fill(time);
    await page.getByRole('button', {name:'Add', exact:true}).click();
  }
  await page.getByRole('button', {name:/Add time/}).click();
  await page.keyboard.press('Escape');
  await expect(schedule).toHaveValue('Morning, 14:30, 20:15');
  await schedule.fill('Custom schedule');
  await expect(schedule).toHaveValue('Custom schedule');
});

test('unit shortcuts preserve amounts and leave free text alone', async ({ page, request }) => {
  await open(page, request);
  const dose = page.getByLabel('Dosage');
  const unit = text => page.getByRole('button', { name: text, exact: true });
  await expect(unit('mg')).toBeDisabled();
  await dose.fill('2.5');
  await unit('mg').click();
  await unit('mL').click();
  await expect(dose).toHaveValue('2.5 mL');
  await dose.fill('custom entry');
  await expect(unit('mL')).toBeDisabled();
  await expect(dose).toHaveValue('custom entry');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.setup-tools button').first().click();
  await dose.or(page.locator('.med-dose input')).fill('٢٫٥');
  await unit('مل').click();
  await expect(page.locator('.med-dose input')).toHaveValue('٢٫٥ مل');
});

test('dose keyboard switches without losing the dose', async ({ page, request }) => {
  await open(page, request);
  const dose = page.getByLabel('Dosage');
  await expect(dose).toHaveAttribute('inputmode', 'decimal');
  await dose.fill('2.5 mL');
  await page.getByRole('button', { name: 'Type text', exact: true }).click();
  await expect(dose).toHaveAttribute('inputmode', 'text');
  await page.getByRole('button', { name: 'Numbers', exact: true }).click();
  await expect(dose).toHaveValue('2.5 mL');
  await expect(dose).toHaveAttribute('inputmode', 'decimal');
  await page.keyboard.type('3');
  await expect(dose).toHaveValue('3 mL');
});
