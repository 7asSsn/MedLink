import { appPath } from './paths';
import React, { useEffect, useState } from 'react';
import { authOnlyPreview, initialVerificationFailed, leaveAccount, refreshAccount, resendVerification } from './auth';
import './workflow.css';
import { readProfile, saveProfile } from './patient-data';
import { MedicalReports } from './medical-reports';

const steps = ['Personal Information', 'Emergency Contacts', 'Blood Type & Conditions', 'Allergies', 'Medications', 'Additional Information', 'Finish Setup'];
const relationships = ['Parent', 'Spouse', 'Sibling', 'Child', 'Friend', 'Other'];
const conditions = ['Diabetes', 'High Blood Pressure', 'Heart Disease', 'Asthma', 'Epilepsy', 'Kidney Problem', 'Other'];
const extra = ['Medical Reports', 'Surgical History', 'Note for Responders'];

async function signOut() {
  await leaveAccount();
  location.replace(appPath('/login'));
}

function VerifyEmail({ user, onVerified, verified }) {
  const [status, setStatus] = useState(() => initialVerificationFailed(user) ? 'The verification email could not be sent. Use Resend email to try again.' : '');
  const [busy, setBusy] = useState(false);
  async function verify(action) {
    setBusy(true);
    try {
      if (action === 'resend') {
        await resendVerification(user);
        setStatus('Verification email sent.');
      } else {
        await refreshAccount(user);
        if (user.emailVerified) onVerified();
        else setStatus('Open the verification link in your inbox, then try again.');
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
      {verified ? <>
        <header><h1>Email verified</h1><p>You're signed in. Medical profile setup is unavailable in this preview.</p></header>
        <button className="primary" onClick={signOut}>Log out</button>
      </> : <>
      <header><h1>Verify your email</h1><p>Open the verification link sent to <strong>{user.email}</strong> to activate your account.</p></header>
      <button className="primary" disabled={busy} onClick={() => verify('check')}>I've verified my email</button>
      <button className="resend" disabled={busy} onClick={() => verify('resend')}>Resend email</button>
      <button className="different-email" onClick={signOut}>Use a different email</button>
      <div role="status">{status}</div>
      </>}
    </div>
  </section></main>;
}

function Field({ label, value = '', change, options, type = 'text', required = false, placeholder }) {
  return <label className="workflow-field">{label}
    {options ? <select required={required} value={value} onChange={e => change(e.target.value)}>
      <option value="">{placeholder ?? 'Select an option'}</option>
      {options.map(option => <option key={option}>{option}</option>)}
    </select> : <input required={required} type={type} value={value} placeholder={placeholder} onChange={e => change(e.target.value)}/>}
  </label>;
}

function Choices({ label, options, selected, choose }) {
  return <fieldset><legend>{label}</legend><div className="workflow-actions">
    {options.map(option => <button key={option} type="button" aria-pressed={selected.includes(option)} onClick={() => choose(option)}>{option}</button>)}
  </div></fieldset>;
}

function Entries({ step, values, change }) {
  const allergy = step === 3;
  const label = allergy ? 'Allergy' : 'Medication';
  const key = allergy ? 'allergies' : 'medications';
  const items = values[key] ?? [{}];
  function changeEntriesAnswer(answer) {
    change(key + 'Answer', answer);
    if (answer === 'No') change(key, []);
    if (answer === 'Yes' && !items.length) change(key, [{}]);
  }
  function edit(index, property, value) {
    change(key, items.map((item, i) => i === index ? { ...item, [property]: value } : item));
  }
  return <>
    <Choices label={allergy ? 'Do you have any allergies?' : 'Are you currently taking any medications?'}
      options={['No', 'Yes']} selected={[values[key + 'Answer']]} choose={answer => changeEntriesAnswer(answer)}/>
    {values[key + 'Answer'] === 'Yes' && <>
      {items.map((item, i) => <fieldset className="workflow-entry" key={i}><legend>{label} {i + 1}</legend>
        {allergy && <Field label="Allergy Type" value={item.type} change={v => edit(i, 'type', v)} options={['Food', 'Medication', 'Environmental', 'Other']} required/>}
        <Field label={label + ' Name'} value={item.name} change={v => edit(i, 'name', v)} required/>
        {allergy ? <Field label="Severity" value={item.severity} change={v => edit(i, 'severity', v)} options={['Mild', 'Moderate', 'Severe']} required/> : <>
          <Field label="Dosage" value={item.dose} change={v => edit(i, 'dose', v)} required/>
          <Field label="Time / Schedule" value={item.schedule} change={v => edit(i, 'schedule', v)} required/>
        </>}
        {i > 0 && <button type="button" onClick={() => change(key, items.filter((_, index) => index !== i))}>Remove</button>}
      </fieldset>)}
      <button type="button" onClick={() => change(key, [...items, {}])}>Add another {label.toLowerCase()}</button>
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
  const initial = saved?.position ?? 0;
  const view = new URLSearchParams(location.search).get('view');
  const destinations = { profile: 0, reports: 10, settings: 11 };
  const [position, setPosition] = useState(initial === 9 ? destinations[view] ?? 9 : initial);
  const [values, setValues] = useState(saved?.values ?? { name: user.displayName ?? '' });
  const [latest, setLatest] = useState(saved?.assessment ?? null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(saved?.position === 9);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (new URLSearchParams(location.search).has('view')) history.replaceState(null, '', appPath('/account'));
  }, []);
  const stepsByPosition = [0, 1, 2, 3, 4, 5, 5, 5, 6];
  const step = stepsByPosition[position];
  const title = position === 11 ? 'My Account' : position === 10 ? 'Medical Reports' : position === 9 ? 'Home' : position === 8 ? 'Profile Setup Complete' : extra[position - 5] ?? steps[step];
  const change = (key, value) => setValues(previous => ({ ...previous, [key]: value }));
  function removeSecondary() {
    setValues(({ secondName, secondPhone, secondRelationship, ...remaining }) => ({ ...remaining, secondary: false }));
  }
  const shortcuts = [
    ['Blood Type', values.blood || 'Unknown', 2],
    ['Allergies', values.allergiesAnswer === 'Yes' ? (values.allergies?.length ?? 0) : 0, 3],
    ['Medications', values.medicationsAnswer === 'Yes' ? (values.medications?.length ?? 0) : 0, 4],
    ['Emergency Contacts', values.secondary ? 2 : 1, 1],
    ['Medical Profile', '', 0],
    ['Medical Reports', '', 10],
    ['Settings', '', 11],
  ];
  const matches = shortcuts.filter(([label]) => label.toLowerCase().includes(query.trim().toLowerCase()));
  const shownPosition = position >= 9 ? 'Home' : 'Profile Setup';
  useEffect(() => {
    document.title = title + ' | MedLink';
  }, [title]);
  const field = (label, key, props = {}) => <Field label={label} value={values[key]} change={v => change(key, v)} {...props}/>;
  function move(next) {
    setMessage('');
    setPosition(next);
    window.scrollTo(0, 0);
  }
  async function next(event) {
    event.preventDefault();
    if ((step === 3 && !values.allergiesAnswer) || (step === 4 && !values.medicationsAnswer)) {
      setMessage('Choose Yes or No to continue.');
      return;
    }
    if (busy || [9, 10].includes(position)) return;
    setBusy(true);
    setMessage('');
    const nextPosition = completed ? 9 : position + 1;
    try {
      await saveProfile(user.uid, { position: nextPosition, values });
      if (nextPosition === 9) setCompleted(true);
      move(nextPosition);
    } catch {
      setMessage('Could not save your changes. Check the connection and try again.');
    } finally { setBusy(false); }
  }
  return <main className="workflow">
    <aside className="workflow-sidebar">
      <div className="brand"><img src={appPath('/design/imgIcon.svg')} alt=""/>MedLink</div>
      <p>{shownPosition}</p>
      {position < 9 && <ol>{steps.map((name, index) => <li key={name} aria-current={step === index ? 'step' : undefined}>
        <span>{index < step || position === 8 ? '✓' : index + 1}</span>{name}
      </li>)}</ol>}
      <button type="button" onClick={signOut}>Log out</button>
    </aside>
    <div className="workflow-body">
      {position < 9 && <progress max={7} value={step + 1} aria-label="Profile setup progress"/>}
      <h1>{title}</h1>
      <p className="workflow-description">{position === 9 ? 'Your health, always connected.' : descriptions[step]}</p>
      <form className="workflow-form" onSubmit={next}>
        <div className="workflow-card">
          {position === 0 && <>
            {field('Full Name', 'name', { required: true })}
            <Choices label="Gender" options={['Male', 'Female']} selected={[values.gender]} choose={v => change('gender', v)}/>
            {field('Address', 'address', { placeholder: 'Enter your address' })}
          </>}
          {position === 1 && <>
            <h2>Primary Contact</h2>
            {field('Full Name', 'contact', { required: true })}{field('Phone number', 'phone', { type: 'tel', required: true })}
            {field('Relationship', 'relationship', { options: relationships, required: true })}
            <button type="button" onClick={() => values.secondary ? removeSecondary() : change('secondary', true)}>{values.secondary ? 'Remove secondary contact' : 'Add secondary contact'}</button>
            {values.secondary && <><h2>Secondary Contact</h2>{field('Full Name', 'secondName', { required: true })}
              {field('Phone number', 'secondPhone', { type: 'tel', required: true })}{field('Relationship', 'secondRelationship', { options: relationships, required: true })}</>}
          </>}
          {position === 2 && <>
            {field('Blood Type', 'blood', { options: ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'], placeholder: 'Select blood type' })}
            <Choices label="Do you have any medical conditions?" options={conditions} selected={values.conditions ?? []} choose={v => {
              const current = values.conditions ?? [];
              change('conditions', current.includes(v) ? current.filter(c => c !== v) : [...current, v]);
            }}/>
          </>}
          {(step === 3 || step === 4) && <Entries step={step} values={values} change={change}/>}
          {position === 5 && <MedicalReports uid={user.uid}/>}
          {position === 6 && <>
            <Choices label="Have you had surgery?" options={['No', 'Yes']} selected={[values.surgery]} choose={v => setValues(previous => v === 'Yes' ? { ...previous, surgery: v } :
              { ...previous, surgery: v, procedure: '', date: '', surgeryNotes: '' })}/>
            {values.surgery === 'Yes' && <>{field('Surgery Type', 'procedure', { required: true })}{field('Surgery Date', 'date', { type: 'date' })}{field('Notes', 'surgeryNotes')}</>}
          </>}
          {position === 7 && <>
            <label className="workflow-field">Your note<textarea value={values.note ?? ''} onChange={e => change('note', e.target.value)} placeholder="Optional note"/></label>
            <p>Emergency visibility · Keep private</p>
          </>}
          {position === 8 && <><h2>Your profile is ready</h2><strong>{values.name}</strong><p>Review your medical information.</p><button className="workflow-primary" type="submit" disabled={busy}>Open Dashboard</button></>}
          {position === 9 && <>
            <label className="workflow-field">Search
              <input type="search" placeholder="Search for anything..." value={query} onChange={e => setQuery(e.target.value)}/>
            </label>
            <h2>Latest assessment</h2>
            <p>{latest ? (latest.disease_pattern ? 'Research result: disease-present pattern' : 'Research result: disease-absent pattern') : 'Information needed'}</p>
            <div className="workflow-actions">
              <a href={appPath('/assessment')}>Continue assessment</a>
              {latest && <button type="button" disabled={busy} onClick={async () => {
                setBusy(true);
                try { await saveProfile(user.uid, { assessment: null }); setLatest(null); }
                catch { setMessage('Could not remove the assessment. Try again.'); }
                finally { setBusy(false); }
              }}>Remove saved assessment</button>}
            </div>
            <h2>Quick Access</h2>
            {matches.map(([label, value, destination]) => <button type="button" key={label} onClick={() => move(destination)}>{label}{value !== '' && ' · ' + value}</button>)}
            {!matches.length && <p>No matching sections.</p>}
          </>}
          {position === 10 && <><button type="button" onClick={() => move(9)}>Back</button><MedicalReports uid={user.uid}/></>}
          {position === 11 && <>
            <button type="button" disabled={busy} onClick={() => move(9)}>← Back</button>
            <h2>Patient account</h2>
            {field('Full name', 'name', { required: true })}
            <label className="workflow-field">Email address<input type="email" value={user.email ?? ''} readOnly/></label>
            <div className="workflow-actions">
              <button type="button" disabled={busy} onClick={() => move(0)}>Medical Profile</button>
              <a href={appPath('/forgot-password')}>Reset password</a>
              <button type="submit" className="workflow-primary" disabled={busy}>Save changes</button>
            </div>
          </>}

        </div>
        {position < 9 && <div className="workflow-actions">
          {(position > 0 || completed) && <button type="button" disabled={busy} onClick={() => move(completed ? 9 : position - 1)}>← Back</button>}
          {position !== 8 && <button className="workflow-primary" type="submit" disabled={busy}>{completed ? 'Save changes' : position === 5 ? 'Continue' : 'Save & Continue'}</button>}
        </div>}
        <div role="status">{message}</div>
      </form>
    </div>
  </main>;
}

export function AccountWorkflow({ user }) {
  const [verified, setVerified] = useState(user.emailVerified);
  if (verified && !authOnlyPreview) return <PatientSetup user={user}/>;
  return <VerifyEmail user={user} verified={verified} onVerified={() => setVerified(true)}/>;
}

function PatientSetup({ user }) {
  const [saved, setSaved] = useState(undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    readProfile(user.uid).then(data => { if (active) setSaved(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [user.uid, attempt]);
  if (failed) return <main className="workflow"><div className="workflow-body"><p role="alert">Could not load your medical profile.</p>
    <button onClick={() => { setFailed(false); setAttempt(count => count + 1); }}>Retry</button>
    <button onClick={signOut}>Log out</button></div></main>;
  if (saved === undefined) return <p role="status">Loading profile…</p>;
  return <Setup user={user} saved={saved}/>;
}
