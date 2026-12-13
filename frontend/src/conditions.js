// Blood type and medical-condition helpers shared by the onboarding step, profile summaries and the
// emergency mapping. Summaries stay English (callers translate the display text); stored values are English canonical strings.
import { t, isArabic } from './i18n';

export const BLOOD_TYPES = Object.freeze(['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']);
export const LISTED_CONDITIONS = Object.freeze(['Diabetes', 'High Blood Pressure', 'Heart Disease', 'Asthma', 'Epilepsy', 'Kidney Problem']);
export const MAX_CONDITIONS = 7;        // fits the emergency contract (c1..c7)
export const MAX_CONDITION_TEXT = 60;   // emergency contract: detail 1-60 characters
export const CONDITION_ANSWERS = Object.freeze([
  { value: 'Yes', label: 'Yes' },
  { value: 'No', label: 'No known conditions' },
  { value: 'Not sure', label: 'Not sure' },
]);

/** Never answered is "Not recorded"; an explicit "I don't know" is stored as 'Unknown'. */
export function bloodLabel(blood) {
  if (!blood) return 'Not recorded';
  return blood === 'Unknown' ? 'Unknown' : blood;
}

/** Profiles saved before the explicit answer existed are treated as "Yes" when they list conditions. */
export function conditionsAnswerOf(values = {}) {
  if (values.conditionsAnswer) return values.conditionsAnswer;
  return Array.isArray(values.conditions) && values.conditions.length ? 'Yes' : undefined;
}

export const customConditionsOf = values => (Array.isArray(values?.conditionsOther) ? values.conditionsOther : [])
  .map(text => typeof text === 'string' ? text.trim() : '').filter(Boolean);

// Custom entries are kept while "Other" is deselected, but only count when "Other" is selected.
export const conditionCount = values => (values.conditions ?? []).filter(name => name !== 'Other').length
  + ((values.conditions ?? []).includes('Other') ? customConditionsOf(values).length : 0);

/** Trim and collapse inner whitespace so duplicates compare reliably. */
export const cleanConditionText = text => String(text ?? '').replace(/\s+/g, ' ').trim();

/**
 * Validates one custom condition against the list already chosen.
 * @returns {string} an error message, or '' when the text can be added.
 */
export function checkCustomCondition(text, values) {
  const clean = cleanConditionText(text);
  if (!clean) return 'Enter the condition before adding it.';
  if (clean.length > MAX_CONDITION_TEXT) return `Use ${MAX_CONDITION_TEXT} characters or fewer.`;
  const key = clean.toLocaleLowerCase();
  const listed = LISTED_CONDITIONS.find(name => name.toLocaleLowerCase() === key);
  if (listed) return `${listed} is in the list above. Select it there instead.`;
  if (key === 'other') return 'Describe the condition, for example its name.';
  if (customConditionsOf(values).some(existing => existing.toLocaleLowerCase() === key)) return `${clean} is already added.`;
  if (conditionCount(values) >= MAX_CONDITIONS) return `You can list up to ${MAX_CONDITIONS} conditions.`;
  return '';
}

/** Names the patient chose, with "Other" replaced by what they typed. */
export function conditionNames(values) {
  const custom = customConditionsOf(values);
  return (values.conditions ?? []).flatMap(name => name === 'Other' ? custom : [name]);
}

/** One honest line for summaries: not answered, explicitly none, not sure, or the list. */
export function conditionsSummary(values = {}) {
  const answer = conditionsAnswerOf(values);
  if (answer === 'No') return 'No known conditions';
  if (answer === 'Not sure') return 'Not sure';
  if (answer === 'Yes') {
    const names = conditionNames(values);
    return names.length ? names.join(', ') : 'Not recorded';
  }
  return 'Not recorded';
}

// Isolates user-typed text inside a translated sentence so Arabic and Latin text do not reorder each other.
const isolate = text => isArabic() ? `\u2068${text}\u2069` : text;
const messagePatterns = [
  [/^Use (\d+) characters or fewer\.$/, 'Use {count} characters or fewer.', m => ({ count: m[1] })],
  [/^(.+) is in the list above\. Select it there instead\.$/s, '{name} is in the list above. Select it there instead.', m => ({ name: t(m[1]) })],
  [/^(.+) is already added\.$/s, '{name} is already added.', m => ({ name: isolate(m[1]) })],
  [/^You can list up to (\d+) conditions\.$/, 'You can list up to {count} conditions.', m => ({ count: m[1] })],
  [/^Press Add to include “(.+)”, or clear the field, before continuing\.$/s, 'Press Add to include “{name}”, or clear the field, before continuing.', m => ({ name: isolate(m[1]) })],
];

/** Translates a validation message produced by checkCustomCondition or the conditions step. English stays as written. */
export function conditionMessage(message) {
  if (!message || !isArabic()) return message;
  for (const [pattern, key, values] of messagePatterns) {
    const match = pattern.exec(message);
    if (match) return t(key, values(match));
  }
  return t(message);
}
