import { appPath } from './paths';
import React, { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { pagesPreview, useEmulators, localVerification, verifyDemoEmail, initialVerificationFailed, leaveAccount, refreshAccount, resendVerification } from './auth';
import './workflow.css';
import { readProfile, saveProfile } from './patient-data';
import { MedicalReports } from './medical-reports';
import { clearPreviewProfile } from './preview-profile';
import { Dashboard, DashboardNav } from './dashboard';
import { AccountSettings, ProfileOverview } from './patient-pages';
import { clearPhotoCache } from './profile-photo';
import { ContactPhone, contactPhoneDisplay, normalizeContactPhone } from './contact-phone';
import { SelectionMenu } from './selection-menu';
import { EmergencyVisibility } from './emergency-visibility';
import { NfcEmergency } from './nfc-screen';
import { BloodTypeField, ConditionsField } from './blood-conditions';
import { MedicationName, MedicationAttribution, useMedicationCatalog, CATALOG_KEYS, normalizedName } from './medication-field';
import { bloodLabel, cleanConditionText, conditionMessage, conditionsAnswerOf, customConditionsOf } from './conditions';
import { t, useT, useLanguage, toggleLanguage } from './i18n';
import { toggleTheme, useTheme } from './theme';
import './setup-glass.css';

const steps = ['Personal Information', 'Emergency Contacts', 'Blood Type & Conditions', 'Allergies', 'Medications', 'Additional Information', 'Finish Setup'];
const relationships = ['Parent', 'Spouse', 'Sibling', 'Child', 'Friend', 'Other'];
const extra = ['Medical Reports', 'Surgical History', 'Note for Responders'];

async function signOut() {
  clearPhotoCache();
  await leaveAccount();
  if (pagesPreview) clearPreviewProfile();
  location.replace(appPath('/login'));
}

// Translate a sentence that contains {placeholders} and fill them with React nodes (emails, names) kept left-to-right.
function tRich(text, nodes) {
  return t(text).split(/(\{\w+\})/).map((part, index) => {
    const match = /^\{(\w+)\}$/.exec(part);
    return match ? <React.Fragment key={index}>{nodes[match[1]]}</React.Fragment> : part;
  });
}

function VerifyEmail({ user, onVerified }) {
  const t = useT();
  const [status, setStatus] = useState(() => !useEmulators && initialVerificationFailed(user) ? 'The verification email could not be sent. Use Resend email to try again.' : '');
  const [busy, setBusy] = useState(false);
  async function verify(action) {
    setBusy(true);
    try {
      if (action === 'resend') {
        await resendVerification(user);
        setStatus(useEmulators ? 'Check the emulator terminal for the verification link.' : 'Verification email sent.');
      } else {
        if (action === 'demo') await verifyDemoEmail(user);
        await refreshAccount(user);
        if (user.emailVerified) onVerified();
        else setStatus(useEmulators ? 'Check the emulator terminal for the verification link.' : 'Open the verification link in your inbox, then try again.');
      }
    } catch (error) {
      setStatus(error.code === 'auth/too-many-requests' ? 'Too many attempts. Wait a moment and try again.' : 'Could not complete this request. Try again.');
    } finally { setBusy(false); }
  }
  return <main className="reset verification"><section>
    <div className="brand"><img src={appPath('/design/verify-0.svg')} alt=""/><span>MedLink</span></div>
    <img className="mobile verify-logo" src={appPath('/design/verify-2.svg')} alt="MedLink"/>
    <div className="card">
      <div className="verification-icon"><img src={appPath('/design/verify-1.svg')} alt=""/></div>
      <header><h1>{t('Verify your email')}</h1><p>{useEmulators
        ? t('Local demo. No email will be sent to your inbox.')
        : tRich('Open the verification link sent to {email} to activate your account.', { email: <strong><bdi dir="ltr">{user.email}</bdi></strong> })}</p></header>
      <button className="primary" disabled={busy} onClick={() => verify(localVerification ? 'demo' : 'check')}>{t(localVerification ? 'Verify demo account' : "I've verified my email")}</button>
      {!localVerification && <button className="resend" disabled={busy} onClick={() => verify('resend')}>{t(useEmulators ? 'Generate local link' : 'Resend email')}</button>}
      <button className="different-email" onClick={signOut}>{t('Use a different email')}</button>
      <div role="status">{t(status)}</div>
    </div>
  </section></main>;
}

// Never answered is not the same as "none": 0 is shown only as an explicit "None known".
const changesNotice = 'Changes reach your emergency profile only after you save in Manage Visibility.';
const countLabel = (answer, items) => answer === 'Yes' ? (items?.length ?? 0) || 'Not recorded' : answer === 'No' ? 'None known' : 'Not recorded';

function Field({ label, value = '', change, options, type = 'text', required = false, placeholder, multiline = false, pattern, maxLength, hint, inputMode, inputRef }) {
  const t = useT();
  const hintId = useId();
  const control = <label className="workflow-field">{t(label)}
    {options ? <select required={required} value={value} onChange={e => change(e.target.value)}>
      <option value="">{t(placeholder ?? 'Select an option')}</option>
      {options.map(option => <option key={option} value={option}>{t(option)}</option>)}
    </select> : multiline ? <textarea required={required} maxLength={maxLength} value={value} onChange={e => change(e.target.value)} placeholder={placeholder && t(placeholder)}/> : <input ref={inputRef} inputMode={inputMode} required={required} type={type} pattern={pattern} maxLength={maxLength} value={value} placeholder={placeholder && t(placeholder)} dir={type === 'date' ? 'ltr' : undefined} onChange={e => change(e.target.value)} aria-describedby={hint ? hintId : undefined}/>}
  </label>;
  return hint ? <div className="workflow-field-group">{control}<small id={hintId} className="workflow-hint">{t(hint)}</small></div> : control;
}

function Choices({ label, options, selected, choose }) {
  const t = useT();
  return <fieldset><legend>{t(label)}</legend><div className="workflow-actions">
    {options.map(option => <button key={option} type="button" aria-pressed={selected.includes(option)} onClick={() => choose(option)}>{t(option)}</button>)}
  </div></fieldset>;
}

const allergyTypes = [
  { value: 'Medication', label: 'Drug' },
  ...['Food', 'Insect', 'Environmental', 'Other'].map(value => ({ value, label: value })),
];

const allergyExamples = {
  Medication: [['Penicillin', 'بنسلين'], ['Amoxicillin', 'أموكسيسيلين'], ['Aspirin', 'أسبرين'], ['Ibuprofen', 'إيبوبروفين']],
  Food: [['Milk', 'الحليب'], ['Eggs', 'البيض'], ['Peanuts', 'الفول السوداني'], ['Fish', 'السمك'], ['Wheat', 'القمح']],
  Insect: [['Bee sting', 'لسعة النحل'], ['Wasp sting', 'لسعة الدبور'], ['Ant sting', 'لسعة النمل']],
  Environmental: [['Pollen', 'حبوب اللقاح'], ['Dust mites', 'عث الغبار'], ['Mold', 'العفن'], ['Cat dander', 'وبر القطط']],
  Other: [['Latex', 'اللاتكس'], ['Nickel', 'النيكل'], ['Fragrances', 'العطور']],
};

function allergySearchKey(text) {
  return text.trim().toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا');
}

function AllergySeverity({ value, change }) {
  const t = useT();
  const id = useId();
  return <div className="severity-picker" role="radiogroup" aria-labelledby={id} aria-required="true">
    <strong id={id}>{t('Severity')}</strong>
    <div className="severity-options">
      {['Mild', 'Moderate', 'Severe'].map((level, index) =>
        <label key={level} data-level={level}>
          <input type="radio" name={id} required value={level} checked={value === level}
            onChange={() => change(level)}/>
          <svg aria-hidden="true" width="18" height="16" viewBox="0 0 18 16">
            {[0, 1, 2].map(n => <rect key={n} x={1 + n * 6} y={10 - n * 4} width="4" height={5 + n * 4}
              rx="2" fill="currentColor" opacity={index >= n ? 1 : 0.2}/>)}
          </svg>
          {t(level)}
        </label>)}
    </div>
  </div>;
}

function AllergyName({ item, change }) {
  const ar = useLanguage() === 'ar';
  const t = useT();
  const hintId = useId();
  const examples = allergyExamples[item.type] ?? [];
  const query = allergySearchKey(item.name || '');
  const matches = examples.filter(pair => pair.some(name => {
    const key = allergySearchKey(name);
    return key.startsWith(query) || key.replace(/^ال/, '').startsWith(query);
  }));
  const complete = query && matches.length === 1 && !matches[0].includes(item.name);
  function accept(event) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !complete) return;
    event.preventDefault();
    change(matches[0][ar ? 1 : 0]);
  }
  return <div className="allergy-name">
    <label className="workflow-field">{t('Allergy Name')}
      <input type="text" required maxLength={60} autoComplete="off" value={item.name ?? ''}
        onChange={event => change(event.target.value)} onKeyDown={accept}
        aria-describedby={complete ? hintId : undefined}
        placeholder={examples.length ? (ar ? 'اكتب أول حرف أو اختر من الأمثلة' : 'Start typing or pick an example') : undefined}/>
    </label>
    {matches.length > 0 && <div className="allergy-examples" role="group" aria-label={ar ? 'أمثلة للحساسية' : 'Allergy examples'}>
      {matches.map(pair => <button type="button" key={pair[0]} aria-pressed={pair.includes(item.name)}
        onClick={() => change(pair[ar ? 1 : 0])}>{pair[ar ? 1 : 0]}</button>)}
    </div>}
    {complete && <small id={hintId} role="status">{ar ? 'اضغط Enter لإكمال الاسم' : 'Press Enter to complete the name'}</small>}
  </div>;
}

const doseUnits = [
  ['mg', 'مجم'], ['mL', 'مل'], ['g', 'جم'],
  ['tablet', 'قرص'], ['capsule', 'كبسولة'], ['drop', 'قطرة'],
];

function MedicationDose({ value = '', change }) {
  const ar = useLanguage() === 'ar';
  const amount = value.trim().match(/^([0-9٠-٩۰-۹]+(?:[.,٫/][0-9٠-٩۰-۹]+)?|[¼½¾])(?:\s*(.+))?$/u);
  const selected = doseUnits.find(pair => pair.includes(amount?.[2]));
  const canPick = Boolean(amount && (!amount[2] || selected));
  const input = React.useRef(null);
  const [textMode, setTextMode] = useState(false);
  function selectAmount() {
    if (selected) {
      const start = value.indexOf(amount[1]);
      input.current.setSelectionRange(start, start + amount[1].length);
    }
  }
  function switchKeyboard() {
    const field = input.current;
    field.inputMode = textMode ? 'decimal' : 'text';
    setTextMode(!textMode);
    field.focus();
    if (textMode) selectAmount();
    else field.setSelectionRange(value.length, value.length);
  }
  return <div className="med-dose">
    <button className="dose-keyboard" type="button" onClick={switchKeyboard}>
      {textMode ? (ar ? 'أرقام' : 'Numbers') : (ar ? 'كتابة نص' : 'Type text')}
    </button>
    <Field label="Dosage" inputRef={input} inputMode={textMode ? 'text' : 'decimal'}
      value={value} change={change} required maxLength={40}
      placeholder={textMode ? 'Enter the full dose' : 'Enter amount'}
      hint="Dose you take, as prescribed."/>
    <div className="dose-actions" role="group" aria-label={ar ? 'وحدة الجرعة' : 'Dose unit'}>
      {doseUnits.map(pair => {
        const unit = pair[ar ? 1 : 0];
        return <button type="button" key={pair[0]} aria-pressed={selected === pair}
          disabled={!canPick || amount[1].length + 1 + unit.length > 40}
          onClick={() => change(amount[1] + ' ' + unit)}>{unit}</button>;
      })}
    </div>
  </div>;
}

function MedicationSchedule({ value = '', change }) {
  const ar = useLanguage() === 'ar';
  const dialog = React.useRef(null);
  const clock = React.useRef(null);
  const title = useId();
  const [error, setError] = useState('');
  const presets = ar ? ['صباحًا', 'ظهرًا', 'مساءً', 'قبل النوم'] : ['Morning', 'Noon', 'Evening', 'Bedtime'];
  const parts = value.split(/[,،]/).map(part => part.trim());
  function append(text) {
    if (parts.includes(text)) {
      setError(ar ? 'الموعد موجود بالفعل' : 'This time is already listed.');
      return;
    }
    const next = value.trim() ? value.trimEnd() + (ar ? '، ' : ', ') + text : text;
    if (next.length > 60) {
      setError(ar ? 'اختصر الجدول إلى ٦٠ حرفًا' : 'Keep the schedule within 60 characters.');
      return;
    }
    setError('');
    change(next);
    dialog.current.close();
  }
  function addTime() {
    if (clock.current.value) append(clock.current.value);
    else setError(ar ? 'اختر وقتًا أولًا' : 'Choose a time first.');
  }
  return <div className="med-schedule">
    <Field label="Time / Schedule" value={value} change={text => { setError(''); change(text); }}
      required maxLength={60} hint="When you take it, as prescribed."
      placeholder="Pick a time or type your schedule"/>
    <div className="schedule-actions">
      <button type="button" onClick={() => {
        setError('');
        clock.current.value = '';
        dialog.current.showModal();
        clock.current.focus();
      }}>＋ {ar ? 'حدد الوقت' : 'Add time'}</button>
      {presets.map(text => <button key={text} type="button" disabled={parts.includes(text)}
        onClick={() => append(text)}>{text}</button>)}
    </div>
    {error && !dialog.current?.open && <small role="alert">{error}</small>}
    <dialog ref={dialog} aria-labelledby={title} onClose={() => setError('')}>
      <label id={title}>{ar ? 'موعد الدواء' : 'Medication time'}
        <input type="time" ref={clock} dir="ltr" onChange={() => setError('')}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addTime(); } }}/>
      </label>
      {error && <small role="alert">{error}</small>}
      <div className="schedule-actions">
        <button type="button" onClick={addTime}>{ar ? 'إضافة' : 'Add'}</button>
        <button type="button" onClick={() => dialog.current.close()}>{ar ? 'إلغاء' : 'Cancel'}</button>
      </div>
    </dialog>
  </div>;
}

function Entries({ step, values, change, managing }) {
  const t = useT();
  const allergy = step === 3;
  const key = allergy ? 'allergies' : 'medications';
  const items = values[key] ?? [{}];
  const allergyList = allergy && managing;
  const [edited, setEdited] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [undo, setUndo] = useState(null);
  const storedAllergies = values.allergiesAnswer === 'Yes' ? items.filter(item => item.name?.trim()) : [];
  const addAllergy = () => {
    const next = values.allergiesAnswer === 'Yes' ? items.filter(item => item.name?.trim() || item.severity) : [];
    change('allergiesAnswer', 'Yes');
    change('allergies', [...next, {}]);
    setEdited(next.length);
  };

  function changeEntriesAnswer(answer) {
    change(key + 'Answer', answer);
    if (answer === 'No') change(key, []);
    if (answer === 'Yes' && !items.length) change(key, [{}]);
  }
  const catalog = useMedicationCatalog();
  function edit(index, property, value) {
    change(key, items.map((item, i) => i === index ? { ...item, [property]: value } : item));
  }
  // Typing a name always saves exactly that text; it also drops any catalog link so metadata never disagrees with it.
  function typeName(index, name) {
    change(key, items.map((item, i) => {
      if (i !== index) return item;
      const rest = { ...item, name };
      CATALOG_KEYS.forEach(k => delete rest[k]);
      return rest;
    }));
  }
  const pickName = (index, patch) => change(key, items.map((item, i) => i === index ? { ...item, ...patch } : item));
  function duplicateOf(index) {
    const item = items[index];
    const norm = normalizedName(item.name);
    const other = items.findIndex((o, j) => j !== index && (item.rxcui && o.rxcui === item.rxcui || norm && normalizedName(o.name) === norm));
    return other < 0 ? '' : `${t('Medication {n}', { n: other + 1 })}${items[other].name ? ` (${items[other].name})` : ''}`;
  }
  const remove = index => change(key, items.length > 1 ? items.filter((_, i) => i !== index) : [{}]);
  const fields = (item, index) => <>
    <SelectionMenu label="Allergy Type" placeholder="Select type" value={item.type} options={allergyTypes} onChange={value => edit(index, 'type', value)}/>
    <AllergyName item={item} change={value => edit(index, 'name', value)}/>
    <AllergySeverity value={item.severity} change={level => edit(index, 'severity', level)}/>
  </>;

  if (allergyList) return <div className="allergy-manager">
    <aside className="allergy-manager-help">
      <img src={appPath('/design/home-ShieldAlert.svg')} alt=""/>
      <strong>{t('Keep your allergy information up to date')}</strong>
      <p>{t('Review what you have recorded and update it when needed.')}</p>
    </aside>
    <div className="allergy-manager-content">
      <div className="allergy-manager-header">
        <h2>{t('Your allergies ({count})', { count: storedAllergies.length })}</h2>
        <button type="button" className="workflow-primary" onClick={addAllergy}>{t('Add allergy')}</button>
      </div>
      {values.allergiesAnswer !== 'Yes' ? <>
        <p>{t(values.allergiesAnswer === 'No' ? 'No known allergies recorded.' : 'Allergy information has not been recorded.')}</p>
        {values.allergiesAnswer !== 'No' && <button type="button" onClick={() => changeEntriesAnswer('No')}>{t('No known allergies')}</button>}
      </> : items.map((item, index) => {
        const name = item.name?.trim() || t('Allergy {n}', { n: index + 1 });
        if (edited === index || !item.name?.trim() || !item.severity) return <fieldset className="workflow-entry workflow-entry-allergy" key={index}>
          <legend><bdi dir="auto">{name}</bdi></legend>{fields(item, index)}
          <button type="button" disabled={!item.name?.trim() || !item.severity} onClick={() => setEdited(null)}>{t('Done editing')}</button>
        </fieldset>;
        return <div className="allergy-record" key={index}>
          <span className="allergy-record-icon" aria-hidden="true"><img src={appPath('/design/home-ShieldAlert.svg')} alt=""/></span>
          <div><strong dir="auto">{name}</strong><p>{item.reaction || t(allergyTypes.find(type => type.value === item.type)?.label || 'Type not recorded')}</p></div>
          <span className="allergy-severity" data-severity={item.severity}>{t(item.severity)}</span>
          <div className="allergy-record-actions">
            <button type="button" aria-label={t('Edit {name}', { name })} onClick={() => setEdited(index)}>
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="m2.5 13.5.6-3.1 7.4-7.4a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2l-7.4 7.4z"/></svg>
            </button>
            <button type="button" aria-label={t('Remove {name}', { name })} onClick={() => setRemoving(index)}>
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M3 4h10M6 4V2.5h4V4m2 0-.6 9h-6.8L4 4m3 2v5m2-5v5"/></svg>
            </button>
          </div>
          {removing === index && <div className="allergy-remove-confirm">
            <p>{tRich('Remove {name} from this draft?', { name: <bdi dir="auto">{name}</bdi> })}</p>
            <button type="button" onClick={() => setRemoving(null)}>{t('Cancel')}</button>
            <button type="button" onClick={() => {
              setUndo({ item, index });
              change('allergies', items.filter((_, i) => i !== index));
              if (items.length === 1) change('allergiesAnswer', '');
              setRemoving(null);
              setEdited(null);
            }}>{t('Remove allergy')}</button>
          </div>}
        </div>;
      })}
      {undo && <button type="button" onClick={() => {
        const current = values.allergiesAnswer === 'Yes' ? items : [];
        change('allergies', [...current.slice(0, undo.index), undo.item, ...current.slice(undo.index)]);
        change('allergiesAnswer', 'Yes');
        setUndo(null);
      }}>{t('Undo removal')}</button>}
    </div>
  </div>;

  return <>
    <Choices label={allergy ? 'Do you have any allergies?' : 'Are you currently taking any medications?'}
      options={['No', 'Yes']} selected={[values[key + 'Answer']]} choose={answer => changeEntriesAnswer(answer)}/>
    {values[key + 'Answer'] === 'Yes' && <>
      {items.map((item, i) => <fieldset className={allergy ? "workflow-entry workflow-entry-allergy" : "workflow-entry"} key={i}><legend>{t(allergy ? 'Allergy {n}' : 'Medication {n}', { n: i + 1 })}</legend>
        {allergy && <SelectionMenu label="Allergy Type" placeholder="Select type" value={item.type}
          options={allergyTypes} onChange={value => edit(i, 'type', value)}/>}
        {allergy ? <AllergyName item={item} change={v => edit(i, 'name', v)}/>
          : <MedicationName value={item.name} rxcui={item.rxcui} catalog={catalog} duplicateOf={duplicateOf(i)}
            onType={name => typeName(i, name)} onPick={patch => pickName(i, patch)}/>}
        {allergy ? <AllergySeverity value={item.severity} change={level => edit(i, 'severity', level)}/> : <>
          <MedicationDose value={item.dose} change={v => edit(i, 'dose', v)}/>
          <MedicationSchedule value={item.schedule} change={v => edit(i, 'schedule', v)}/>
        </>}
        {(i > 0 || !allergy) && <button type="button" onClick={() => allergy ? change(key, items.filter((_, index) => index !== i)) : remove(i)}>{t(items.length === 1 ? 'Clear' : 'Remove')}</button>}
      </fieldset>)}
      <button type="button" onClick={() => change(key, [...items, {}])}>{t(allergy ? 'Add another allergy' : 'Add another medication')}</button>
      {!allergy && <MedicationAttribution catalog={catalog}/>}
    </>}
  </>;
}

const descriptions = [
  'Enter the basic details for your medical profile.',
  'Add a primary contact people can reach in an emergency.',
  'Add the blood group and conditions you know.',
  'Record any known allergies and their severity.',
  'Record your current medications, dosage and schedule.',
  '', 'Your medical profile is ready to review.',
];

function Setup({ user, saved }) {
  const t = useT();
  const language = useLanguage();
  const dark = useTheme() === 'dark';
  const initial = saved?.position ?? 0;
  const view = new URLSearchParams(location.search).get('view');
  const destinations = { profile: 12, reports: 10, settings: 11, visibility: 13, preview: 14, nfc: 15 };
  const [position, setPosition] = useState(view === 'reports' ? 10 : initial === 9 ? destinations[view] ?? 9 : initial);
  const [values, setValues] = useState(() => {
    if (!saved?.values) return { name: pagesPreview ? '' : user.displayName ?? '' };
    // Profiles saved before the explicit conditions answer existed keep their list as a "Yes".
    const answer = conditionsAnswerOf(saved.values);
    return answer && !saved.values.conditionsAnswer ? { ...saved.values, conditionsAnswer: answer } : saved.values;
  });
  const [profileSection, setProfileSection] = useState(null);
  const [conditionDraft, setConditionDraft] = useState('');
  const [conditionError, setConditionError] = useState('');
  const [sharingActive, setSharingActive] = useState(Boolean(saved?.sharing?.consent && saved?.sharing?.token));
  const [latest, setLatest] = useState(saved?.assessment ?? null);
  const [invalidPhone, setInvalidPhone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(saved?.position === 9);
  const [message, setMessage] = useState('');
  const reportsReturn = useRef(null);
  useEffect(() => {
    if (view && view !== 'reports') history.replaceState(null, '', appPath('/account'));
  }, []);
  const stepsByPosition = [0, 1, 2, 3, 4, 5, 5, 5, 6];
  const step = stepsByPosition[position];
  const title = position === 15 ? 'NFC & Emergency' : position === 13 ? 'Manage Visibility' : position === 14 ? 'Emergency Profile Preview' : position === 12 ? 'Medical Profile' : position === 11 ? 'My Account' : position === 10 ? 'Medical Reports' : position === 5 ? 'Medical Reports, Labs & Scans' : position === 9 ? 'Home' : position === 8 ? 'Profile Setup Complete' : extra[position - 5] ?? steps[step];
  const change = (key, value) => {
    setValues(previous => ({ ...previous, [key]: value }));
    setMessage(current => current === 'Choose Yes or No to continue.' ? '' : current);
  };
  // The profile pointer was already acknowledged by the server; mirror it so later whole-values saves keep it.
  const changePhoto = photo => setValues(({ photo: _previous, ...rest }) => photo ? { ...rest, photo } : rest);
  const patch = changes => setValues(previous => ({ ...previous, ...changes }));
  function removeSecondary() {
    setInvalidPhone(previous => previous === 'secondPhone' ? null : previous);
    setValues(({ secondName, secondPhone, secondPhoneCountry, secondRelationship, secondRelationshipOther, ...remaining }) => ({ ...remaining, secondary: false }));
  }
  const shortcuts = [
    ['Blood Type', bloodLabel(values.blood), 2],
    ['Allergies', countLabel(values.allergiesAnswer, values.allergies), 3],
    ['Medications', countLabel(values.medicationsAnswer, values.medications), 4],
    ['Emergency Contacts', values.secondary ? 2 : 1, 1],
    ['Medical Profile', '', 12],
    ['Medical Reports', '', 10],
    ['Settings', '', 11],
  ];
  const profileFields = [values.name, values.gender, values.address, values.blood, conditionsAnswerOf(values),
    values.contact && values.phone && values.relationship, values.allergiesAnswer, values.medicationsAnswer];
  const completeness = Math.round(profileFields.filter(Boolean).length / profileFields.length * 100);
  const settingUp = !completed && position < 9;
  const unanswered = position === 2 && profileSection !== 'blood' && !conditionsAnswerOf(values) || step === 3 && !values.allergiesAnswer || step === 4 && !values.medicationsAnswer;
  const description = descriptions[step];
  const back = () => completed ? move(12) : position === 0 ? signOut() : move(position - 1);
  const submitLabel = completed ? 'Save changes' : position === 5 ? (pagesPreview ? 'Continue without file' : 'Continue')
    : unanswered ? (step === 4 ? 'Enter medication details' : 'Choose an answer') : 'Save & Continue';
  useEffect(() => {
    if (![2, 7].includes(position) || pagesPreview) return;
    let active = true;
    readProfile(user.uid).then(data => { if (active) setSharingActive(Boolean(data?.sharing?.consent && data.sharing.token)); }).catch(() => {});
    return () => { active = false; };
  }, [position]);
  useEffect(() => {
    document.title = t(title) + ' | MedLink';
  }, [title, language]);
  const field = (label, key, props = {}) => <Field label={label} value={values[key]} change={v => change(key, v)} {...props}/>;
  function phoneField(name, countryKey) {
    const contact = contactPhoneDisplay(values[name], values[countryKey]);
    function update(country, number) {
      setInvalidPhone(previous => previous === name ? null : previous);
      setValues(previous => ({ ...previous, [countryKey]: country, [name]: number }));
    }
    return <ContactPhone name={name} value={contact.value} country={contact.country} error={invalidPhone === name}
      onCountryChange={country => update(country, contact.value)}
      onNumberChange={number => update(contact.country, number)}/>;
  }
  function relationshipField(key) {
    const detailsKey = key + 'Other';
    const other = values[key] === 'Other';
    return <div className="contact-relationship">
      <Field label="Relationship" value={values[key]} options={relationships} required placeholder="Select relationship"
        change={relationship => setValues(previous => {
          const next = { ...previous, [key]: relationship };
          if (relationship !== 'Other') delete next[detailsKey];
          return next;
        })}/>
      {other && field('Specify relationship', detailsKey, {
        required: true, pattern: '.*\\S.*', placeholder: 'Enter relationship', maxLength: 40,
      })}
    </div>;
  }
  function move(next) {
    setInvalidPhone(null);
    setMessage('');
    setConditionError('');
    setConditionDraft('');
    // Medical Reports' Back returns to the screen that opened it (Home or Medical Profile), not the mount-time position. (Audit F-02)
    if (next === 10 && position !== 10) reportsReturn.current = position;
    const section = next === 'blood' || next === 'conditions' ? next : null;
    setProfileSection(section);
    setPosition(section ? 2 : next);
    window.scrollTo(0, 0);
  }
  async function next(event) {
    event.preventDefault();
    if ((step === 3 && !values.allergiesAnswer) || (step === 4 && !values.medicationsAnswer)) {
      setMessage('Choose Yes or No to continue.');
      return;
    }
    if (busy || [9, 10].includes(position)) return;
    let draft = values;
    if (position === 2 && profileSection !== 'blood') {
      const answer = conditionsAnswerOf(values);
      const custom = customConditionsOf(values);
      const problem = !answer ? 'Choose an answer about medical conditions to continue.'
        : answer !== 'Yes' ? ''
        : cleanConditionText(conditionDraft) ? `Press Add to include “${cleanConditionText(conditionDraft)}”, or clear the field, before continuing.`
        : !(values.conditions ?? []).length ? 'Select at least one condition, or choose “No known conditions”.'
        : (values.conditions ?? []).includes('Other') && !custom.length ? 'Describe your other condition and press Add, or deselect Other.'
        : '';
      if (problem) {
        setConditionError(problem);
        setMessage('');
        return;
      }
      draft = { ...values, conditionsAnswer: answer };
      if (answer !== 'Yes') { draft.conditions = []; draft.conditionsOther = []; }
      else if (!draft.conditions.includes('Other')) draft.conditionsOther = [];
    }
    if (position === 1) {
      draft = { ...values };
      const contacts = [['phone', 'phoneCountry', 'relationship']];
      if (values.secondary) contacts.push(['secondPhone', 'secondPhoneCountry', 'secondRelationship']);
      for (const [numberKey, countryKey, relationshipKey] of contacts) {
        const { country } = contactPhoneDisplay(values[numberKey], values[countryKey]);
        const number = normalizeContactPhone(values[numberKey], country);
        if (!number) {
          setInvalidPhone(numberKey);
          event.currentTarget.elements.namedItem(numberKey)?.focus();
          return;
        }
        draft[numberKey] = number;
        draft[countryKey] = country;
        const detailsKey = relationshipKey + 'Other';
        if (draft[relationshipKey] === 'Other') draft[detailsKey] = draft[detailsKey].trim();
        else delete draft[detailsKey];
      }
    }
    setBusy(true);
    setMessage('');
    const nextPosition = completed ? 9 : position + 1;
    const destination = event.nativeEvent.submitter?.value;
    try {
      await saveProfile(user.uid, { position: nextPosition, values: draft });
      if (draft !== values) setValues(draft);
      if (nextPosition === 9) setCompleted(true);
      move(nextPosition === 9 && destination === 'profile' ? 12 : nextPosition);
    } catch {
      setMessage('Could not confirm your changes were saved. Check the connection and try again.');
    } finally { setBusy(false); }
  }
  if (position === 15) return <NfcEmergency user={user} move={move}/>;
  if (position === 13 || position === 14) return <EmergencyVisibility user={user} page={position === 14 ? 'preview' : 'manage'} move={move}/>;
  if (position === 12) return <ProfileOverview uid={user.uid} signOut={signOut} onPhotoChange={changePhoto} values={values} completeness={completeness} move={move}/>;
  if (position === 11) return <AccountSettings user={user} name={values.name} photo={values.photo} onPhotoChange={changePhoto} move={move} signOut={signOut}
    onSave={async name => {
      await saveProfile(user.uid, { position: 9, values: { ...values, name } });
      change('name', name);
      move(9);
    }}/>;
  if (position === 9) return <Dashboard uid={user.uid} name={values.name} photo={values.photo} onPhotoChange={changePhoto} shortcuts={shortcuts} latest={latest} completeness={completeness}
    move={move} signOut={signOut} onRemoveAssessment={async () => {
      await saveProfile(user.uid, { assessment: null });
      setLatest(null);
    }}/>;

  if (position === 10) return <main className="workflow reports-library">
    <button type="button" onClick={() => {
      if (view === 'reports') history.replaceState(null, '', appPath('/account'));
      move(reportsReturn.current ?? (completed ? 9 : initial));
    }}>{t('Back')}</button>
    <header><h1>{t('Medical Reports')}</h1><p>{t('My Reports is your private library for medical files.')}</p></header>
    {pagesPreview ? <p>{t('Saving reports is unavailable in this preview.')}</p> : <MedicalReports uid={user.uid}/>}
  </main>;

  return <main className={`workflow ${settingUp ? 'workflow-setup' : 'workflow-account'}`} data-position={position}>
    {settingUp ? <aside className="workflow-sidebar">
      <div className="brand"><img src={appPath('/design/setup-MedLinkBrandMark.svg')} alt=""/>MedLink</div>
      <p>{t('Profile Setup')}<small>{step + 1} {language === 'ar' ? 'من' : 'of'} {steps.length}</small></p>
      <ol>{steps.map((name, index) => <li key={name} aria-current={step === index && position !== 8 ? 'step' : undefined}
        data-complete={index < step || position === 8 ? 'true' : undefined}>
        <span aria-hidden="true">{index + 1}</span>{t(name)}
      </li>)}</ol>
    </aside> : <DashboardNav active="Medical Profile" move={move}/>}
    <div className="workflow-body">
      <header className="workflow-heading">
        {settingUp && <div className="setup-mobile-header">
          <button type="button" onClick={back}>{position === 0 ? t('Log out') : t('Back')}</button>
        </div>}
        {settingUp && <div className="setup-tools">
          <button type="button" onClick={toggleLanguage} lang={language === 'ar' ? 'en' : 'ar'}>
            {language === 'ar' ? 'English' : 'العربية'}
          </button>
          <button type="button" onClick={toggleTheme} aria-label={t('Dark mode')} aria-pressed={dark}>
            <span aria-hidden="true">{dark ? '☀' : '☾'}</span>{t(dark ? 'Light' : 'Dark')}
          </button>
        </div>}
        <h1>{t(profileSection === 'conditions' ? 'Chronic Conditions' : profileSection === 'blood' ? 'Blood Type' : title)}</h1>
        {!profileSection && <p className="workflow-description">{settingUp && position <= 1 ? <>
          <span className="desktop">{t(description)}</span>
          <span className="mobile">{t(position === 0 ? 'Please enter your basic details' : 'Add contacts we can reach in case of emergency')}</span>
        </> : t(description)}</p>}
        {settingUp && <progress max={7} value={step + 1} aria-label={t('Profile setup progress')}/>}
      </header>
      <form className="workflow-form" onSubmit={next}>
        <div className="workflow-card">
          {position === 0 && <>
            {field('Full Name', 'name', { required: true, placeholder: 'Enter your full name', maxLength: 100 })}
            <Choices label="Gender" options={['Male', 'Female']} selected={[values.gender]} choose={v => change('gender', v)}/>
            {field('Address', 'address', { placeholder: 'Enter your address', multiline: true })}
          </>}
          {position === 1 && <>
            <section className="workflow-card contact-card" aria-labelledby="primary-contact-heading">
              <h2 id="primary-contact-heading">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round">
                  <circle cx="9" cy="7" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/>
                  <path d="M16 4a4 4 0 0 1 0 7.5M17 15q5 1 5 6"/>
                </svg>
                {t('Primary Contact')} <span>{t('Required')}</span></h2>
              <div className="contact-fields">
                {field('Full Name', 'contact', { required: true, placeholder: 'Enter full name', maxLength: 60 })}
                {phoneField('phone', 'phoneCountry')}
                {relationshipField('relationship')}
              </div>
            </section>
            <section className="workflow-card contact-card contact-secondary" aria-labelledby="secondary-contact-heading">
              <h2 id="secondary-contact-heading">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round">
                  <circle cx="9" cy="7" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/>
                  <path d="M19 5v6m-3-3h6"/>
                </svg>
                {t('Secondary Contact')} <span>{t('Optional')}</span></h2>
              {values.secondary && <div className="contact-fields">
                {field('Full Name', 'secondName', { required: true, placeholder: 'Enter full name', maxLength: 60 })}
                {phoneField('secondPhone', 'secondPhoneCountry')}
                {relationshipField('secondRelationship')}
              </div>}
              <button type="button" onClick={() => values.secondary ? removeSecondary() : change('secondary', true)}>
                {t(values.secondary ? 'Remove secondary contact' : 'Add secondary contact')}
              </button>
            </section>
          </>}
          {position === 2 && <>
            {profileSection !== 'conditions' && <BloodTypeField value={values.blood} onChange={blood => change('blood', blood)}/>}
            {profileSection !== 'blood' && <ConditionsField values={values} change={patch} draft={conditionDraft} setDraft={setConditionDraft}
              error={conditionError} setError={setConditionError}/>}
          </>}
          {(step === 3 || step === 4) && <Entries key={step} step={step} values={values} change={change} managing={completed}/>}
          {position === 5 && (pagesPreview
            ? <><h2>{t('Upload a medical report')}</h2><p>{t('Private report uploads are unavailable in this preview.')}</p></>
            : <MedicalReports uid={user.uid} duringSetup/>)}
          {position === 6 && <>
            <Choices label="Have you had surgery?" options={['No', 'Yes']} selected={[values.surgery]} choose={v => setValues(previous => v === 'Yes' ? { ...previous, surgery: v } :
              { ...previous, surgery: v, procedure: '', date: '', surgeryNotes: '' })}/>
            {values.surgery === 'Yes' && <>{field('Surgery Type', 'procedure', { required: true })}{field('Surgery Date', 'date', { type: 'date' })}{field('Notes', 'surgeryNotes')}</>}
          </>}
          {position === 7 && <>
            <label className="workflow-field">{t('Your note (optional)')}
              <textarea rows={5} maxLength={500} value={values.note ?? ''} aria-describedby="note-help"
                onChange={e => change('note', e.target.value)} placeholder={t('For example: I carry an inhaler in my left jacket pocket.')}/></label>
            <p id="note-help" className="note-help">{t('{count} of 500 characters.', { count: (values.note ?? '').length })} {t(sharingActive ? changesNotice : 'Private until you turn on “Note for responders” in Manage Visibility.')}</p>
          </>}
          {position === 8 && <>
            <h2>{t('Your profile is ready')}</h2><strong dir="auto">{values.name}</strong>
            <p>{t('Review your medical information and choose what to share.')}</p>
            <div className="workflow-actions">
              <button type="submit" value="profile" disabled={busy}>{t('Open Medical Profile')}</button>
              <button type="submit" className="workflow-primary" disabled={busy}>{t('Open Dashboard')}</button>
            </div>
          </>}

        </div>
        {position === 2 && <p className="workflow-privacy">{t(sharingActive ? changesNotice : 'Information here is shared only if you turn it on in Manage Visibility and save.')}</p>}
        {position < 9 && <div className="workflow-actions workflow-controls">
          <button type="button" disabled={busy} onClick={back}>{settingUp && position === 0 ? t('Log out') : t('Back')}</button>
          <button className="workflow-primary" type="submit" disabled={busy}>{t(position === 8 ? 'Get Started' : submitLabel)}</button>
        </div>}
        {settingUp && position === 0 && pagesPreview &&
          <p className="workflow-demo-note">{t('Use sample details. This demo saves them in this tab until you log out.')}</p>}
        <div role="status">{t(message)}</div>
      </form>
    </div>
  </main>;
}

export function AccountWorkflow({ user }) {
  const [verified, setVerified] = useState(user.emailVerified);
  if (verified) return <PatientSetup user={user}/>;
  return <VerifyEmail user={user} onVerified={() => setVerified(true)}/>;
}

function ProfileLoading() {
  const t = useT();
  const reduceMotion = useReducedMotion();
  const still = reduceMotion ? { opacity: 1 } : undefined;
  return <main className="profile-loading" role="status" aria-live="polite" aria-label={t('Loading your medical profile')}>
    <motion.span className="profile-loading__glow profile-loading__glow--blue" aria-hidden="true"
      animate={reduceMotion ? still : { x: [0, 24, 0], y: [0, -14, 0], scale: [1, 1.08, 1] }}
      transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}/>
    <motion.span className="profile-loading__glow profile-loading__glow--cyan" aria-hidden="true"
      animate={reduceMotion ? still : { x: [0, -22, 0], y: [0, 18, 0], scale: [1, 1.12, 1] }}
      transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}/>
    <motion.section className="profile-loading__card"
      initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}>
      <div className="profile-loading__signal" aria-hidden="true">
        <motion.span className="profile-loading__orbit profile-loading__orbit--outer"
          animate={reduceMotion ? still : { rotate: 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}/>
        <motion.span className="profile-loading__orbit profile-loading__orbit--inner"
          animate={reduceMotion ? still : { rotate: -360 }}
          transition={{ duration: 17, repeat: Infinity, ease: 'linear' }}/>
        <svg viewBox="0 0 88 88" focusable="false">
          <circle className="profile-loading__core" cx="44" cy="44" r="31"/>
          <motion.path className="profile-loading__pulse" d="M19 45h13l6-12 9 24 7-14h15"
            initial={reduceMotion ? false : { pathLength: 0.15, opacity: 0.35 }}
            animate={reduceMotion ? { opacity: 1 } : { pathLength: [0.15, 1, 0.15], opacity: [0.35, 1, 0.35] }}
            transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}/>
        </svg>
      </div>
      <div className="profile-loading__brand"><img src={appPath('/design/verify-0.svg')} alt=""/><span>MedLink</span></div>
      <p className="profile-loading__eyebrow">{t('YOUR PRIVATE HEALTH SPACE')}</p>
      <h1>{t('Loading your profile')}</h1>
      <p className="profile-loading__copy">{t('Getting your dashboard ready…')}</p>
      <div className="profile-loading__skeleton" aria-hidden="true">
        <span/><span/><span/>
      </div>
      <div className="profile-loading__dots" aria-hidden="true">
        {[0, 1, 2].map(index => <motion.span key={index}
          animate={reduceMotion ? still : { opacity: [0.35, 1, 0.35], y: [0, -3, 0] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: index * 0.16, ease: 'easeInOut' }}/>) }
      </div>
    </motion.section>
  </main>;
}

function ProfileLoadError({ errorCode, onRetry, onLogout }) {
  const t = useT();
  const reduceMotion = useReducedMotion();
  const message = errorCode === 'permission-denied'
    ? 'Firebase denied access to this profile. Check the account and Firestore rules, then try again.'
    : errorCode === 'failed-precondition'
      ? 'Firestore is not ready for this project. Create the database, then try again.'
      : errorCode === 'unavailable'
        ? 'Firestore is temporarily unavailable. Check your connection, then try again.'
    : errorCode === 'profile/read-timeout'
      ? 'Firebase did not answer in time. Check your connection, then try again.'
      : errorCode === 'firebase/not-configured'
        ? 'Profile storage is not configured for this build.'
        : 'Check your connection, then try again.';
  return <main className="profile-loading profile-load-error">
    <motion.span className="profile-loading__glow profile-loading__glow--blue" aria-hidden="true"
      animate={reduceMotion ? { opacity: 1 } : { x: [0, 24, 0], y: [0, -14, 0], scale: [1, 1.08, 1] }}
      transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}/>
    <motion.span className="profile-loading__glow profile-loading__glow--cyan" aria-hidden="true"
      animate={reduceMotion ? { opacity: 1 } : { x: [0, -22, 0], y: [0, 18, 0], scale: [1, 1.12, 1] }}
      transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}/>
    <motion.section className="profile-loading__card profile-load-error__card"
      initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}>
      <motion.div className="profile-load-error__symbol" aria-hidden="true"
        animate={reduceMotion ? { scale: 1 } : { scale: [1, 1.045, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
        <span>!</span>
      </motion.div>
      <div className="profile-loading__brand"><img src={appPath('/design/verify-0.svg')} alt=""/><span>MedLink</span></div>
      <p className="profile-loading__eyebrow">{t('PROFILE CONNECTION')}</p>
      <h1>{t('We couldn’t load your profile')}</h1>
      <p className="profile-load-error__message" role="alert">{t(message)}</p>
      <div className="profile-load-error__actions">
        <button className="profile-load-error__retry" type="button" onClick={onRetry}>{t('Try again')}</button>
        <button className="profile-load-error__logout" type="button" onClick={onLogout}>{t('Log out')}</button>
      </div>
    </motion.section>
  </main>;
}

function PatientSetup({ user }) {
  const [saved, setSaved] = useState(undefined);
  const [failure, setFailure] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setSaved(undefined);
    setFailure(null);
    readProfile(user.uid).then(data => { if (active) setSaved(data); })
      .catch(error => { if (active) setFailure(error?.code || 'profile/read-failed'); });
    return () => { active = false; };
  }, [user.uid, attempt]);
  if (failure) return <ProfileLoadError errorCode={failure}
    onRetry={() => { setFailure(null); setAttempt(count => count + 1); }}
    onLogout={signOut}/>;
  if (saved === undefined) return <ProfileLoading/>;
  return <Setup user={user} saved={saved}/>;
}
