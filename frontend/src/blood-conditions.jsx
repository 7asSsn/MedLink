import React, { useEffect, useId, useRef } from 'react';
import {
  BLOOD_TYPES, CONDITION_ANSWERS, LISTED_CONDITIONS, MAX_CONDITIONS, MAX_CONDITION_TEXT,
  checkCustomCondition, cleanConditionText, conditionCount, conditionMessage, conditionsAnswerOf, customConditionsOf,
} from './conditions';
import { useT } from './i18n';

/** Single-choice group built on native radios: arrow keys, one tab stop and screen-reader state for free. */
export function RadioChips({ legend, name, options, value, onChange, className = '', describedBy }) {
  const t = useT();
  return <fieldset className={'choice-group ' + className} aria-describedby={describedBy}>
    <legend>{t(legend)}</legend>
    <div className="choice-chips">
      {options.map(option => <label key={option.value} className="choice-chip" data-wide={option.wide || undefined}>
        <input type="radio" name={name} value={option.value} checked={value === option.value}
          onChange={() => onChange(option.value)}/>
        <span>{option.ltr ? <bdi dir="ltr">{option.label}</bdi> : t(option.label)}</span>
      </label>)}
    </div>
  </fieldset>;
}

const bloodOptions = [
  ...BLOOD_TYPES.map(value => ({ value, label: value, ltr: true })),
  { value: 'Unknown', label: 'I don’t know', wide: true },
];

export function BloodTypeField({ value, onChange }) {
  const t = useT();
  const id = useId();
  return <div className="blood-field" role="group" aria-labelledby={id + 'h'}>
    <h2 id={id + 'h'}>{t('Blood Type')}</h2>
    <div className="choice-hint">
      <p id={id + 'hint'}>{t('Choose your blood type if you know it. Skipping this leaves it as “Not recorded”.')}</p>
      {value && <button type="button" className="choice-clear" onClick={() => onChange('')}>{t('Clear selection')}</button>}
    </div>
    <RadioChips legend="Blood type" name="blood" options={bloodOptions} value={value ?? ''}
      onChange={onChange} className="blood-chips" describedBy={id + 'hint' + (value === 'Unknown' ? ' ' + id + 'unknown' : '')}/>
    {value === 'Unknown' && <p id={id + 'unknown'} className="choice-state">{t('Saved as “I don’t know”, which is different from not answering.')}</p>}
  </div>;
}

/** Yes / No known conditions / Not sure, then multi-select with a described "Other". */
export function ConditionsField({ values, change, draft, setDraft, error, setError }) {
  const t = useT();
  const message = conditionMessage(error);
  const id = useId();
  const input = useRef(null);
  const root = useRef(null);
  const answer = conditionsAnswerOf(values);
  const selected = values.conditions ?? [];
  const custom = customConditionsOf(values);
  const count = conditionCount(values);
  const full = count >= MAX_CONDITIONS;
  const otherOn = selected.includes('Other');

  // Selections stay in state (hidden) while the answer is not "Yes" and are restored if the patient
  // switches back; saving strips them, so a "No" answer never stores or shares a list.
  function answerChanged(next) {
    setError('');
    change({ conditionsAnswer: next });
  }
  useEffect(() => {
    if (!error || !root.current) return;
    const target = !answer ? root.current.querySelector('.condition-answer input')
      : input.current && !input.current.disabled && otherOn ? input.current
      : root.current.querySelector('.condition-list button');
    target?.focus();
  }, [error]);
  function removeCustom(index, text) {
    change({ conditionsOther: custom.filter(item => item !== text) });
    requestAnimationFrame(() => {
      const buttons = root.current?.querySelectorAll('.custom-conditions li button') ?? [];
      (buttons[index] ?? buttons[index - 1] ?? input.current)?.focus();
    });
  }
  function toggle(name) {
    setError('');
    if (selected.includes(name)) {
      // Deselecting "Other" hides its entries but keeps them, so a mis-tap never deletes what was typed.
      change({ conditions: selected.filter(item => item !== name) });
    } else if (!full) {
      change({ conditions: [...selected, name] });
      if (name === 'Other') requestAnimationFrame(() => input.current?.focus());
    }
  }
  function add() {
    const problem = checkCustomCondition(draft, values);
    if (problem) { setError(problem); input.current?.focus(); return; }
    change({ conditionsOther: [...custom, cleanConditionText(draft)] });
    setDraft('');
    setError('');
    input.current?.focus();
  }

  return <div className="conditions-field" role="group" aria-labelledby={id + 'h'} ref={root}>
    <h2 id={id + 'h'}>{t('Medical Conditions')}</h2>
    <RadioChips legend="Do you have any medical conditions?" name="conditionsAnswer" options={CONDITION_ANSWERS}
      value={answer ?? ''} onChange={answerChanged} className="condition-answer"
      describedBy={!answer && error ? id + 'aerr' : undefined}/>
    {answer === 'No' && <p className="choice-state">{t('Saved as “No known conditions”. Nothing is shared about conditions.')}</p>}
    {answer === 'Not sure' && <p className="choice-state">{t('Saved as “Not sure”. Nothing is shared about conditions. You can add them later.')}</p>}
    {answer === 'Yes' && <>
      <fieldset className="condition-list">
        <legend>{t('Select all that apply')} <span>{t('{count} of {max}', { count, max: MAX_CONDITIONS })}</span></legend>
        <div className="workflow-actions">
          {[...LISTED_CONDITIONS, 'Other'].map(name => {
            const on = selected.includes(name);
            return <button key={name} type="button" aria-pressed={on} aria-disabled={!on && full ? true : undefined}
              onClick={() => toggle(name)}>{t(name)}{name === 'Other' && custom.length > 0 ? ` (${custom.length})` : ''}</button>;
          })}
        </div>
        {full && <p className="choice-state">{t('You can list up to {max} conditions so they all fit on your emergency profile.', { max: MAX_CONDITIONS })}</p>}
      </fieldset>
      {otherOn && <div className="other-conditions">
        <div className="workflow-field">
          <label htmlFor={id + 'other'}>{t('Other condition')}</label>
          <div className="other-conditions-row">
            <input id={id + 'other'} ref={input} type="text" maxLength={MAX_CONDITION_TEXT} value={draft}
              placeholder={t('For example: Hypothyroidism')} aria-invalid={error ? true : undefined}
              aria-describedby={error ? id + 'err' : id + 'otherhint'} disabled={full}
              onChange={event => { setDraft(event.target.value); setError(''); }}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(); } }}/>
            <button type="button" onClick={add} disabled={full}>{t('Add')}</button>
          </div>
          <small id={id + 'otherhint'}>{t('Add one condition at a time, up to {max} characters each.', { max: MAX_CONDITION_TEXT })}</small>
          {error && <p id={id + 'err'} className="field-error" role="alert">{message}</p>}
        </div>
        {custom.length > 0 && <ul className="custom-conditions" aria-label={t('Added conditions')}>
          {custom.map(text => <li key={text}><div dir="auto">{text}</div>
            <button type="button" aria-label={t('Remove {name}', { name: text })} onClick={() => removeCustom(custom.indexOf(text), text)}>{t('Remove')}</button></li>)}
        </ul>}
      </div>}
      {!otherOn && error && <p className="field-error" role="alert">{message}</p>}
    </>}
    {answer === undefined && error && <p id={id + 'aerr'} className="field-error" role="alert">{message}</p>}
  </div>;
}
