// Pure mapping from saved Medical Profile values (patients/{uid}.values) to the Phase 1 emergency
// object (see emergency-data.js). No I/O.
//
// Safety rule: a group is never truncated or partially shared. If any entry is invalid or the group
// has more entries than the emergency link can hold, the whole field is marked not shareable with a
// reason, so a responder never sees an incomplete list presented as complete.
import { EMERGENCY_FIELDS, emergencySchema } from './emergency-data';
import { conditionsAnswerOf, customConditionsOf } from './conditions';

export const FIELD_LIMITS = Object.freeze({ allergies: 5, conditions: 7, medications: 5, contacts: 3 });

const trim = value => typeof value === 'string' ? value.trim() : '';
const slotted = (prefix, items) => Object.fromEntries(items.map((item, i) => [prefix + (i + 1), item]));
const withoutEmpty = object => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== ''));

const blankEntry = entry => !entry || Object.values(entry).every(value => trim(value) === '');

function contactsOf(values) {
  const people = [];
  const primary = { name: values.contact, phone: values.phone, relationship: values.relationship, other: values.relationshipOther };
  const secondary = { name: values.secondName, phone: values.secondPhone, relationship: values.secondRelationship, other: values.secondRelationshipOther };
  for (const person of values.secondary ? [primary, secondary] : [primary]) {
    if (blankEntry(person)) continue;
    people.push(withoutEmpty({
      name: trim(person.name),
      relationship: trim(person.relationship),
      relationshipOther: trim(person.relationship) === 'Other' ? trim(person.other) : '',
      phone: trim(person.phone),
    }));
  }
  return people;
}

/** Candidate (unvalidated) value per field; undefined means nothing saved. */
function candidates(values) {
  const allergies = values.allergiesAnswer === 'Yes' ? (values.allergies ?? []).filter(entry => !blankEntry(entry)) : [];
  const medications = values.medicationsAnswer === 'Yes' ? (values.medications ?? []).filter(entry => !blankEntry(entry)) : [];
  // Only an explicit "Yes" shares conditions; "No known conditions" and "Not sure" publish nothing.
  // Each custom condition becomes its own { name: 'Other', detail } entry. 'Other' with no
  // description stays an invalid entry so the group is reported, never published half-complete.
  const custom = customConditionsOf(values);
  const conditions = conditionsAnswerOf(values) === 'Yes' && Array.isArray(values.conditions)
    ? values.conditions.filter(Boolean).flatMap(name => name !== 'Other' ? [{ name }]
      : custom.length ? custom.map(detail => ({ name: 'Other', detail })) : [{ name: 'Other' }])
    : [];
  const contacts = contactsOf(values);
  return {
    fullName: trim(values.name) || undefined,
    bloodType: trim(values.blood) || undefined,
    allergies: allergies.length ? allergies.map(entry => withoutEmpty({
      type: trim(entry.type), name: trim(entry.name), severity: trim(entry.severity),
    })) : undefined,
    conditions: conditions.length ? conditions : undefined,
    medications: medications.length ? medications.map(entry => ({
      name: trim(entry.name), dose: trim(entry.dose), schedule: trim(entry.schedule),
    })) : undefined,
    contacts: contacts.length ? contacts : undefined,
    responderNote: trim(values.note) || undefined,
  };
}

const groupNames = { allergies: 'allergies', conditions: 'conditions', medications: 'medications', contacts: 'emergency contacts' };
const invalidReasons = {
  fullName: 'Your name is too long to share. Edit it in your Medical Profile.',
  bloodType: 'Your saved blood type is not recognised. Update it in your Medical Profile.',
  allergies: 'An allergy entry is incomplete or too long. Update it in your Medical Profile to share allergies.',
  conditions: 'A condition cannot be shared as saved (for example "Other" needs a description). Update your Medical Profile.',
  medications: 'A medication entry is incomplete or too long. Update it in your Medical Profile to share medications.',
  contacts: 'An emergency contact is incomplete or has an invalid phone number. Update it in your Medical Profile.',
  responderNote: 'Your note is longer than 500 characters. Shorten it in your Medical Profile.',
};

/**
 * @returns {{ emergency: object, issues: Record<string, string> }}
 *   emergency holds only valid, shareable fields; issues explains each field that has data but
 *   cannot be shared. A field in neither has nothing saved.
 */
export function mapProfileToEmergency(values = {}) {
  const raw = candidates(values ?? {});
  const emergency = {};
  const issues = {};
  for (const field of EMERGENCY_FIELDS) {
    let value = raw[field];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      const limit = FIELD_LIMITS[field];
      if (value.length > limit) {
        issues[field] = `You have ${value.length} ${groupNames[field]}; the emergency link can show up to ${limit}. `
          + 'To avoid showing an incomplete list, this field cannot be shared.';
        continue;
      }
      value = slotted({ allergies: 'a', conditions: 'c', medications: 'm', contacts: 'k' }[field], value);
    }
    const parsed = emergencySchema.safeParse({ [field]: value });
    if (parsed.success) emergency[field] = parsed.data[field];
    else issues[field] = invalidReasons[field];
  }
  return { emergency, issues };
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}
export const sameValue = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/** Fields in EMERGENCY_FIELDS order, so equal selections compare equal. */
export const orderedFields = fields => EMERGENCY_FIELDS.filter(field => fields.includes(field));

export const pickFields = (emergency, fields) => Object.fromEntries(
  fields.filter(field => emergency[field] !== undefined).map(field => [field, emergency[field]]));

const entries = group => Object.keys(group ?? {}).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).map(key => group[key]);

/** Human-readable text for one emergency field value. `tr` translates fixed choices only (never patient-entered text). */
export function describeField(field, value, tr = text => text) {
  if (value === undefined) return '';
  switch (field) {
    case 'allergies': return entries(value).map(a => `${a.name} · ${tr(a.severity)}`).join('; ');
    case 'conditions': return entries(value).map(c => c.name === 'Other' ? c.detail : tr(c.name)).join(', ');
    case 'medications': return entries(value).map(m => `${m.name} (${m.dose}, ${m.schedule})`).join('; ');
    case 'contacts': return entries(value).map(k => `${k.name} · ${k.relationship === 'Other' ? k.relationshipOther : tr(k.relationship)} · ${k.phone}`).join('; ');
    default: return String(value);
  }
}
