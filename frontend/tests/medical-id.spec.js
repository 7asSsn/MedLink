// Phase 3 public Emergency Medical ID (/e/#token), against the local emulators only, with
// synthetic identities and synthetic medical values. Seeds published projections through the
// emulator's admin bypass, and uses the real client module for rotation and withdrawal.
import { expect, test } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE, FIRESTORE_PORT, firestoreAll, pagesUrl } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' }; // emulator-only rules bypass, used to seed state
const password = 'SyntheticMedicalId8!';
const newToken = () => randomBytes(32).toString('base64url');

const full = {
  fullName: 'Synthetic Patient',
  bloodType: 'O+',
  allergies: {
    a1: { type: 'Food', name: 'Synthetic peanut', severity: 'Mild' },
    a2: { type: 'Medication', name: 'Synthetic penicillin', severity: 'Severe' },
    a3: { type: 'Insect', name: 'Synthetic wasp', severity: 'Moderate' },
    a4: { name: 'Synthetic latex', severity: 'Severe' },
    a5: { type: 'Environmental', name: 'Synthetic pollen', severity: 'Mild' },
  },
  conditions: { c1: { name: 'Asthma' }, c2: { name: 'Other', detail: 'Synthetic condition' } },
  medications: { m1: { name: 'Synthetic medicine', dose: '5 mg', schedule: 'Daily' }, m2: { name: 'Synthetic inhaler', dose: '2 puffs', schedule: 'As needed' } },
  contacts: {
    k1: { name: 'Synthetic Mother', relationship: 'Parent', phone: '+12025550101' },
    k2: { name: 'Synthetic Friend', relationship: 'Other', relationshipOther: 'Neighbour', phone: '+442071838750' },
  },
  responderNote: 'Synthetic note for responders.\nSecond line.',
};

function encode(value) {
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  return { mapValue: { fields: fields(value) } };
}
const fields = object => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

const docName = path => `projects/demo-medlink/databases/(default)/documents/${path}`;
const commit = (request, writes) => request.post(`${documents}:commit`, { headers: admin, data: { writes } });

/** Publishes a projection exactly as the owner flow would: owner record, projection, private record. */
async function seed(request, profile = full, token = newToken()) {
  const uid = `synthetic-${randomUUID()}`;
  const response = await commit(request, [
    { update: { name: docName(`emergencyOwners/${token}`), fields: { uid: { stringValue: uid }, revoked: { booleanValue: false } } } },
    { update: { name: docName(`emergencyProfiles/${token}`), fields: fields({ ...profile, schemaVersion: 1, updatedAt: new Date('2026-12-05T09:30:00Z') }) } },
    { update: { name: docName(`patients/${uid}`), fields: fields({
      emergency: profile, assessment: { syntheticAssessment: 'private-assessment-result' },
      sharing: { consent: true, consentVersion: 1, enabledFields: Object.keys(profile), token },
    }) } },
  ]);
  expect(response.ok()).toBeTruthy();
  return token;
}
// Mirrors the client's retire(): the projection is deleted and the owner record is revoked.
const retire = async (request, token) => {
  expect((await commit(request, [
    { delete: docName(`emergencyProfiles/${token}`) },
    { update: { name: docName(`emergencyOwners/${token}`), fields: { revoked: { booleanValue: true } } }, updateMask: { fieldPaths: ['revoked'] } },
  ])).ok()).toBeTruthy();
};

const open = async (page, token, query = '') => {
  await page.goto(`/e/${query}#${token}`);
};
const settled = page => expect(page.locator('.mid-page[data-state]:not([data-state="loading"])')).toBeVisible({ timeout: 12000 });

test('a published profile shows every shared field, with allergies first and in full', async ({ page, request }) => {
  const token = await seed(request);
  await open(page, token);
  await expect(page.getByRole('heading', { level: 1, name: 'Emergency Medical ID' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Blood type' })).toBeVisible();
  await expect(page.locator('.mid-blood-value')).toHaveText('O+');
  const allergies = page.getByRole('region', { name: 'Allergies' }).getByRole('listitem');
  await expect(allergies).toHaveCount(5);
  // Severe first, then Moderate, then Mild; each row names its severity. Nothing is truncated.
  await expect(allergies.nth(0)).toContainText('Synthetic penicillin');
  await expect(allergies.nth(0)).toContainText('Severe');
  await expect(allergies.nth(1)).toContainText('Synthetic latex');
  await expect(allergies.nth(2)).toContainText('Synthetic wasp');
  await expect(allergies.nth(2)).toContainText('Moderate');
  await expect(allergies.nth(3)).toContainText('Synthetic peanut');
  await expect(allergies.nth(4)).toContainText('Synthetic pollen');
  for (const row of await allergies.all()) {
    const clipped = await row.locator('strong').evaluate(el => el.scrollWidth > el.clientWidth + 1);
    expect(clipped).toBe(false);
  }
  await expect(page.getByRole('region', { name: 'Conditions' })).toContainText('Asthma');
  await expect(page.getByRole('region', { name: 'Conditions' })).toContainText('Synthetic condition');
  await expect(page.getByRole('region', { name: 'Medications' })).toContainText('Synthetic medicine');
  await expect(page.getByRole('region', { name: 'Medications' })).toContainText('5 mg · Daily');
  await expect(page.getByRole('region', { name: 'Note for responders' })).toContainText('Synthetic note for responders.');
  await expect(page.locator('.mid-footer')).toContainText('Patient-provided information · Read-only · No login required');
  await expect(page.locator('.mid-footer')).toContainText('Last updated December 5, 2026');
  await expect(page.getByText('Do not delay urgent care while checking this profile.')).toBeVisible();
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/demo|assessment|risk|AI |diagnos/i);
  await expect(page.locator('img[src*="photo"], img[alt]:not([alt=""])')).toHaveCount(0);
});

test('every shared contact has its own tel link with the E.164 number', async ({ page, request }) => {
  await open(page, await seed(request));
  const links = page.getByRole('link', { name: /^Call / });
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute('href', 'tel:+12025550101');
  await expect(links.nth(0)).toHaveAccessibleName('Call Synthetic Mother, Parent, +12025550101');
  await expect(links.nth(1)).toHaveAttribute('href', 'tel:+442071838750');
  await expect(links.nth(1)).toHaveAccessibleName('Call Synthetic Friend, Neighbour, +442071838750');
  await expect(page.locator('.mid-relation').nth(1)).toHaveText('Neighbour');
});

test('only shared fields render; an unshared name and every missing group stay absent', async ({ page, request }) => {
  await open(page, await seed(request, { bloodType: 'A−' }));
  await expect(page.locator('.mid-blood-value')).toHaveText('A−');
  await expect(page.getByRole('heading', { name: 'Name not shared' })).toBeVisible();
  await expect(page.getByText('Synthetic Patient')).toHaveCount(0);
  for (const name of ['Allergies', 'Conditions', 'Medications', 'Note for responders']) {
    await expect(page.getByRole('heading', { name })).toHaveCount(0);
  }
  await expect(page.getByRole('region', { name: 'Emergency contacts' })).toContainText('No emergency contact was shared on this profile.');
  await expect(page.getByRole('link', { name: /^Call / })).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toMatch(/none|no known|assessment|risk/i);
});

test('unavailable links all show one generic message and reveal nothing', async ({ page, request }) => {
  const revoked = await seed(request);
  await retire(request, revoked);
  const messages = [];
  for (const hash of ['not-a-token', newToken(), revoked, '']) {
    await page.goto(`/e/#${hash}`);
    await settled(page);
    await expect(page.getByRole('heading', { name: 'Emergency profile unavailable' })).toBeVisible();
    messages.push(await page.locator('.mid-main').innerText());
  }
  expect(new Set(messages).size).toBe(1);
  expect(messages[0]).toContain('This emergency link is unavailable.');
  await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
});

test('rotation and withdrawal through the client module make older links unavailable', async ({ page, request }) => {
  const email = `medical-id-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  const { localId: uid } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } })).ok()).toBeTruthy();
  expect((await request.patch(`${documents}/patients/${uid}`, { headers: admin, data: { fields: fields({ syntheticFixture: 'yes' }) } })).ok()).toBeTruthy();
  await page.goto('/assessment', { waitUntil: 'networkidle' });
  const result = await page.evaluate(async ({ email, password, uid, full }) => {
    const { authenticate } = await import('/src/auth.js');
    const data = await import('/src/emergency-data.js');
    await authenticate('login', { email, password });
    const emergency = JSON.parse(JSON.stringify(full));
    const first = (await data.publishEmergencyProfile(uid, { consent: true, emergency, enabledFields: ['fullName', 'bloodType', 'allergies'] })).token;
    const second = (await data.rotateEmergencyToken(uid)).token;
    return { first, second };
  }, { email, password, uid, full });
  await open(page, result.second);
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Conditions' })).toHaveCount(0); // not enabled, so not published
  await open(page, result.first);
  await settled(page);
  await expect(page.getByRole('heading', { name: 'Emergency profile unavailable' })).toBeVisible();
  await page.goto('/assessment', { waitUntil: 'networkidle' });
  await page.evaluate(async uid => { await (await import('/src/emergency-data.js')).withdrawEmergencyConsent(uid); }, uid);
  await open(page, result.second);
  await settled(page);
  await expect(page.getByRole('heading', { name: 'Emergency profile unavailable' })).toBeVisible();
});

test('a network failure is distinct from unavailable and can be retried', async ({ page, request }) => {
  const token = await seed(request);
  await page.route(firestoreAll, route => route.abort('connectionrefused'));
  await open(page, token);
  await expect(page.getByRole('alert')).toContainText('Could not load the profile', { timeout: 15000 });
  await expect(page.getByRole('heading', { name: 'Emergency profile unavailable' })).toHaveCount(0);
  await page.unroute(firestoreAll);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Arabic switches the interface to right-to-left and leaves patient values as entered', async ({ page, request }) => {
  const token = await seed(request);
  await open(page, token, '?lang=ar');
  await expect(page.getByRole('heading', { level: 1, name: 'الهوية الطبية للطوارئ' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('heading', { name: 'الحساسية' })).toBeVisible();
  await expect(page.getByText('شديدة').first()).toBeVisible();
  for (const value of ['Synthetic Patient', 'Synthetic penicillin', 'Synthetic medicine', 'Synthetic note for responders.', 'Neighbour', '+12025550101']) {
    await expect(page.getByText(value).first()).toBeVisible();
  }
  await expect(page.getByRole('link', { name: /^اتصل بـ Synthetic Mother/ })).toHaveAttribute('href', 'tel:+12025550101');
  expect(await page.locator('.mid-blood-value').innerText()).toBe('O+');
  await expect(page).toHaveTitle(/الهوية الطبية للطوارئ/);
  // The switch keeps the fragment and works both ways without reloading.
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Emergency Medical ID' })).toBeVisible();
  expect(await page.evaluate(() => location.hash.slice(1))).toBe(token);
  expect(await page.evaluate(() => location.search)).toBe('');
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  expect(await page.evaluate(() => location.search)).toBe('?lang=ar');
  expect(await page.evaluate(() => location.hash.slice(1))).toBe(token);
});

test('the token is not rendered, logged or stored on the error state either', async ({ page, request }) => {
  const token = await seed(request);
  const logs = [];
  page.on('console', message => logs.push(message.text()));
  await page.route(firestoreAll, route => route.abort('connectionrefused'));
  await open(page, token);
  await expect(page.getByRole('alert')).toContainText('Could not load the profile', { timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(token);
  expect(logs.join('\n')).not.toContain(token);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain(token);
});

test('opening a different link in the same tab shows the new profile and never the old one', async ({ page, request }) => {
  const first = await seed(request);
  const second = await seed(request, { fullName: 'Second Patient', bloodType: 'B+' });
  await open(page, first);
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  await page.evaluate(token => { location.hash = token; }, second);
  await expect(page.getByRole('heading', { name: 'Second Patient' })).toBeVisible();
  await expect(page.getByText('Synthetic Patient')).toHaveCount(0);
  await expect(page.getByText('Synthetic penicillin')).toHaveCount(0);
  await page.evaluate(token => { location.hash = token; }, newToken());
  await expect(page.getByRole('heading', { name: 'Emergency profile unavailable' })).toBeVisible();
  await expect(page.getByText('Second Patient')).toHaveCount(0);
});

test('long unbroken patient values wrap without overflow at 320 px', async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const long = 'W'.repeat(60);
  const token = await seed(request, { bloodType: 'Unknown', allergies: { a1: { name: long, severity: 'Severe' } },
    responderNote: 'N'.repeat(60) });
  await open(page, token);
  await expect(page.getByText(long)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  const outside = await page.evaluate(() => [...document.querySelectorAll('.mid-main *')].filter(el => {
    const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > 321); }).length);
  expect(outside).toBe(0);
});

test('Arabic shows an unknown blood type in Arabic', async ({ page, request }) => {
  await open(page, await seed(request, { bloodType: 'Unknown' }), '?lang=ar');
  await expect(page.locator('.mid-blood-value')).toHaveText('غير معروفة');
});

test('a placeholder name stays smaller than a real name on desktop', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, await seed(request, { bloodType: 'O+' }));
  expect(await page.locator('.mid-name').evaluate(el => getComputedStyle(el).fontSize)).toBe('22px');
});

test('the token is never rendered, logged or stored, and privacy meta tags are present', async ({ page, request }) => {
  const token = await seed(request);
  const logs = [];
  page.on('console', message => logs.push(message.text()));
  page.on('pageerror', error => logs.push(String(error)));
  await open(page, token);
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(token);
  expect(await page.locator('body').innerText()).not.toContain(token);
  expect(logs.join('\n')).not.toContain(token);
  const stored = await page.evaluate(async () => {
    const databases = indexedDB.databases ? await indexedDB.databases() : [];
    return JSON.stringify([{ ...localStorage }, { ...sessionStorage }, databases.map(d => d.name)]);
  });
  expect(stored).not.toContain(token);
  expect(stored).not.toContain('Synthetic');
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'strict-origin');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

for (const width of [320, 360, 402, 768, 1024, 1440]) {
  test(`layout at ${width}px has no horizontal overflow and large call targets`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: width < 500 ? 800 : 900 });
    await open(page, await seed(request));
    await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
    const layout = await page.evaluate(() => {
      const view = document.documentElement.clientWidth;
      const outside = [...document.querySelectorAll('.mid-main *')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.left < -1 || r.right > view + 1);
      }).map(el => el.className || el.tagName);
      const targets = [...document.querySelectorAll('.mid-call, .mid-lang')].map(el => el.getBoundingClientRect().height);
      return { overflow: document.documentElement.scrollWidth - view, outside, minTarget: Math.min(...targets) };
    });
    expect(layout.overflow).toBe(0);
    expect(layout.outside).toEqual([]);
    expect(layout.minTarget).toBeGreaterThanOrEqual(48);
  });
}

test('a blood type and the first allergy are visible without scrolling on a 360 px phone', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, await seed(request));
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  for (const locator of [page.locator('.mid-blood-value'), page.locator('.mid-allergies li').first()]) {
    const box = await locator.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(740);
  }
});

test('the page is complete in under two seconds on the emulator', async ({ page, request }) => {
  const token = await seed(request);
  await open(page, token);
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  const elapsed = await page.evaluate(() => performance.getEntriesByName('medical-id-rendered')[0].startTime);
  console.log(`medical-id render complete after ${Math.round(elapsed)} ms (local emulator measurement)`);
  expect(elapsed).toBeLessThan(2000);
  // The responder route must not pull in the app shell (main.jsx, workflow), assessment, OCR or PDF code.
  // Firebase auth/storage modules are still bundled through the Phase 1 contract module (known, not asserted).
  const heavy = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name)
    .filter(name => /main\.jsx|assessment|workflow|dashboard|landing|report|pdfjs|tesseract|ferrofluid|gsap|motion/i.test(name)));
  expect(heavy).toEqual([]);
});

test('keyboard order is language switch then each call link, with a visible focus ring', async ({ page, request }) => {
  await open(page, await seed(request));
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'العربية', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /Synthetic Mother/ })).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /Synthetic Friend/ })).toBeFocused();
});

test('reduced motion removes the loading animation', async ({ page, request }) => {
  const token = await seed(request);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(firestoreAll, async route => { await new Promise(r => setTimeout(r, 1200)); await route.continue(); });
  await open(page, token);
  await expect(page.getByRole('status')).toContainText('Loading emergency profile');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.mid-skel'), '::after').animationName)).toBe('none');
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible({ timeout: 15000 });
});

test('the loading state is announced and then replaced without a layout jump to nothing', async ({ page, request }) => {
  const token = await seed(request);
  await page.route(firestoreAll, async route => { await new Promise(r => setTimeout(r, 1000)); await route.continue(); });
  await open(page, token);
  await expect(page.getByRole('status')).toContainText('Loading emergency profile…');
  await expect(page.getByRole('heading', { name: 'Synthetic Patient' })).toBeVisible({ timeout: 15000 });
});

// Run with a Pages-mode build served from MEDLINK_PAGES_QA_URL (base path included).
test('the public Pages preview explains the page is unavailable and makes no Firestore call', async ({ page }) => {
  test.skip(!pagesUrl, 'Run with the Pages preview.');
  const calls = [];
  // Count real database traffic only: the Firestore emulator or a Google API host. A same-origin
  // module whose file name mentions firestore (the Vite dev server's prebundled SDK) is not a call.
  page.on('request', req => {
    const { host, hostname } = new URL(req.url());
    if (host === `127.0.0.1:${FIRESTORE_PORT}` || /(^|\.)googleapis\.com$/.test(hostname)) calls.push(req.url());
  });
  await page.goto(`${pagesUrl}/e/#${newToken()}`);
  await expect(page.getByRole('heading', { name: 'Not available in this preview' })).toBeVisible();
  expect(calls).toEqual([]);
});
