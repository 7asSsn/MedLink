// Phase 1 emergency data contract: Firestore rules and the data-access module, against the
// local emulators only, with synthetic identities and synthetic medical values.
import { expect, test } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { AUTH, FIRESTORE, STORAGE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const database = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)';
const documents = `${database}/documents`;
const admin = { Authorization: 'Bearer owner' }; // emulator-only rules bypass, used to inspect state
const password = 'SyntheticEmergency8!';
const name = path => `projects/demo-medlink/databases/(default)/documents/${path}`;
const newToken = () => randomBytes(32).toString('base64url');

const emergency = {
  fullName: 'Synthetic Patient',
  bloodType: 'O+',
  allergies: { a1: { type: 'Food', name: 'Synthetic peanut', severity: 'Severe' } },
  conditions: { c1: { name: 'Asthma' }, c2: { name: 'Other', detail: 'Synthetic condition' } },
  medications: { m1: { name: 'Synthetic medicine', dose: '5 mg', schedule: 'Daily' } },
  contacts: { k1: { name: 'Synthetic Contact', relationship: 'Friend', phone: '+12025550100' } },
  responderNote: 'Synthetic note for responders.',
};
const enabled = ['bloodType', 'allergies', 'contacts'];
const project = (values, fields) => Object.fromEntries(fields.filter(f => f in values).map(f => [f, values[f]]));

function encode(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === 'number') return { doubleValue: value };
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  return { mapValue: { fields: fields(value) } };
}
const fields = object => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

async function account(request, { seed = true } = {}) {
  const email = `emergency-${randomUUID()}@example.test`;
  const created = await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  expect(created.ok()).toBeTruthy();
  const { localId: uid } = await created.json();
  expect((await request.post(`${accounts}:update?key=demo-key`, {
    headers: admin, data: { localId: uid, emailVerified: true },
  })).ok()).toBeTruthy();
  const signedIn = await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } });
  const { idToken } = await signedIn.json();
  const owner = { email, uid, headers: { Authorization: `Bearer ${idToken}` } };
  if (!seed) return owner;
  // Seed an ordinary private profile document, as onboarding does.
  expect((await request.patch(`${documents}/patients/${uid}`, {
    headers: owner.headers, data: { fields: fields({ syntheticFixture: true }) },
  })).ok()).toBeTruthy();
  return owner;
}

const commit = (request, headers, writes) => request.post(`${documents}:commit`, { headers, data: { writes } });
const ownerCreate = (token, uid) => ({
  update: { name: name(`emergencyOwners/${token}`), fields: fields({ uid, revoked: false }) },
});
const ownerRevoke = token => ({
  update: { name: name(`emergencyOwners/${token}`), fields: fields({ revoked: true }) }, updateMask: { fieldPaths: ['revoked'] },
});
const publicSet = (token, data) => ({
  update: { name: name(`emergencyProfiles/${token}`), fields: fields({ ...data, schemaVersion: 1 }) },
  updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
});
const publicDelete = token => ({ delete: name(`emergencyProfiles/${token}`) });
const patientSet = (uid, values, sharing, { consentNow = true } = {}) => ({
  update: { name: name(`patients/${uid}`), fields: fields({ emergency: values, sharing }) },
  updateMask: { fieldPaths: ['emergency', 'sharing'] },
  ...(consentNow ? { updateTransforms: [{ fieldPath: 'sharing.consentedAt', setToServerValue: 'REQUEST_TIME' }] } : {}),
});
const consented = (token, fieldsEnabled = enabled) => ({ consent: true, consentVersion: 1, enabledFields: fieldsEnabled, token });

/** A complete, valid publication batch built without the client module. */
function publishWrites(uid, token, { values = emergency, fieldsEnabled = enabled, publicData, sharing } = {}) {
  return [
    ownerCreate(token, uid),
    publicSet(token, publicData ?? project(values, fieldsEnabled)),
    patientSet(uid, values, sharing ?? consented(token, fieldsEnabled)),
  ];
}

const readPublic = (request, token, headers = {}) => request.get(`${documents}/emergencyProfiles/${token}`, { headers });
const adminGet = async (request, path) => {
  const response = await request.get(`${documents}/${path}`, { headers: admin });
  return response.ok() ? (await response.json()).fields : null;
};
const sharingToken = async (request, uid) => (await adminGet(request, `patients/${uid}`))?.sharing?.mapValue.fields.token.stringValue ?? null;

/** Signs in through the real Firebase client in the browser and returns a module caller. */
async function client(page, owner) {
  await page.goto('/assessment', { waitUntil: 'networkidle' });
  expect(await page.evaluate(async ({ email, password }) => {
    const auth = await import('/src/auth.js');
    const { db } = await import('/src/patient-data.js');
    // Never run these fixtures against a cloud project or the Pages preview.
    if (!auth.useEmulators || auth.pagesPreview || !db.app.options.projectId.startsWith('demo-')) return false;
    await auth.authenticate('login', { email, password });
    return true;
  }, { email: owner.email, password })).toBe(true);
  return (fn, ...args) => page.evaluate(async ({ fn, args }) => {
    const api = await import('/src/emergency-data.js');
    try {
      return { value: await api[fn](...args) };
    } catch (error) {
      return { error: error.code, message: error.message };
    }
  }, { fn, args });
}

test('sharing is off by default and cannot be enabled without consent and a matching projection', async ({ page, request }) => {
  const owner = await account(request);
  expect(await adminGet(request, `patients/${owner.uid}`)).not.toHaveProperty('sharing');
  const call = await client(page, owner);
  expect((await call('publishEmergencyProfile', owner.uid, { consent: false, emergency, enabledFields: enabled })).error)
    .toBe('emergency/consent-required');
  expect((await call('publishEmergencyProfile', owner.uid, { emergency, enabledFields: enabled })).error)
    .toBe('emergency/consent-required');

  const token = newToken();
  // Consent recorded without an ownership record or public projection.
  expect((await commit(request, owner.headers, [patientSet(owner.uid, emergency, consented(token))])).status()).toBe(403);
  // A new private record may not start with consent.
  const fresh = await account(request);
  expect((await request.patch(`${documents}/patients/${fresh.uid}?updateMask.fieldPaths=sharing`, {
    headers: fresh.headers, data: { fields: fields({ sharing: { consent: true, consentVersion: 1, consentedAt: new Date(), enabledFields: ['bloodType'], token: null } }) },
  })).status()).toBe(403);
  // A correctly formed direct batch is accepted, proving the rejections above are caused by the rules.
  expect((await commit(request, owner.headers, publishWrites(owner.uid, token))).status()).toBe(200);
});

test('published profiles expose only enabled allowlisted fields and cannot be listed', async ({ page, browser, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const published = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  expect(published.error).toBeUndefined();
  const { token } = published.value;
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

  const response = await readPublic(request, token);
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(Object.keys(JSON.parse(body).fields).sort()).toEqual(['allergies', 'bloodType', 'contacts', 'schemaVersion', 'updatedAt']);
  for (const secret of [owner.uid, owner.email, 'Synthetic Patient', 'Synthetic note', 'Asthma', 'Synthetic medicine', 'syntheticFixture']) {
    expect(body).not.toContain(secret);
  }

  // No listing, no queries, no access to private or ownership records.
  expect((await request.get(`${documents}/emergencyProfiles`)).status()).toBe(403);
  expect((await request.get(`${documents}/emergencyProfiles`, { headers: owner.headers })).status()).toBe(403);
  expect((await request.post(`${documents}:runQuery`, {
    data: { structuredQuery: { from: [{ collectionId: 'emergencyProfiles' }] } },
  })).status()).toBe(403);
  for (const headers of [{}, owner.headers]) {
    expect((await request.get(`${documents}/emergencyOwners/${token}`, { headers })).status()).toBe(403);
    expect((await request.get(`${documents}/emergencyOwners`, { headers })).status()).toBe(403);
  }
  expect((await request.get(`${documents}/patients/${owner.uid}`)).status()).toBe(403);
  expect((await readPublic(request, newToken())).status()).toBe(403);
  expect((await readPublic(request, 'not-a-token')).status()).toBe(403);

  // Anonymous responder read through the client module.
  const responder = await (await browser.newContext()).newPage();
  await responder.goto('/assessment');
  const read = await responder.evaluate(async token => (await import('/src/emergency-data.js')).readEmergencyProfile(token), token);
  expect(read.profile).toEqual(project(emergency, enabled));
  expect(await responder.evaluate(async () => (await import('/src/emergency-data.js')).readEmergencyProfile('x'.repeat(43)))).toBeNull();
});

test('another account cannot take over, edit, delete or reassign a known token', async ({ page, request }) => {
  const victim = await account(request);
  const attacker = await account(request);
  const { value: { token } } = await (await client(page, victim))('publishEmergencyProfile', victim.uid, { consent: true, emergency, enabledFields: enabled });
  const forged = { bloodType: 'AB+' };

  expect((await commit(request, attacker.headers, [publicSet(token, forged)])).status()).toBe(403);
  expect((await commit(request, attacker.headers, [publicDelete(token)])).status()).toBe(403);
  expect((await request.delete(`${documents}/emergencyProfiles/${token}`, { headers: attacker.headers })).status()).toBe(403);
  expect((await commit(request, attacker.headers, [ownerCreate(token, attacker.uid)])).status()).toBe(403);
  expect((await commit(request, attacker.headers, [ownerRevoke(token)])).status()).toBe(403);
  // Point the attacker's own private record at the victim's token and publish over it.
  expect((await commit(request, attacker.headers, [
    publicSet(token, { bloodType: 'AB+' }),
    patientSet(attacker.uid, { bloodType: 'AB+' }, consented(token, ['bloodType'])),
  ])).status()).toBe(403);
  expect((await commit(request, attacker.headers, publishWrites(attacker.uid, token, { values: { bloodType: 'AB+' }, fieldsEnabled: ['bloodType'] }))).status()).toBe(403);
  // Retiring the victim's token from the attacker's account.
  expect((await commit(request, attacker.headers, [publicDelete(token), ownerRevoke(token)])).status()).toBe(403);

  const response = await readPublic(request, token);
  expect(response.status()).toBe(200);
  expect((await response.json()).fields.bloodType.stringValue).toBe('O+');
  expect((await adminGet(request, `emergencyOwners/${token}`)).uid.stringValue).toBe(victim.uid);
});

test('direct writes with invalid nested values, unlisted fields or forged projections are rejected', async ({ request }) => {
  const owner = await account(request);
  const reject = async (description, writes) => {
    expect((await commit(request, owner.headers, writes)).status(), description).toBe(403);
  };
  const variants = {
    'sixth allergy slot': { allergies: { ...emergency.allergies, a6: emergency.allergies.a1 } },
    'unknown slot name': { allergies: { first: emergency.allergies.a1 } },
    'unsupported severity': { allergies: { a1: { ...emergency.allergies.a1, severity: 'Deadly' } } },
    'extra nested key': { allergies: { a1: { ...emergency.allergies.a1, notes: 'x' } } },
    'missing nested key': { allergies: { a1: { name: 'Synthetic peanut' } } },
    'overlong name': { allergies: { a1: { ...emergency.allergies.a1, name: 'x'.repeat(61) } } },
    'whitespace name': { allergies: { a1: { ...emergency.allergies.a1, name: '   ' } } },
    'wrong value type': { allergies: { a1: { ...emergency.allergies.a1, name: 7 } } },
    'empty group': { allergies: {} },
    'Other condition without detail': { conditions: { c1: { name: 'Other' } } },
    'detail on a listed condition': { conditions: { c1: { name: 'Asthma', detail: 'x' } } },
    'unknown condition': { conditions: { c1: { name: 'Synthetic' } } },
    'invalid phone': { contacts: { k1: { ...emergency.contacts.k1, phone: '0100' } } },
    'Other relationship without description': { contacts: { k1: { ...emergency.contacts.k1, relationship: 'Other' } } },
    'fourth contact slot': { contacts: { ...emergency.contacts, k4: emergency.contacts.k1 } },
    'unknown blood type': { bloodType: 'Z' },
    'overlong note': { responderNote: 'x'.repeat(501) },
  };
  // Each case changes one field group so a denial can only come from that group's validation.
  for (const [description, change] of Object.entries(variants)) {
    const values = { bloodType: 'O+', ...change };
    await reject(description, publishWrites(owner.uid, newToken(), { values, fieldsEnabled: [...new Set(['bloodType', ...Object.keys(change)])] }));
  }
  // Positive controls: the valid value of every group is accepted in the same request shape.
  for (const field of Object.keys(emergency)) {
    const control = await account(request);
    const values = { bloodType: 'O+', [field]: emergency[field] };
    expect((await commit(request, control.headers, publishWrites(control.uid, newToken(), { values, fieldsEnabled: Object.keys(values) }))).status(), field).toBe(200);
  }

  await reject('non-allowlisted enabled field', publishWrites(owner.uid, newToken(), { fieldsEnabled: ['bloodType', 'address'] }));
  await reject('duplicate enabled field', publishWrites(owner.uid, newToken(), { fieldsEnabled: ['bloodType', 'bloodType'] }));
  await reject('private extra emergency field', publishWrites(owner.uid, newToken(), { values: { ...emergency, address: 'x' } }));
  await reject('public field outside the hardcoded allowlist',
    publishWrites(owner.uid, newToken(), { publicData: { ...project(emergency, enabled), assessment: 'Low' } }));
  await reject('public patient identifier',
    publishWrites(owner.uid, newToken(), { publicData: { ...project(emergency, enabled), uid: owner.uid } }));
  await reject('public value differs from private value',
    publishWrites(owner.uid, newToken(), { publicData: { ...project(emergency, enabled), bloodType: 'AB+' } }));
  await reject('enabled field missing from projection',
    publishWrites(owner.uid, newToken(), { publicData: project(emergency, ['bloodType']) }));
  await reject('empty projection', publishWrites(owner.uid, newToken(), { fieldsEnabled: [] }));
  await reject('malformed token', publishWrites(owner.uid, 'short-token'));
  const token = newToken();
  const [owned, , patient] = publishWrites(owner.uid, token);
  await reject('client-supplied updatedAt', [owned, {
    update: { name: name(`emergencyProfiles/${token}`), fields: fields({ ...project(emergency, enabled), schemaVersion: 1, updatedAt: new Date() }) },
  }, patient]);
  await reject('ownership record for another uid', publishWrites(owner.uid, token).map((write, i) => i ? write : ownerCreate(token, 'someone-else')));
  expect((await commit(request, owner.headers, publishWrites(owner.uid, token))).status()).toBe(200);
});

test('consent withdrawal and field changes must update the public projection atomically', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const { value: { token } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  const reject = async (description, writes) => {
    expect((await commit(request, owner.headers, writes)).status(), description).toBe(403);
  };

  const withdrawn = { consent: false, enabledFields: [], token: null };
  await reject('withdraw consent and keep the public profile', [patientSet(owner.uid, emergency, withdrawn, { consentNow: false })]);
  await reject('withdraw consent and revoke but keep the public profile', [patientSet(owner.uid, emergency, withdrawn, { consentNow: false }), ownerRevoke(token)]);
  await reject('withdraw consent and delete the profile without revoking', [patientSet(owner.uid, emergency, withdrawn, { consentNow: false }), publicDelete(token)]);
  await reject('consent false while keeping the token', [patientSet(owner.uid, emergency, { consent: false, enabledFields: [], token }, { consentNow: false })]);
  await reject('delete the public profile while the private record still publishes it', [publicDelete(token)]);
  await reject('disable a field and keep its public value',
    [patientSet(owner.uid, emergency, consented(token, ['bloodType', 'contacts']))]);
  await reject('publish a disabled field',
    [publicSet(token, { ...project(emergency, enabled), fullName: emergency.fullName })]);
  await reject('change a private value and leave the public value stale',
    [patientSet(owner.uid, { ...emergency, bloodType: 'A+' }, consented(token))]);
  await reject('change a public value without the private value', [publicSet(token, { ...project(emergency, enabled), bloodType: 'A+' })]);
  expect((await readPublic(request, token)).status()).toBe(200);
  // Positive control: the same field change succeeds when both sides change together.
  const narrower = ['bloodType', 'contacts'];
  expect((await commit(request, owner.headers, [
    publicSet(token, project(emergency, narrower)), patientSet(owner.uid, emergency, consented(token, narrower)),
  ])).status()).toBe(200);

  // The module updates both sides together.
  const narrowed = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: ['bloodType'] });
  expect(narrowed.value.token).toBe(token);
  expect(Object.keys((await (await readPublic(request, token)).json()).fields).sort()).toEqual(['bloodType', 'schemaVersion', 'updatedAt']);

  expect((await call('withdrawEmergencyConsent', owner.uid)).error).toBeUndefined();
  expect((await readPublic(request, token)).status()).toBe(403);
  expect(await adminGet(request, `emergencyProfiles/${token}`)).toBeNull();
  expect((await adminGet(request, `emergencyOwners/${token}`)).revoked.booleanValue).toBe(true);
  const sharing = (await adminGet(request, `patients/${owner.uid}`)).sharing.mapValue.fields;
  expect(sharing.consent.booleanValue).toBe(false);
  expect(sharing.token).toEqual({ nullValue: null });
  expect(sharing.enabledFields.arrayValue.values ?? []).toEqual([]);
});

test('revoked and rotated tokens never grant access again', async ({ page, request }) => {
  const owner = await account(request);
  const attacker = await account(request);
  const call = await client(page, owner);
  const { value: { token: first } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  const rotated = await call('rotateEmergencyToken', owner.uid);
  const second = rotated.value.token;
  expect(second).not.toBe(first);
  expect((await readPublic(request, first)).status()).toBe(403);
  expect((await readPublic(request, second)).status()).toBe(200);

  for (const actor of [owner, attacker]) {
    expect((await commit(request, actor.headers, publishWrites(actor.uid, first))).status()).toBe(403);
    expect((await commit(request, actor.headers, [ownerCreate(first, actor.uid)])).status()).toBe(403);
    expect((await commit(request, actor.headers, [{
      update: { name: name(`emergencyOwners/${first}`), fields: fields({ revoked: false }) }, updateMask: { fieldPaths: ['revoked'] },
    }])).status()).toBe(403);
    expect((await request.delete(`${documents}/emergencyOwners/${first}`, { headers: actor.headers })).status()).toBe(403);
  }
  // Switching the owner back to the retired token in one batch is also refused.
  const switchTo = token => [
    publicSet(token, project(emergency, enabled)), patientSet(owner.uid, emergency, consented(token)),
    publicDelete(second), ownerRevoke(second),
  ];
  expect((await commit(request, owner.headers, switchTo(first))).status()).toBe(403);
  // Positive control: the identical rotation to a never-used token is accepted.
  const third = newToken();
  expect((await commit(request, owner.headers, [ownerCreate(third, owner.uid), ...switchTo(third)])).status()).toBe(200);
  expect((await readPublic(request, second)).status()).toBe(403);
  expect((await adminGet(request, `emergencyOwners/${first}`)).revoked.booleanValue).toBe(true);
  expect(await adminGet(request, `emergencyProfiles/${first}`)).toBeNull();

  await call('withdrawEmergencyConsent', owner.uid);
  const republished = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  expect([first, second]).not.toContain(republished.value.token);
  for (const old of [first, second]) expect((await readPublic(request, old)).status()).toBe(403);
});

test('concurrent publication and rotation leave exactly one live token', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const settle = calls => page.evaluate(async calls => {
    const api = await import('/src/emergency-data.js');
    return Promise.all(calls.map(([fn, ...args]) => api[fn](...args)
      .then(value => ({ value }), error => ({ error: error.code, message: error.message }))));
  }, calls);
  const publish = ['publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled }];

  async function assertSingleLive(results, previous = []) {
    expect(results.some(result => result.value)).toBe(true);
    const live = await sharingToken(request, owner.uid);
    expect((await readPublic(request, live)).status()).toBe(200);
    const issued = [...previous, ...results.flatMap(result => result.value ? [result.value.token] : [])];
    for (const token of issued.filter(token => token !== live)) {
      expect((await readPublic(request, token)).status()).toBe(403);
      expect(await adminGet(request, `emergencyProfiles/${token}`)).toBeNull();
    }
    for (const result of results.filter(result => result.error)) {
      expect(['emergency/rejected']).toContain(result.error);
      for (const token of issued) expect(result.message).not.toContain(token);
    }
    return live;
  }

  const firstLive = await assertSingleLive(await settle([publish, publish]));
  await assertSingleLive(await settle([
    ['rotateEmergencyToken', owner.uid], ['rotateEmergencyToken', owner.uid], ['rotateEmergencyToken', owner.uid],
  ]), [firstLive]);
  await assertSingleLive(await settle([['rotateEmergencyToken', owner.uid], publish]));
  expect((await call('withdrawEmergencyConsent', owner.uid)).error).toBeUndefined();
  expect(await sharingToken(request, owner.uid)).toBeNull();
});

test('deleting the private record cannot leave a readable emergency profile', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const { value: { token } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  const patient = name(`patients/${owner.uid}`);

  expect((await request.delete(`${documents}/patients/${owner.uid}`, { headers: owner.headers })).status()).toBe(403);
  expect((await commit(request, owner.headers, [{ delete: patient }, publicDelete(token)])).status()).toBe(403);
  expect((await commit(request, owner.headers, [{ delete: patient }, publicDelete(token), ownerRevoke(token)])).status()).toBe(200);
  expect((await readPublic(request, token)).status()).toBe(403);
  expect((await adminGet(request, `emergencyOwners/${token}`)).revoked.booleanValue).toBe(true);

  // A private record removed outside the rules (for example by an administrator) still leaves the
  // orphaned projection unreadable, because reads re-check the owner's current private record.
  const other = await account(request);
  const otherCall = await client(page, other);
  const { value: { token: orphan } } = await otherCall('publishEmergencyProfile', other.uid, { consent: true, emergency, enabledFields: enabled });
  expect((await request.delete(`${documents}/patients/${other.uid}`, { headers: admin })).ok()).toBeTruthy();
  expect(await adminGet(request, `emergencyProfiles/${orphan}`)).not.toBeNull();
  expect((await readPublic(request, orphan)).status()).toBe(403);
});

test('the create path cannot start with consent, a token or invalid emergency values', async ({ request }) => {
  const create = async (owner, data) => (await request.patch(`${documents}/patients/${owner.uid}?currentDocument.exists=false`, {
    headers: owner.headers, data: { fields: fields(data) },
  })).status();
  const token = newToken();
  const cases = {
    'consent true': { sharing: { consent: true, consentVersion: 1, consentedAt: new Date(), enabledFields: ['bloodType'], token: null } },
    'token without consent': { sharing: { consent: false, enabledFields: [], token } },
    'enabled fields without consent': { sharing: { consent: false, enabledFields: ['bloodType'], token: null } },
    'consent metadata without consent': { sharing: { consent: false, consentVersion: 1, enabledFields: [], token: null } },
    'invalid emergency value': { emergency: { bloodType: 'Z' } },
    'invalid nested slot': { emergency: { allergies: { a9: { name: 'Synthetic', severity: 'Mild' } } } },
    'non-allowlisted emergency field': { emergency: { address: 'Synthetic' } },
  };
  for (const [description, data] of Object.entries(cases)) {
    expect(await create(await account(request, { seed: false }), data), description).toBe(403);
  }
  // Positive control: a valid private record with sharing off is created.
  expect(await create(await account(request, { seed: false }), {
    emergency: { bloodType: 'O+' }, sharing: { consent: false, enabledFields: [], token: null },
  })).toBe(200);
});

test('stored groups are re-validated on update and consent records cannot be forged', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const { value: { token } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  const reject = async (description, writes) => {
    expect((await commit(request, owner.headers, writes)).status(), description).toBe(403);
  };
  // Change one stored group (projection rewritten to match) while the others stay unchanged.
  const edit = (values, fieldsEnabled = enabled) => [
    publicSet(token, project(values, fieldsEnabled)),
    { update: { name: name(`patients/${owner.uid}`), fields: fields({ emergency: values, sharing: { enabledFields: fieldsEnabled } }) },
      updateMask: { fieldPaths: ['emergency', 'sharing.enabledFields'] } },
  ];
  await reject('invalid edit of a stored slot', edit({ ...emergency, allergies: { a1: { ...emergency.allergies.a1, severity: 'Deadly' } } }));
  await reject('extra slot added to a stored group', edit({ ...emergency, allergies: { ...emergency.allergies, a6: emergency.allergies.a1 } }));
  await reject('extra key added to a stored slot', edit({ ...emergency, contacts: { k1: { ...emergency.contacts.k1, email: 'x' } } }));
  await reject('invalid blood type on a stored record', edit({ ...emergency, bloodType: 'Z' }));
  await reject('invalid unpublished group next to unchanged ones', edit({ ...emergency, medications: { m1: { name: 'x' } } }));

  // Removing or reordering without rewriting the projection is a stale publication.
  const withoutAllergies = { ...emergency };
  delete withoutAllergies.allergies;
  await reject('delete a published group without rewrite', [{
    update: { name: name(`patients/${owner.uid}`), fields: fields({}) }, updateMask: { fieldPaths: ['emergency.allergies'] },
  }]);
  await reject('reorder enabled fields without rewrite', [{
    update: { name: name(`patients/${owner.uid}`), fields: fields({ sharing: { enabledFields: [...enabled].reverse() } }) },
    updateMask: { fieldPaths: ['sharing.enabledFields'] },
  }]);

  // Consent metadata cannot be back-dated or re-versioned without renewing consent.
  await reject('back-dated consent', [{
    update: { name: name(`patients/${owner.uid}`), fields: fields({ sharing: { consentedAt: new Date('2020-01-01T00:00:00Z') } }) },
    updateMask: { fieldPaths: ['sharing.consentedAt'] },
  }]);
  await reject('inflated consent version', [{
    update: { name: name(`patients/${owner.uid}`), fields: fields({ sharing: { consentVersion: 999 } }) },
    updateMask: { fieldPaths: ['sharing.consentVersion'] },
  }]);

  // Positive controls: valid edits, removals and reordering succeed when the projection follows.
  const valid = { ...emergency, allergies: { a1: { ...emergency.allergies.a1, severity: 'Mild' } } };
  expect((await commit(request, owner.headers, edit(valid))).status()).toBe(200);
  expect((await commit(request, owner.headers, edit(withoutAllergies, ['bloodType', 'contacts']))).status()).toBe(200);
  expect((await commit(request, owner.headers, edit(withoutAllergies, ['contacts', 'bloodType']))).status()).toBe(200);
  expect((await readPublic(request, token)).status()).toBe(200);
});

test('withdrawn values are never republished while other values change', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const { value: { token } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  // Record every projection that becomes readable while one call removes allergies, disables
  // contacts and edits blood type.
  const seen = [];
  let polling = true;
  const poll = (async () => {
    while (polling) {
      const response = await readPublic(request, token);
      if (response.ok()) seen.push(Object.keys((await response.json()).fields));
    }
  })();
  const withoutAllergies = { ...emergency, bloodType: 'A+' };
  delete withoutAllergies.allergies;
  const result = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency: withoutAllergies, enabledFields: ['bloodType'] });
  polling = false;
  await poll;
  expect(result.error).toBeUndefined();
  const step1Done = seen.findIndex(keys => !keys.includes('allergies'));
  for (const keys of seen.slice(Math.max(step1Done, 0))) {
    expect(keys).not.toContain('allergies');
    expect(keys).not.toContain('contacts');
  }
  expect(Object.keys((await (await readPublic(request, token)).json()).fields).sort()).toEqual(['bloodType', 'schemaVersion', 'updatedAt']);
  expect((await adminGet(request, `patients/${owner.uid}`)).emergency.mapValue.fields).not.toHaveProperty('allergies');
});

test('withdrawal stays first even when the only shared field is replaced', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const { value: { token } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: ['allergies'] });
  const seen = [];
  let polling = true;
  const poll = (async () => {
    while (polling) {
      const response = await readPublic(request, token);
      if (response.ok()) seen.push(Object.keys((await response.json()).fields));
    }
  })();
  // Remove the only shared group and share only a changed value (and a removed group) instead.
  const next = { ...emergency, responderNote: 'Synthetic replacement note.' };
  delete next.allergies;
  delete next.medications;
  const result = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency: next, enabledFields: ['medications', 'responderNote'] });
  polling = false;
  await poll;
  expect(result.error).toBeUndefined();
  const firstWithout = seen.findIndex(keys => !keys.includes('allergies'));
  for (const keys of seen.slice(Math.max(firstWithout, 0))) expect(keys).not.toContain('allergies');
  expect(Object.keys((await (await readPublic(request, token)).json()).fields).sort()).toEqual(['responderNote', 'schemaVersion', 'updatedAt']);
  // Consent version is pinned to the approved consent text.
  expect((await commit(request, owner.headers, [{
    update: { name: name(`patients/${owner.uid}`), fields: fields({ sharing: { consentVersion: 2 } }) },
    updateMask: { fieldPaths: ['sharing.consentVersion'] },
    updateTransforms: [{ fieldPath: 'sharing.consentedAt', setToServerValue: 'REQUEST_TIME' }],
  }])).status()).toBe(403);
});

test('a maximum-size record publishes, updates, rotates and reads within the rules budget', async ({ page, request }) => {
  const owner = await account(request);
  const call = await client(page, owner);
  const x = length => 'x'.repeat(length);
  const slots = (prefix, count, item) => Object.fromEntries(Array.from({ length: count }, (_, i) => [prefix + (i + 1), item(i)]));
  const maximum = {
    fullName: x(100),
    bloodType: 'AB−',
    allergies: slots('a', 5, i => ({ type: 'Other', name: x(59) + i, severity: 'Severe' })),
    conditions: slots('c', 7, i => ({ name: 'Other', detail: x(59) + i })),
    medications: slots('m', 5, i => ({ name: x(59) + i, dose: x(40), schedule: x(60) })),
    contacts: slots('k', 3, i => ({ name: x(59) + i, relationship: 'Other', relationshipOther: x(40), phone: '+12025550' + (100 + i) })),
    responderNote: x(500),
  };
  const all = Object.keys(maximum);
  const published = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency: maximum, enabledFields: all });
  expect(published.error).toBeUndefined();
  const { token } = published.value;
  const read = async () => (await readPublic(request, token)).json();
  expect(Object.keys((await read()).fields).sort()).toEqual([...all, 'schemaVersion', 'updatedAt'].sort());

  // Several groups change at once; removed groups disappear and the projection follows every step.
  const edited = { ...maximum, allergies: { a1: { name: 'Synthetic latex', severity: 'Mild' } }, medications: undefined, responderNote: undefined };
  delete edited.medications;
  delete edited.responderNote;
  const updated = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency: edited, enabledFields: ['bloodType', 'allergies', 'medications'] });
  expect(updated.value.token).toBe(token);
  const fieldsAfter = (await read()).fields;
  expect(Object.keys(fieldsAfter).sort()).toEqual(['allergies', 'bloodType', 'schemaVersion', 'updatedAt']);
  expect(fieldsAfter.allergies.mapValue.fields.a1.mapValue.fields.name.stringValue).toBe('Synthetic latex');
  const privateRecord = await adminGet(request, `patients/${owner.uid}`);
  expect(Object.keys(privateRecord.emergency.mapValue.fields).sort()).toEqual(['allergies', 'bloodType', 'conditions', 'contacts', 'fullName']);

  const rotated = await call('rotateEmergencyToken', owner.uid);
  expect(rotated.error).toBeUndefined();
  expect((await readPublic(request, rotated.value.token)).status()).toBe(200);
  expect((await readPublic(request, token)).status()).toBe(403);
});

test('tokens are random, well formed and never written to the console', async ({ page, request }) => {
  const owner = await account(request);
  const messages = [];
  page.on('console', message => messages.push(message.text()));
  page.on('pageerror', error => messages.push(error.message));
  const call = await client(page, owner);
  const tokens = await page.evaluate(async () => {
    const { createEmergencyToken } = await import('/src/emergency-data.js');
    return Array.from({ length: 500 }, createEmergencyToken);
  });
  expect(new Set(tokens).size).toBe(500);
  for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

  const issued = [];
  issued.push((await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled })).value.token);
  issued.push((await call('rotateEmergencyToken', owner.uid)).value.token);
  await call('withdrawEmergencyConsent', owner.uid);
  const failure = await call('rotateEmergencyToken', owner.uid);
  expect(failure.error).toBe('emergency/not-published');
  for (const token of issued) {
    expect(messages.join('\n')).not.toContain(token);
    expect(failure.message).not.toContain(token);
  }
  const source = await readFile(new URL('../src/emergency-data.js', import.meta.url), 'utf8');
  expect(source).not.toMatch(/console\.|analytics|logEvent/);
});

test('demo deletion reauthenticates and removes only the owner, files and public link', async ({ page, request }) => {
  const owner = await account(request), other = await account(request);
  const call = await client(page, owner);
  const { value: { token } } = await call('publishEmergencyProfile', owner.uid, { consent: true, emergency, enabledFields: enabled });
  const urls = ['reports/demo.pdf', 'profile/photo-12345678'].map(file =>
    STORAGE + '/v0/b/demo-medlink.appspot.com/o/' + encodeURIComponent('patients/' + owner.uid + '/' + file));
  for (const url of urls) {
    expect((await request.post(url, { headers: { ...owner.headers, 'Content-Type': url.endsWith('pdf') ? 'application/pdf' : 'image/png' }, data: 'synthetic' })).ok()).toBe(true);
  }
  const remove = (uid, pass) => page.evaluate(async ([id, pw]) => {
    const { deleteDemo } = await import('/src/delete-demo.js');
    return deleteDemo(id, pw).then(() => 'removed', e => e.code || 'blocked');
  }, [uid, pass]);
  expect(await remove(other.uid, password)).toBe('blocked');
  expect(await remove(owner.uid, 'incorrect')).not.toBe('removed');
  expect((await readPublic(request, token)).status()).toBe(200);
  const list = STORAGE + '/v0/b/demo-medlink.appspot.com/o?delimiter=%2F&prefix=' + encodeURIComponent('patients/' + owner.uid + '/profile/');
  expect((await request.get(list, { headers: other.headers })).status()).toBe(403);
  // Reject listing after revocation. Keep the login and patient document available for retry.
  const deny = route => route.fulfill({ status: 403, contentType: 'application/json', body: '{}' });
  await page.route(STORAGE + '/**', deny);
  expect(await remove(owner.uid, password)).toBe('storage/unauthorized');
  await page.unroute(STORAGE + '/**', deny);
  expect((await readPublic(request, token)).status()).toBe(403);
  expect(await adminGet(request, 'patients/' + owner.uid)).not.toBeNull();
  expect(await remove(owner.uid, password)).toBe('removed');
  expect((await readPublic(request, token)).status()).toBe(403);
  expect(await adminGet(request, 'patients/' + owner.uid)).toBeNull();
  expect(await adminGet(request, 'patients/' + other.uid)).not.toBeNull();
  for (const url of urls) expect((await request.get(url, { headers: admin })).status()).toBe(404);
  expect((await request.post(accounts + ':signInWithPassword?key=demo-key', { data: { email: owner.email, password, returnSecureToken: true } })).status()).toBe(400);
});
