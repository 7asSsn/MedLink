// Phase 4 NFC & Emergency management, against the local emulators only, with synthetic identities
// and synthetic medical values. Real NFC hardware is NOT exercised here: every Web NFC test installs a
// fake NDEFReader (see "simulated Web NFC"). The real-card checklist is a pending owner step.
import { expect, test } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import jsQR from 'jsqr';
import { AUTH, FIRESTORE, firestoreChannel } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const admin = { Authorization: 'Bearer owner' }; // emulator-only rules bypass, used to seed and inspect state
const password = 'SyntheticNfc8!';
const newToken = () => randomBytes(32).toString('base64url');

const profile = {
  name: 'Synthetic Patient', gender: 'Female', address: 'Synthetic address', blood: 'O+',
  contact: 'Synthetic Contact', phone: '+12025550100', phoneCountry: 'US', relationship: 'Friend',
  allergiesAnswer: 'Yes', allergies: [{ type: 'Food', name: 'Synthetic peanut', severity: 'Severe' }],
  medicationsAnswer: 'No',
};

function encode(value) {
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  return { mapValue: { fields: fields(value) } };
}
const fields = object => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));
const docName = path => `projects/demo-medlink/databases/(default)/documents/${path}`;

async function account(request) {
  const email = `nfc-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId: uid } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, { headers: admin, data: { localId: uid, emailVerified: true } })).ok()).toBeTruthy();
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const headers = { Authorization: `Bearer ${idToken}` };
  expect((await request.patch(`${documents}/patients/${uid}`, { headers, data: { fields: fields({ position: 9, values: profile }) } })).ok()).toBeTruthy();
  return { email, uid };
}

/** Publishes exactly as the owner flow stores it, through the emulator's admin bypass. */
async function publish(request, owner, token = newToken(), { stamped = true, live = true } = {}) {
  const emergency = { fullName: 'Synthetic Patient', bloodType: 'O+' };
  const response = await request.post(`${documents}:commit`, { headers: admin, data: { writes: [
    { update: { name: docName(`emergencyOwners/${token}`), fields: fields({ uid: owner.uid, revoked: false }) } },
    ...(live ? [{ update: { name: docName(`emergencyProfiles/${token}`), fields: { ...fields(emergency), schemaVersion: { integerValue: '1' }, updatedAt: { timestampValue: new Date().toISOString() } } } }] : []),
    { update: { name: docName(`patients/${owner.uid}`), fields: fields({
      emergency, sharing: { consent: true, consentVersion: 1, ...(stamped ? { consentedAt: new Date() } : {}), enabledFields: ['fullName', 'bloodType'], token } }) },
      updateMask: { fieldPaths: ['emergency', 'sharing'] } },
  ] } });
  expect(response.ok()).toBeTruthy();
  return token;
}
const patientDoc = async (request, uid) => (await (await request.get(`${documents}/patients/${uid}`, { headers: admin })).json()).fields;
const currentToken = async (request, uid) => (await patientDoc(request, uid)).sharing?.mapValue.fields.token?.stringValue ?? null;

async function signIn(page, owner) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email', { exact: true }).fill(owner.email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
}
async function openNfc(page, owner) {
  await signIn(page, owner);
  await page.getByRole('navigation', { name: 'MedLink' }).filter({ visible: true }).getByRole('button', { name: /NFC/ }).click();
  await expect(page.getByRole('heading', { name: 'NFC & Emergency', level: 1 })).toBeVisible();
}
const urlFor = (page, token) => new URL(page.url()).origin + `/e/#${token}`;
async function decodeQr(page) {
  const pixels = await page.evaluate(async () => {
    const svg = new XMLSerializer().serializeToString(document.querySelector('.nfc-qr-frame svg'));
    const image = new Image();
    await new Promise(resolve => { image.onload = resolve; image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, 600, 600);
    return [...ctx.getImageData(0, 0, 600, 600).data];
  });
  return jsQR(Uint8ClampedArray.from(pixels), 600, 600)?.data;
}
const linkText = page => page.locator('.nfc-url').first();

const fakeNfc = () => {
  window.__nfc = { write: 'ok', read: 'card', card: null, other: 'https://example.invalid/e/#old', scans: 0 };
  const abortable = signal => new Promise((_, reject) => signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
  window.NDEFReader = class NDEFReader extends EventTarget {
    async write(message, { signal } = {}) {
      const mode = window.__nfc.write;
      if (mode === 'denied') throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
      if (mode === 'io') throw Object.assign(new Error('io'), { name: 'NetworkError' });
      if (mode === 'hang') await abortable(signal);
      window.__nfc.card = message.records[0].data;
    }
    async scan({ signal } = {}) {
      const mode = window.__nfc.read;
      if (mode === 'denied') throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
      window.__nfc.scanSignal = signal;
      if (mode === 'hang') return;
      setTimeout(() => {
        if (signal?.aborted) return;
        if (mode === 'error') { this.dispatchEvent(new Event('readingerror')); return; }
        const text = mode === 'card' ? window.__nfc.card : mode === 'other' ? window.__nfc.other : null;
        const records = text ? [{ recordType: 'url', data: new DataView(new TextEncoder().encode(text).buffer) }] : [];
        window.__nfc.scans++;
        this.dispatchEvent(Object.assign(new Event('reading'), { message: { records } }));
      }, 80);
    }
  };
};

test.describe('nfc.js pure module', () => {
  test('url builder, writability, NDEF bytes, TLV and capacity', async ({ page }) => {
    await page.goto('/login');
    const result = await page.evaluate(async () => {
      const nfc = await import('/src/nfc.js');
      const token = 'A'.repeat(43);
      const url = 'https://medlink.example/e/#' + token;
      const message = nfc.encodeNdefUri('https://a.io/e/#x');
      let invalid = false;
      try { nfc.emergencyUrl('short'); } catch { invalid = true; }
      return {
        built: nfc.emergencyUrl(token, { origin: 'https://medlink.example', base: '/' }),
        builtPages: nfc.emergencyUrl(token, { origin: 'https://x.github.io', base: '/MedLink/' }),
        invalid,
        writable: [url, 'http://medlink.example/e/#a', 'https://localhost/e/#a', 'https://127.0.0.1:5188/e/#a', 'https://192.168.1.4/e/#a', 'https://mac.local/e/#a', 'nonsense']
          .map(nfc.isCardWritableUrl),
        message: [...message],
        http: [...nfc.encodeNdefUri('http://a.io')].slice(0, 5),
        other: [...nfc.encodeNdefUri('ftp://a.io')].slice(0, 5),
        tlv: [...nfc.ndefTlv(message)],
        size: nfc.cardSize(url),
        capacity: [nfc.tagCapacity(144), nfc.tagCapacity(145), nfc.tagCapacity(505), nfc.tagCapacity(889)],
        long: nfc.ndefTlv(new Uint8Array(300)).slice(0, 4).join(','),
      };
    });
    expect(result.built).toBe('https://medlink.example/e/#' + 'A'.repeat(43));
    expect(result.builtPages).toBe('https://x.github.io/MedLink/e/#' + 'A'.repeat(43));
    expect(result.invalid).toBe(true);
    expect(result.writable).toEqual([true, false, false, false, false, false, false]);
    const rest = [...new TextEncoder().encode('a.io/e/#x')];
    expect(result.message).toEqual([0xd1, 0x01, rest.length + 1, 0x55, 0x04, ...rest]);
    expect(result.http).toEqual([0xd1, 0x01, 5, 0x55, 0x03]);
    expect(result.other).toEqual([0xd1, 0x01, 11, 0x55, 0x00]);
    expect(result.tlv).toEqual([0x03, result.message.length, ...result.message, 0xfe]);
    // 4-byte record header + type code + 62 URI bytes = 67-byte message; TLV adds tag, length and terminator = 70.
    expect(result.size.bytes).toBe(70);
    expect(result.size.fits).toEqual(['NTAG213', 'NTAG215', 'NTAG216']);
    expect(result.capacity).toEqual([['NTAG213', 'NTAG215', 'NTAG216'], ['NTAG215', 'NTAG216'], ['NTAG216'], []]);
    expect(result.long).toBe('3,255,1,44');
  });

  test('Web NFC error mapping and timeout', async ({ page }) => {
    await page.addInitScript(fakeNfc);
    await page.goto('/login');
    const codes = await page.evaluate(async () => {
      const nfc = await import('/src/nfc.js');
      const run = async fn => { try { await fn(); return 'ok'; } catch (error) { return error.code; } };
      const out = {};
      window.__nfc.write = 'denied'; out.denied = await run(() => nfc.writeTag('https://a.io/e/#x'));
      window.__nfc.write = 'io'; out.io = await run(() => nfc.writeTag('https://a.io/e/#x'));
      window.__nfc.write = 'hang'; out.timeout = await run(() => nfc.writeTag('https://a.io/e/#x', { timeoutMs: 150 }));
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 50);
      out.aborted = await run(() => nfc.writeTag('https://a.io/e/#x', { signal: controller.signal, timeoutMs: 5000 }));
      window.__nfc.read = 'hang'; out.readTimeout = await run(() => nfc.readTagUrl({ timeoutMs: 150 }));
      window.__nfc.read = 'denied'; out.readDenied = await run(() => nfc.readTagUrl());
      window.__nfc.read = 'empty'; out.empty = await nfc.readTagUrl();
      window.__nfc.write = 'ok'; await nfc.writeTag('https://a.io/e/#x');
      window.__nfc.read = 'card'; out.read = await nfc.readTagUrl();
      out.scanAborted = window.__nfc.scanSignal.aborted;
      delete window.NDEFReader; out.unsupported = [nfc.nfcSupport(), await run(() => nfc.writeTag('https://a.io/'))];
      return out;
    });
    expect(codes).toEqual({ denied: 'not-allowed', io: 'io', timeout: 'timeout', aborted: 'aborted', readTimeout: 'timeout',
      readDenied: 'not-allowed', empty: null, read: 'https://a.io/e/#x', scanAborted: true, unsupported: ['manual', 'not-supported'] });
  });
});

test.describe('states without hardware', () => {
  test('not published: explains and points to Manage Visibility; no QR, no link', async ({ page, request }) => {
    const owner = await account(request);
    await openNfc(page, owner);
    await expect(page.getByText('Sharing is off', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Turn on sharing to use a card' })).toBeVisible();
    await expect(page.locator('.nfc-qr')).toHaveCount(0);
    await expect(page.locator('.nfc-url')).toHaveCount(0);
    await page.getByRole('button', { name: 'Open Manage Visibility' }).click();
    await expect(page.getByRole('heading', { name: 'Manage Visibility', exact: true })).toBeVisible();
  });

  test('dashboard card shows link status and opens the screen', async ({ page, request }) => {
    const owner = await account(request);
    await signIn(page, owner);
    await expect(page.locator('.emergency-connection')).toHaveText('Sharing off');
    await page.getByRole('button', { name: 'Manage NFC Tag' }).click();
    await expect(page.getByRole('heading', { name: 'NFC & Emergency', level: 1 })).toBeVisible();
    await publish(request, owner);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.locator('.emergency-connection')).toHaveText('Ready to share');
  });

  test('dashboard says "Sharing on", not "Ready to share", when consent and token exist but the live published copy is missing', async ({ page, request }) => {
    const owner = await account(request);
    await publish(request, owner, newToken(), { live: false });
    await signIn(page, owner);
    await expect(page.locator('.emergency-connection')).toHaveText('Sharing on');
    await expect(page.getByText('Ready to share')).toHaveCount(0);
  });

  test('load failure shows Retry and recovers', async ({ page, request }) => {
    const owner = await account(request);
    await signIn(page, owner);
    await page.route(firestoreChannel('Listen'), route => route.abort());
    await page.getByRole('button', { name: 'Manage NFC Tag' }).click();
    await expect(page.getByRole('alert')).toContainText(/did not answer in time|Could not load your emergency link/, { timeout: 30000 });
    await page.unroute(firestoreChannel('Listen'));
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Sharing is off', { exact: true })).toBeVisible({ timeout: 20000 });
  });

  test('link is masked by default, reveals on request, and copy reports only real success', async ({ page, request, context }) => {
    const owner = await account(request);
    const token = await publish(request, owner);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openNfc(page, owner);
    await expect(page.getByText('Emergency link on', { exact: true })).toBeVisible();
    await expect(linkText(page)).not.toContainText(token);
    await expect(linkText(page)).toContainText('••••');
    await expect(page.getByRole('button', { name: 'Show link' })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(urlFor(page, token));
    await page.getByRole('button', { name: 'Show link' }).click();
    await expect(linkText(page)).toHaveText(urlFor(page, token));
    await page.getByRole('button', { name: 'Hide link' }).click();
    await expect(linkText(page)).not.toContainText(token);
    // Clipboard rejected: no "Copied", the link is revealed for manual copy.
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); });
    await page.getByRole('button', { name: /Copy link|Copied/ }).click();
    await expect(page.getByText('Could not copy automatically')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0);
    await expect(linkText(page)).toHaveText(urlFor(page, token));
    expect(await page.evaluate(() => getSelection().toString())).toBe(urlFor(page, token));
  });

  test('QR code decodes to exactly the current link; development link is flagged', async ({ page, request }) => {
    const owner = await account(request);
    const token = await publish(request, owner);
    await openNfc(page, owner);
    await expect(page.getByText('Development link.')).toBeVisible();
    // The QR is hidden until asked for, like the masked link.
    await expect(page.locator('.nfc-qr')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Download QR (PNG)' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Show QR code' }).click();
    expect(await decodeQr(page)).toBe(urlFor(page, token));
    await expect(page.getByText(/Anyone who can see or scan this QR code/)).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download QR (PNG)' }).click();
    expect((await download).suggestedFilename()).toBe('medlink-emergency-qr.png');
  });

  for (const [label, userAgent, expected] of [
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', /near the top of your iPhone/],
    ['Android without Web NFC', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Mobile Safari/537.36', /back of your phone, near the NFC antenna/],
  ]) {
    test(`manual instructions for ${label} when Web NFC is missing`, async ({ browser, request }) => {
      const owner = await account(request);
      await publish(request, owner);
      const context = await browser.newContext({ userAgent, hasTouch: true, viewport: { width: 402, height: 874 } });
      const page = await context.newPage();
      await page.addInitScript(() => { delete window.NDEFReader; });
      await openNfc(page, owner);
      await expect(page.getByRole('button', { name: 'Write to card' })).toHaveCount(0);
      await expect(page.getByText('Do not write this development link to a card.')).toBeVisible();
      await page.getByText('NFC Tools steps for a real https link').click();
      await expect(page.getByText('NFC Tools').first()).toBeVisible();
      await expect(page.getByText(expected)).toBeVisible();
      await expect(page.getByText('Do not lock or password-protect the card')).toBeVisible();
      await expect(page.getByText('NTAG215 or NTAG216').first()).toBeVisible();
      await expect(page.getByRole('link', { name: 'Open my Emergency Medical ID' })).toHaveAttribute('rel', /noopener/);
      await expect(page.getByText('MedLink can’t read the card from this device')).toBeVisible();
      await context.close();
    });
  }

  test('desktop explains that it cannot write cards', async ({ page, request }) => {
    const owner = await account(request);
    await publish(request, owner);
    await page.addInitScript(() => { delete window.NDEFReader; });
    await openNfc(page, owner);
    await expect(page.getByText('This computer can’t write NFC cards.')).toBeVisible();
    await page.getByText('Card details').click();
    await expect(page.getByText('Fits')).toBeVisible();
    await expect(page.getByText('NTAG213, NTAG215, NTAG216')).toBeVisible();
  });
});

test.describe('simulated Web NFC', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(fakeNfc); });

  test('write: waiting + cancel, denied, io, then success; test: match, mismatch, empty, unreadable', async ({ page, request }) => {
    test.setTimeout(90000);
    const owner = await account(request);
    const token = await publish(request, owner);
    await openNfc(page, owner);
    const set = patch => page.evaluate(p => Object.assign(window.__nfc, p), patch);

    await set({ write: 'hang' });
    await page.getByRole('button', { name: 'Write to card' }).click();
    await expect(page.getByText('Hold the card to the back of your phone').first()).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Writing was cancelled.')).toBeVisible();
    await expect(page.getByText('accepted the link')).toHaveCount(0);

    await set({ write: 'denied' });
    await page.getByRole('button', { name: 'Try writing again' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'NFC permission was denied' })).toBeVisible();
    await set({ write: 'io' });
    await page.getByRole('button', { name: 'Try writing again' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'could not be written' })).toBeVisible();

    await set({ write: 'ok' });
    await page.getByRole('button', { name: 'Try writing again' }).click();
    await expect(page.getByText('The card accepted the link.')).toBeVisible();
    await expect(page.getByText('pending hardware verification').first()).toBeVisible();
    expect(await page.evaluate(() => window.__nfc.card)).toBe(urlFor(page, token));
    // A write alone never marks the card as verified.
    await expect(page.getByText('Link matches.')).toHaveCount(0);

    await page.getByRole('button', { name: 'Scan to verify' }).click();
    await expect(page.getByText('The scanned card holds your current link.')).toBeVisible();
    await set({ read: 'other' });
    await page.getByRole('button', { name: 'Scan again' }).click();
    await expect(page.getByText('Old or different link.')).toBeVisible();
    await expect(page.getByText('Link matches.')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('example.invalid');
    await set({ read: 'empty' });
    await page.getByRole('button', { name: 'Scan again' }).click();
    await expect(page.getByText('Could not read a link.')).toBeVisible();
    await set({ read: 'error' });
    await page.getByRole('button', { name: 'Scan again' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'could not be read' })).toBeVisible();
  });

  test('write and scan cannot run together; Cancel cancels its own operation', async ({ page, request }) => {
    const owner = await account(request);
    await publish(request, owner);
    await openNfc(page, owner);
    await page.evaluate(() => { Object.assign(window.__nfc, { write: 'hang', read: 'hang' }); });
    await page.getByRole('button', { name: 'Write to card' }).click();
    await expect(page.getByRole('button', { name: 'Scan to verify' })).toBeDisabled();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Writing was cancelled.')).toBeVisible();
    await page.getByRole('button', { name: 'Scan to verify' }).click();
    await expect(page.getByRole('button', { name: /Write to card|Try writing again/ })).toBeDisabled();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Scan cancelled.')).toBeVisible();
    await expect(page.getByText('Writing was cancelled.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try writing again' })).toBeEnabled();
  });

  test('journey: publish, write, open as responder, replace card, revoke', async ({ page, request, browser }) => {
    test.setTimeout(150000);
    const owner = await account(request);
    const consoleLines = [];
    page.on('console', message => consoleLines.push(message.text()));
    // Publish through the real Manage Visibility flow.
    await signIn(page, owner);
    await page.getByRole('navigation', { name: 'MedLink' }).filter({ visible: true }).getByRole('button', { name: /NFC & Emergency/ }).click();
    await page.getByRole('button', { name: 'Open Manage Visibility' }).click();
    await page.getByRole('switch', { name: 'Blood type', exact: true }).click();
    await page.getByRole('checkbox', { name: /I agree that anyone who opens/ }).check();
    await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await expect(page.locator('.ev-status')).toContainText('Saved.');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByText('Emergency link on', { exact: true })).toBeVisible();

    const token1 = await currentToken(request, owner.uid);
    expect(token1).toMatch(/^[A-Za-z0-9_-]{43}$/);
    await page.getByRole('button', { name: 'Show link' }).click();
    await expect(linkText(page)).toHaveText(urlFor(page, token1));
    await page.getByRole('button', { name: 'Write to card' }).click();
    await expect(page.getByText('The card accepted the link.')).toBeVisible();
    const written = await page.evaluate(() => window.__nfc.card);
    expect(written).toBe(urlFor(page, token1));

    // Unauthenticated responder opens what the card holds.
    const responder = await browser.newContext();
    const responderPage = await responder.newPage();
    // Simulate an AI outage only in the signed-out responder context.
    await responder.route('**/api/assessment**', route => route.abort('connectionrefused'));
    const started = performance.now();
    await responderPage.goto(written);
    await expect(responderPage.getByRole('heading', { level: 1, name: 'Emergency Medical ID' })).toBeVisible();
    await expect(responderPage.getByRole('heading', { name: 'Blood type' })).toBeVisible();
    const elapsed = Math.round(performance.now() - started);
    expect(await responderPage.evaluate(() => fetch('/api/assessment/health')
      .then(() => 'reachable', () => 'offline'))).toBe('offline');
    console.log('Local navigation to visible blood type (ms)', elapsed);
    await expect(responderPage.getByText('Synthetic peanut')).toHaveCount(0);

    // Replace the lost card: dialog explains, cancel changes nothing, confirm rotates.
    await page.getByRole('button', { name: 'Replace lost card' }).click();
    const dialog = page.getByRole('dialog', { name: 'Replace lost card?' });
    await expect(dialog).toContainText('stop working immediately');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await currentToken(request, owner.uid)).toBe(token1);
    await page.getByRole('button', { name: 'Replace lost card' }).click();
    await dialog.getByRole('button', { name: 'Replace link' }).click();
    await expect(page.getByText('New link created')).toBeVisible();
    const token2 = await currentToken(request, owner.uid);
    expect(token2).not.toBe(token1);
    // The new link is hidden again, the old write and test results are gone, and the QR is regenerated.
    await expect(linkText(page)).not.toContainText(token2);
    await expect(page.getByText('The card accepted the link.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Show link' }).click();
    await expect(linkText(page)).toHaveText(urlFor(page, token2));
    // The QR re-hides after rotation and, once shown, encodes the new link.
    await expect(page.locator('.nfc-qr')).toHaveCount(0);
    await page.getByRole('button', { name: 'Show QR code' }).click();
    expect(await decodeQr(page)).toBe(urlFor(page, token2));
    await responderPage.reload();
    await expect(responderPage.getByRole('heading', { name: 'Emergency profile unavailable' })).toBeVisible();
    await responderPage.goto(urlFor(page, token2));
    await responderPage.reload();
    await expect(responderPage.getByRole('heading', { level: 1, name: 'Emergency Medical ID' })).toBeVisible();
    // The old card now fails a scan test (mismatch).
    await page.getByRole('button', { name: 'Scan to verify' }).click();
    await expect(page.getByText('Old or different link.')).toBeVisible();

    // Stop sharing.
    await page.getByRole('button', { name: 'Stop sharing' }).click();
    await page.getByRole('dialog', { name: 'Stop sharing?' }).getByRole('button', { name: 'Stop sharing' }).click();
    await expect(page.getByText('Sharing stopped', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Turning sharing on again creates a new link' })).toBeVisible();
    await expect(page.locator('.nfc-qr')).toHaveCount(0);
    await responderPage.reload();
    await expect(responderPage.getByRole('heading', { name: 'Emergency profile unavailable' })).toBeVisible();
    await responder.close();

    // Nothing sensitive in logs or web storage.
    const storage = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    for (const token of [token1, token2]) {
      expect(storage).not.toContain(token);
      expect(consoleLines.join('\n')).not.toContain(token);
    }
  });

  test('a replace rejected by the server says nothing changed and keeps the old link', async ({ page, request }) => {
    // A consent record without a timestamp fails the owner rules, so the rotation is rejected.
    const owner = await account(request);
    const token = await publish(request, owner, newToken(), { stamped: false });
    await openNfc(page, owner);
    await page.getByRole('button', { name: 'Replace lost card' }).click();
    const dialog = page.getByRole('dialog', { name: 'Replace lost card?' });
    await dialog.getByRole('button', { name: 'Replace link' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Nothing was changed: your current card and QR code still work.');
    expect(await currentToken(request, owner.uid)).toBe(token);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('New link created')).toHaveCount(0);
  });

  test("an unreachable service blocks replace without claiming; a slow one stays locked until acknowledged", async ({ page, request }) => {
    test.setTimeout(260000);
    const owner = await account(request);
    const token = await publish(request, owner);
    await openNfc(page, owner);
    await page.getByRole('button', { name: 'Replace lost card' }).click();
    const dialog = page.getByRole('dialog', { name: 'Replace lost card?' });
    // The service is unreachable while rotating: the first read fails, so nothing is written.
    const listen = firestoreChannel('Listen');
    await page.route(listen, route => route.abort());
    await dialog.getByRole('button', { name: 'Replace link' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 40000 });
    expect(await dialog.getByRole('alert').textContent()).not.toMatch(/firestore|projects\//i);
    expect(await currentToken(request, owner.uid)).toBe(token);
    await page.unroute(listen);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Emergency link on', { exact: true })).toBeVisible({ timeout: 20000 });

    // Pending: the dialog stays locked and no success is claimed until the server acknowledges.
    const write = firestoreChannel('Write');
    await page.getByRole('button', { name: 'Replace lost card' }).click();
    // The service answers slowly: every write request is held for 25 s (well past the 8 s slow notice) before it is let through.
    await page.route(write, async route => { await new Promise(resolve => setTimeout(resolve, 25000)); await route.continue().catch(() => {}); });
    await dialog.getByRole('button', { name: 'Replace link' }).click();
    await expect(dialog.getByRole('button', { name: 'Replacing…' })).toBeDisabled();
    await expect(dialog.getByText('Still replacing…')).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('New link created')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(page.getByText('New link created')).toBeVisible({ timeout: 150000 });
    await page.unroute(write);
    expect(await currentToken(request, owner.uid)).not.toBe(token);
  });
});

test.describe('layout and accessibility', () => {
  test('no horizontal overflow and 44px targets at 320, 402, 768 and 1440; dialogs trap focus', async ({ page, request }) => {
    test.setTimeout(90000);
    const owner = await account(request);
    await publish(request, owner);
    await openNfc(page, owner);
    await expect(page.getByText('Emergency link on', { exact: true })).toBeVisible();
    for (const width of [320, 402, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 874 : 900 });
      await page.getByRole('button', { name: 'Show link' }).or(page.getByRole('button', { name: 'Hide link' })).first().click();
      const report = await page.evaluate(() => {
        const root = document.documentElement;
        const small = [...document.querySelectorAll('main button, main a, main summary, main input')]
          .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && r.height < 43.5; })
          .map(el => el.textContent.trim().slice(0, 30) || el.getAttribute('aria-label'));
        return { overflow: root.scrollWidth - root.clientWidth, small };
      });
      expect(report.overflow, `overflow at ${width}`).toBeLessThanOrEqual(0);
      expect(report.small, `small targets at ${width}`).toEqual([]);
    }
    await page.setViewportSize({ width: 402, height: 874 });
    await page.getByRole('button', { name: 'Stop sharing' }).click();
    const dialog = page.getByRole('dialog', { name: 'Stop sharing?' });
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      // Native modal: focus stays in the dialog (or leaves to browser chrome, leaving body active), never to the page behind.
      expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('dialog')))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Stop sharing' })).toBeFocused();
  });

  test('keyboard reaches every action and reduced motion removes the pulse', async ({ page, request }) => {
    const owner = await account(request);
    await publish(request, owner);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(fakeNfc);
    await openNfc(page, owner);
    await page.evaluate(() => { window.__nfc.write = 'hang'; });
    await page.getByRole('button', { name: 'Show link' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Hide link' })).toBeFocused();
    await page.getByRole('button', { name: 'Write to card' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.nfc-pulse')).toHaveCSS('animation-name', 'none');
    await page.getByRole('button', { name: 'Cancel' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Writing was cancelled.')).toBeVisible();
  });
});
