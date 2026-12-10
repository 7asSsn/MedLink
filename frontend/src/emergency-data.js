// Emergency profile data access (Phase 1, no UI).
//
// The NFC tag carries a bearer URL whose secret is a 256-bit token. Anyone holding the URL can read
// the published projection; a web page cannot prove physical possession of the card. Minimal
// allowlisted data, default-off consent, revocation and rotation limit that exposure.
//
// Firestore rules are the authority (see firestore.rules). This module mirrors them so honest
// clients fail early, and performs every state change as one atomic batch.
//
// Never log or report tokens: errors carry a fixed code and message only.
import { deleteField, doc, getDocFromServer, serverTimestamp, writeBatch } from 'firebase/firestore';
import { z } from 'zod';
import { db } from './patient-data';

export const EMERGENCY_FIELDS = Object.freeze(['fullName', 'bloodType', 'allergies', 'conditions', 'medications', 'contacts', 'responderNote']);
export const CONSENT_VERSION = 1;
const SCHEMA_VERSION = 1;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const text = (min, max) => z.string().min(min).max(max).regex(/\S/);
const slots = (prefix, count, item) => z.strictObject(Object.fromEntries(
  Array.from({ length: count }, (_, i) => [prefix + (i + 1), item.optional()]),
)).refine(group => Object.keys(group).length > 0, 'At least one entry is required.');

const allergy = z.strictObject({
  type: z.enum(['Medication', 'Food', 'Insect', 'Environmental', 'Other']).optional(),
  name: text(1, 60),
  severity: z.enum(['Mild', 'Moderate', 'Severe']),
});
const condition = z.strictObject({
  name: z.enum(['Diabetes', 'High Blood Pressure', 'Heart Disease', 'Asthma', 'Epilepsy', 'Kidney Problem', 'Other']),
  detail: text(1, 60).optional(),
}).refine(c => (c.name === 'Other') === (c.detail !== undefined), 'Detail is required only for Other.');
const medication = z.strictObject({ name: text(1, 60), dose: text(1, 40), schedule: text(1, 60) });
const contact = z.strictObject({
  name: text(1, 60),
  relationship: z.enum(['Parent', 'Spouse', 'Sibling', 'Child', 'Friend', 'Other']),
  relationshipOther: text(1, 40).optional(),
  phone: z.string().regex(/^\+[1-9][0-9]{6,14}$/),
}).refine(k => (k.relationship === 'Other') === (k.relationshipOther !== undefined), 'Describe Other relationships only.');

export const emergencySchema = z.strictObject({
  fullName: text(1, 100).optional(),
  bloodType: z.enum(['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Unknown']).optional(),
  allergies: slots('a', 5, allergy).optional(),
  conditions: slots('c', 7, condition).optional(),
  medications: slots('m', 5, medication).optional(),
  contacts: slots('k', 3, contact).optional(),
  responderNote: text(1, 500).optional(),
});

const messages = {
  'emergency/consent-required': 'Explicit consent is required before emergency data can be shared.',
  'emergency/invalid-data': 'The emergency information is incomplete or invalid.',
  'emergency/invalid-fields': 'Choose at least one supported field with information to share.',
  'emergency/profile-missing': 'Save your medical profile before sharing emergency information.',
  'emergency/not-published': 'Emergency sharing is not active.',
  'emergency/rejected': 'The change was rejected. Reload your sharing settings and try again.',
  'emergency/unavailable': 'The sharing service is unavailable. Check your connection and try again.',
};

export class EmergencyDataError extends Error {
  constructor(code) {
    super(messages[code]);
    this.name = 'EmergencyDataError';
    this.code = code;
  }
}

function fail(error) {
  if (error instanceof EmergencyDataError) throw error;
  // Do not forward Firebase messages: they can include document paths that contain a token.
  throw new EmergencyDataError(error?.code === 'permission-denied' ? 'emergency/rejected' : 'emergency/unavailable');
}

export function createEmergencyToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const isEmergencyToken = token => typeof token === 'string' && TOKEN_PATTERN.test(token);

const patientRef = uid => doc(db, 'patients', uid);
const ownerRef = token => doc(db, 'emergencyOwners', token);
const publicRef = token => doc(db, 'emergencyProfiles', token);
const disabledSharing = () => ({ consent: false, enabledFields: [], token: null });

/** Public projection: only enabled allowlisted fields that have a value. */
export function projectEmergencyProfile(emergency, enabledFields) {
  return Object.fromEntries(EMERGENCY_FIELDS
    .filter(field => enabledFields.includes(field) && emergency[field] !== undefined)
    .map(field => [field, emergency[field]]));
}

async function readPatient(uid) {
  const snapshot = await getDocFromServer(patientRef(uid)).catch(fail);
  if (!snapshot.exists()) throw new EmergencyDataError('emergency/profile-missing');
  const data = snapshot.data();
  return { sharing: data.sharing ?? disabledSharing(), emergency: data.emergency ?? {} };
}

function retire(batch, token) {
  batch.delete(publicRef(token));
  batch.update(ownerRef(token), { revoked: true });
}

const publicDocument = (emergency, enabledFields) => ({
  ...projectEmergencyProfile(emergency, enabledFields),
  schemaVersion: SCHEMA_VERSION,
  updatedAt: serverTimestamp(),
});

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}
const same = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/**
 * Write changed private field groups one group per atomic commit. Firestore rules validate every
 * changed group strictly and stay within their per-request expression budget only when a request
 * changes a bounded amount of data. While published, each commit also rewrites the projection, so
 * the public profile matches the private record after every commit.
 */
async function writeGroups(uid, current, next, groups, sharing) {
  const emergency = { ...current };
  for (const field of groups) {
    if (next[field] === undefined) delete emergency[field];
    else emergency[field] = next[field];
    const batch = writeBatch(db);
    batch.update(patientRef(uid), { [`emergency.${field}`]: next[field] ?? deleteField() });
    if (sharing.token) batch.set(publicRef(sharing.token), publicDocument(emergency, sharing.enabledFields));
    await batch.commit().catch(fail);
  }
  return emergency;
}

/**
 * Publish or update the emergency profile. Requires consent === true, valid emergency values and
 * at least one enabled field that has a value. Keeps the existing token unless none is active.
 *
 * Steps, each one atomic and leaving public and private records consistent:
 *   1. while published, first withdraw: drop disabled fields and delete removed groups, so
 *      nothing the patient is withdrawing is ever republished (skipped if that would leave the
 *      projection empty; step 3 then withdraws them together with the new sharing state);
 *   2. additions and edits, one field group per commit (the projection stays non-empty);
 *   3. the final sharing state (consent, enabled fields, new token), any remaining removals and
 *      the projection rewrite, in one commit.
 * Removing a group costs no validation, so removals never need their own commits. If a step
 * fails, earlier steps remain applied and consistent; calling again resumes safely.
 */
export async function publishEmergencyProfile(uid, { consent, emergency, enabledFields }) {
  if (consent !== true) throw new EmergencyDataError('emergency/consent-required');
  const parsed = emergencySchema.safeParse(emergency);
  if (!parsed.success) throw new EmergencyDataError('emergency/invalid-data');
  const fields = [...new Set(enabledFields ?? [])];
  if (fields.length !== (enabledFields ?? []).length || !fields.every(field => EMERGENCY_FIELDS.includes(field))) {
    throw new EmergencyDataError('emergency/invalid-fields');
  }
  if (!Object.keys(projectEmergencyProfile(parsed.data, fields)).length) throw new EmergencyDataError('emergency/invalid-fields');

  const state = await readPatient(uid);
  const changed = EMERGENCY_FIELDS.filter(field => !same(state.emergency[field], parsed.data[field]));
  let additions = changed.filter(field => parsed.data[field] !== undefined);
  let removals = changed.filter(field => parsed.data[field] === undefined);
  let values = { ...state.emergency };
  let current = state.sharing;
  const removeFrom = groups => Object.fromEntries(groups.map(field => [`emergency.${field}`, deleteField()]));

  // Step 1: withdraw first. Keep only fields that stay enabled, plus newly enabled fields whose
  // stored value is already final. If that leaves nothing to show, publish the first newly
  // shared addition in the same commit. Nothing being withdrawn is ever republished.
  if (current.token) {
    const remaining = Object.fromEntries(Object.entries(values).filter(([field]) => !removals.includes(field)));
    let narrowed = fields.filter(field => current.enabledFields.includes(field)
      || (!changed.includes(field) && remaining[field] !== undefined));
    const added = {};
    if (!Object.keys(projectEmergencyProfile(remaining, narrowed)).length) {
      const first = additions.find(field => fields.includes(field));
      remaining[first] = parsed.data[first];
      added[`emergency.${first}`] = parsed.data[first];
      additions = additions.filter(field => field !== first);
      narrowed = fields.filter(field => narrowed.includes(field) || field === first);
    }
    if (!same(narrowed, current.enabledFields) || removals.length || Object.keys(added).length) {
      const batch = writeBatch(db);
      batch.update(patientRef(uid), { 'sharing.enabledFields': narrowed, ...removeFrom(removals), ...added });
      batch.set(publicRef(current.token), publicDocument(remaining, narrowed));
      await batch.commit().catch(fail);
      values = remaining;
      current = { ...current, enabledFields: narrowed };
      removals = [];
    }
  }

  // Step 2: additions and edits.
  values = await writeGroups(uid, values, parsed.data, additions, current);

  // Step 3: final sharing state.
  const token = current.token ?? createEmergencyToken();
  const renewConsent = !current.consent || current.consentVersion !== CONSENT_VERSION;
  const sharing = {
    consent: true,
    consentVersion: CONSENT_VERSION,
    consentedAt: renewConsent ? serverTimestamp() : current.consentedAt,
    enabledFields: fields,
    token,
  };
  const final = Object.fromEntries(Object.entries(values).filter(([field]) => !removals.includes(field)));
  const batch = writeBatch(db);
  if (!current.token) batch.set(ownerRef(token), { uid, revoked: false });
  batch.set(publicRef(token), publicDocument(final, fields));
  batch.update(patientRef(uid), { sharing, ...removeFrom(removals) });
  await batch.commit().catch(fail);
  return { token };
}

/** Replace the active token. The old token stops working in the same atomic write. */
export async function rotateEmergencyToken(uid) {
  const { sharing, emergency } = await readPatient(uid);
  if (!sharing.consent || !sharing.token) throw new EmergencyDataError('emergency/not-published');
  const token = createEmergencyToken();
  const batch = writeBatch(db);
  batch.set(ownerRef(token), { uid, revoked: false });
  batch.set(publicRef(token), publicDocument(emergency, sharing.enabledFields));
  batch.update(patientRef(uid), { 'sharing.token': token });
  retire(batch, sharing.token);
  await batch.commit().catch(fail);
  return { token };
}

/** Withdraw consent: remove the public projection, revoke the token and disable every field. */
export async function withdrawEmergencyConsent(uid) {
  const { sharing } = await readPatient(uid);
  const batch = writeBatch(db);
  batch.update(patientRef(uid), { sharing: disabledSharing() });
  if (sharing.token) retire(batch, sharing.token);
  await batch.commit().catch(fail);
}

/** Anonymous responder read. Returns null for unknown, revoked or withdrawn profiles. */
export async function readEmergencyProfile(token) {
  if (!isEmergencyToken(token)) return null;
  try {
    const snapshot = await getDocFromServer(publicRef(token));
    if (!snapshot.exists()) return null;
    const { schemaVersion, updatedAt, ...profile } = snapshot.data();
    return { profile, updatedAt: updatedAt?.toDate?.() ?? null };
  } catch (error) {
    if (error?.code === 'permission-denied' || error?.code === 'not-found') return null;
    return fail(error);
  }
}
