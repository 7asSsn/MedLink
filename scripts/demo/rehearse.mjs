// Automated rehearsal of the presentation flow against a running `scripts/demo.sh`.
// Synthetic data, local emulators only. Prints PASS/FAIL per step.
//   node scripts/demo/rehearse.mjs [baseUrl]      (default http://127.0.0.1:5186)
import { readFile, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(pathToFileURL(path.join(here, '../../frontend/node_modules/playwright-core/index.mjs')).href);
const BASE = process.argv[2] ?? 'http://127.0.0.1:5186';
const seed = JSON.parse(await readFile(path.join(here, '.last-seed.json'), 'utf8'));
const DEMO = { email: 'demo.patient@example.test', password: 'MedLinkDemo-2026!' };
const OTHER = { email: 'demo.other@example.test', password: 'MedLinkOther-2026!' };
const results = []; let failed = 0;
const step = async (name, fn) => {
  try { const note = await fn(); results.push(`PASS  ${name}${note ? ' - ' + note : ''}`); }
  catch (e) { failed++; results.push(`FAIL  ${name} - ${String(e.message).split('\n')[0]}`); }
  console.log(results.at(-1));
};
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };

function crc32(b) { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; }
const chunk = (t, d) => { const body = Buffer.concat([Buffer.from(t), d]); const o = Buffer.alloc(body.length + 8); o.writeUInt32BE(d.length, 0); body.copy(o, 4); o.writeUInt32BE(crc32(body), body.length + 4); return o; };
export function png(size, [r, g, b]) {
  const h = Buffer.alloc(13); h.writeUInt32BE(size, 0); h.writeUInt32BE(size, 4); h.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: size }, (_, x) => [r, (g + x) % 256, b]).flat())]);
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', h), chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: size }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}
await writeFile(path.join(here, 'photo-blue.png'), png(160, [40, 110, 220]));
await writeFile(path.join(here, 'photo-teal.png'), png(160, [20, 160, 150]));

const AUTH = `http://127.0.0.1:${process.env.MEDLINK_AUTH_PORT || 9099}`, ST = `http://127.0.0.1:${process.env.MEDLINK_STORAGE_PORT || 9199}/v0/b/demo-medlink.appspot.com/o`;
const idToken = async u => (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...u, returnSecureToken: true }) })).json()).idToken;

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
// OFFLINE=1 blocks every request that leaves this machine, to prove the demo needs no internet.
const blocked = [];
const localOnly = async c => c.route('**', r => { const h = new URL(r.request().url()).hostname; if (['127.0.0.1', 'localhost', new URL(BASE).hostname].includes(h) || r.request().url().startsWith('data:') || r.request().url().startsWith('blob:')) return r.continue(); blocked.push(h); return r.abort(); });
if (process.env.OFFLINE) await localOnly(ctx);
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
async function signIn(p, u) {
  await p.goto(BASE + '/login');
  await p.getByLabel('Email', { exact: true }).fill(u.email); await p.locator('#password').fill(u.password);
  await p.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await p.getByRole('heading', { name: /Good (morning|afternoon|evening)/i }).waitFor({ timeout: 20000 });
}
const emergencyUrl = t => `${BASE}/e/#${t}`;
async function openSignedOut(token) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }); if (process.env.OFFLINE) await localOnly(c); const p = await c.newPage();
  await p.goto(emergencyUrl(token)); await p.waitForTimeout(2500);
  const text = await p.locator('body').innerText();
  const photo = await p.locator('img[alt*="photo" i], img[src*="profile"]').count();
  const motion = await p.locator('[data-motion], canvas').count();
  await c.close(); return { text, photo, motion };
}

await step('Sign in as the demo patient; Home shows "Ready to share"', async () => {
  await signIn(page, DEMO);
  await page.getByText('Ready to share', { exact: true }).first().waitFor({ timeout: 15000 });
});
await step('3D anatomy on Home: turn, scan, then still; pointer over the model is accepted', async () => {
  // Home renders the Goldman model with WebGL (ui/anatomy-pulse.jsx + ui/pulse-renderer.js). The canvas reports its
  // phase: turning -> scanning -> still, or 'fallback' (static image) when WebGL is unavailable.
  const canvas = page.locator('.anatomy-spin canvas');
  await canvas.waitFor({ state: 'attached', timeout: 15000 });
  const seen = new Set(); const t0 = Date.now();
  while (Date.now() - t0 < 12000) {
    const phase = await canvas.getAttribute('data-phase'); if (phase) seen.add(phase);
    if (phase === 'still' || phase === 'fallback') break;
    await page.waitForTimeout(100);
  }
  const final = await canvas.getAttribute('data-phase');
  assert(final === 'still' || final === 'fallback', `model did not settle (phases seen: ${[...seen].join(', ') || 'none'})`);
  const b = await page.locator('.anatomy-spin').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 3); await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2);
  return `phases: ${[...seen].join(' -> ')}${final === 'fallback' ? ' (WARNING: WebGL unavailable, static image shown)' : ''}`;
});
await step('AI Assessment runs on Flask and shows the result', async () => {
  await page.goto(BASE + '/assessment');
  const inputs = page.locator('input[inputmode]:visible');
  await inputs.first().waitFor();
  for (const [i, v] of ['54', '130', '246', '150'].entries()) { await inputs.nth(i).fill(v); }
  // Six-input model (medlink-random-forest-6f-v2): sex and chest pain type are required too.
  await page.getByRole('radio', { name: 'Male', exact: true }).first().check();
  await page.getByRole('radio', { name: 'Non-anginal pain' }).first().check();
  await page.getByRole('button', { name: /^Review values/ }).first().click();
  const resp = page.waitForResponse(r => r.url().includes('/api/assessment') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Run demo assessment' }).click();
  const r = await resp; const body = await r.json();
  await page.getByRole('heading', { name: /Model found a disease-(present|absent) pattern/ }).waitFor({ timeout: 15000 });
  assert(r.status() === 200 && typeof body.disease_pattern === 'boolean', `Flask returned ${r.status()}`);
  return `HTTP ${r.status()}, disease_pattern=${body.disease_pattern}, score=${body.model_score.toFixed(3)}`;
});
await step('My Reports: seeded report listed, upload shows Saved only after confirm, survives refresh', async () => {
  await page.goto(BASE + '/account?view=reports');
  await page.getByText('MedLink-sample-report.pdf').first().waitFor({ timeout: 15000 });
  let release; const held = new Promise(r => { release = r; });
  await page.route('**/v0/b/**', async r => { if (r.request().method() === 'POST') await held; await r.continue(); });
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Browse Files' }).click()]);
  await fc.setFiles(path.join(here, 'sample-report.pdf'));
  await page.getByRole('button', { name: 'Save to My Reports' }).first().click();
  await page.waitForTimeout(800);
  const early = await page.getByText('Saved', { exact: true }).count();
  release(); await page.getByText('Saved to My Reports.').first().waitFor({ timeout: 20000 });
  await page.unroute('**/v0/b/**');
  assert(early === 0, 'Saved chip appeared before the upload resolved');
  await page.reload(); await page.goto(BASE + '/account?view=reports');
  await page.getByText('sample-report.pdf', { exact: true }).first().waitFor({ timeout: 15000 });
  for (const t of ['PDFs', 'Images', 'All']) await page.getByRole('tab', { name: t }).or(page.getByRole('button', { name: t, exact: true })).first().click();
  return 'held upload showed no Saved chip; listed after refresh';
});
await step('Reopen the report with OCR (owner can open)', async () => {
  await page.getByRole('link', { name: 'Review with OCR' }).first().click();
  await page.getByRole('heading', { name: 'Review Extracted Data' }).waitFor({ timeout: 20000 });
  await page.waitForTimeout(3000);
  const body = await page.locator('main').innerText();
  assert(!/Could not preview|Invalid PDF/.test(body), 'preview error shown');
});
await step('Private PDF: second account and signed-out visitor are refused', async () => {
  const obj = encodeURIComponent(seed.object);
  const owner = await (await fetch(`${ST}/${obj}?alt=media`, { headers: { Authorization: 'Bearer ' + await idToken(DEMO) } })).status;
  const other = await (await fetch(`${ST}/${obj}?alt=media`, { headers: { Authorization: 'Bearer ' + await idToken(OTHER) } })).status;
  const anon = await (await fetch(`${ST}/${obj}?alt=media`)).status;
  assert(owner === 200 && other === 403 && anon === 403, `owner ${owner}, other ${other}, signed-out ${anon}`);
  return `owner ${owner}, other account ${other}, signed-out ${anon}`;
});
await step('Profile photo: add, failed replacement keeps old, replace, survives new sign-in', async () => {
  await page.goto(BASE + '/account');
  const edit = page.getByRole('button', { name: 'Edit photo' }).first();
  const dialog = page.getByRole('dialog');
  await edit.click(); await page.getByTestId('photo-input').setInputFiles(path.join(here, 'photo-blue.png'));
  await dialog.getByRole('button', { name: 'Save photo' }).click(); await dialog.waitFor({ state: 'hidden', timeout: 20000 });
  const img = page.locator('.dashboard-account summary').getByAltText('Your profile photo');
  await img.waitFor({ timeout: 15000 }); const first = await img.getAttribute('src');
  await page.route('**/v0/b/demo-medlink.appspot.com/o?**', r => ['POST', 'PUT'].includes(r.request().method()) ? r.fulfill({ status: 403, json: { error: { message: 'Synthetic upload failure' } } }) : r.continue());
  await edit.click(); await page.getByTestId('photo-input').setInputFiles(path.join(here, 'photo-teal.png'));
  await dialog.getByRole('button', { name: 'Save photo' }).click();
  await dialog.getByRole('alert').waitFor({ timeout: 15000 });
  await page.unroute('**/v0/b/demo-medlink.appspot.com/o?**');
  await dialog.getByRole('button', { name: 'Cancel' }).click(); await dialog.getByRole('button', { name: 'Close' }).click();
  assert(await img.getAttribute('src') === first, 'old photo changed after a failed replacement');
  await edit.click(); await page.getByTestId('photo-input').setInputFiles(path.join(here, 'photo-teal.png'));
  await dialog.getByRole('button', { name: 'Save photo' }).click(); await dialog.waitFor({ state: 'hidden', timeout: 20000 });
  await page.waitForFunction(s => document.querySelector('.dashboard-account summary img')?.getAttribute('src') !== s, first, { timeout: 15000 });
  const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 } }); if (process.env.OFFLINE) await localOnly(c2); const p2 = await c2.newPage();
  await signIn(p2, DEMO); await p2.locator('.dashboard-account summary').getByAltText('Your profile photo').waitFor({ timeout: 15000 });
  await c2.close();
});
await step('Signed-out emergency link shows shared fields, no photo, no motion', async () => {
  const r = await openSignedOut(seed.token);
  assert(/Layla Hassan/.test(r.text) && /Penicillin/.test(r.text), 'shared fields missing');
  assert(r.photo === 0 && r.motion === 0, `photo ${r.photo}, motion elements ${r.motion}`);
});
await step('Revocation: replacing the link makes the old one unavailable; stop sharing hides the new one', async () => {
  const call = (fn) => page.evaluate(async ({ fn, uid }) => { const api = await import('/src/emergency-data.js'); const v = await api[fn](uid); return v?.token ?? null; }, { fn, uid: seed.uid });
  await page.goto(BASE + '/account');
  const fresh = await call('rotateEmergencyToken');
  const old = await openSignedOut(seed.token); const now = await openSignedOut(fresh);
  assert(/unavailable/i.test(old.text) && !/Layla/.test(old.text), 'old link still shows data');
  assert(/Layla Hassan/.test(now.text), 'new link does not work');
  await call('withdrawEmergencyConsent');
  const after = await openSignedOut(fresh);
  assert(/unavailable/i.test(after.text) && !/Layla/.test(after.text), 'link still shows data after stop sharing');
  await page.reload(); await page.getByText(/Sharing off/).first().waitFor({ timeout: 15000 });
  return 'old token unavailable, new token worked, then unavailable after stop sharing; Home shows Sharing off';
});
if (process.env.OFFLINE) await step('No request left this machine', async () => { assert(blocked.length === 0, 'blocked: ' + [...new Set(blocked)].join(', ')); });
await step('No page errors during the rehearsal', async () => { assert(errors.length === 0, errors.join(' | ')); });
await browser.close();
console.log(`\n${results.length - failed}/${results.length} steps passed`);
process.exit(failed ? 1 : 0);
