import { appPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { readReport } from './report';
import './assessment.css';
import { authOnlyPreview, watchAccount } from './auth';
import { loadReport, saveProfile } from './patient-data';

const fields = [
  ['age', 'Age', 'years', 'Enter age in whole years', 'imgLucideUserRound'],
  ['trestbps', 'Resting systolic blood pressure', 'mmHg', 'From your clinical record', 'imgLucideHeartPulse'],
  ['chol', 'Total cholesterol', 'mg/dL', 'From your clinical record', 'imgLucideDroplet'],
  ['thalach', 'Maximum heart rate achieved', 'bpm', 'From an exercise test', 'imgLucideHeartPulse1'],
];
const sample = { age: 54, trestbps: 132, chol: 210, thalach: 154 };

function Icon({ name }) {
  return <img src={appPath('/design/assessment-' + name + '.svg')} alt=""/>;
}

export function Assessment() {
  const savedReport = new URLSearchParams(location.search).has('report');
  const fileInput = useRef(null);
  const [values, setValues] = useState({});
  const [sources, setSources] = useState({});
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function update(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
    setSources(previous => ({ ...previous, [key]: '' }));
    setPreview(null);
    setResult(null);
  }

  async function upload(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (file) await importReport(file);
  }

  async function importReport(file) {
    setBusy(true);
    setMessage('Reading report…');
    setPreview(null);
    setResult(null);
    try {
      const candidates = await readReport(file);
      setValues(previous => ({
        age: previous.age,
        ...Object.fromEntries(Object.entries(candidates).map(([key, item]) => [key, item.value])),
      }));
      setSources(Object.fromEntries(Object.entries(candidates).map(([key, item]) => [key, item.source])));
      setMessage(Object.keys(candidates).length ? 'Check the extracted values and fill any missing measurements.' : 'No matching measurements found. Enter measured values manually.');
    } catch (error) {
      setMessage(error.message || 'Could not read this report.');
    } finally { setBusy(false); }
  }

  const [user, setUser] = useState(null);
  useEffect(() => watchAccount(setUser), []);
  useEffect(() => {
    const reportId = new URLSearchParams(location.search).get('report');
    if (authOnlyPreview || !user?.emailVerified || !reportId || !/^[^/]{38,157}$/.test(reportId)) return;
    let active = true;
    loadReport(user.uid, reportId).then(blob => {
      if (active) importReport(new File([blob], reportId.slice(37), { type: blob.type }));
    }).catch(() => { if (active) setMessage('Could not open the saved report.'); });
    return () => { active = false; };
  }, [user]);

  async function saveResult() {
    setBusy(true);
    setMessage('');
    try {
      const { disease_pattern, model } = result;
      await saveProfile(user.uid, { assessment: { disease_pattern, model, inputs: preview, savedAt: Date.now() } });
      setMessage('Assessment saved.');
    } catch {
      setMessage('Could not save the assessment. Try again.');
    } finally { setBusy(false); }
  }

  function review(event) {
    event.preventDefault();
    setResult(null);
    setMessage('');
    setPreview(Object.fromEntries(fields.map(([key]) => [key, Number(values[key])])));
  }

  async function predict() {
    if (authOnlyPreview) {
      setMessage('Model predictions are unavailable in this public preview.');
      return;
    }
    setResult(null);
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preview),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'The assessment service is unavailable.');
      setResult(data);
    } catch (error) {
      setMessage(error instanceof SyntaxError ? 'The assessment service is unavailable.' : error.message);
    } finally { setBusy(false); }
  }

  return <main className="assessment">
    <aside className="assessment-sidebar">
      <div className="brand"><Icon name="imgMedLinkBrandMark"/>MedLink</div>
      <nav aria-label="MedLink">
        <a href={appPath('/account')}><Icon name="imgHouse"/>Home</a>
        <a href={appPath('/assessment')} aria-current="page"><Icon name="imgHeart"/>AI Assessment</a>
        <a href={appPath('/account?view=profile')}><Icon name="imgUserRound"/>Medical Profile</a>
        <span><Icon name="imgNfc"/>NFC &amp; Emergency</span>
        <a href={appPath('/account?view=settings')}><Icon name="imgSettings"/>Settings</a>
      </nav>
      <div className="assessment-waves"><Icon name="imgVector"/><Icon name="imgVector1"/></div>
    </aside>
    <div className="assessment-body">
      <div className="assessment-top"><a href={appPath(savedReport ? '/account?view=reports' : '/account')}>← Back</a><span>AI Assessment</span></div>
      <h1>Clinical Information</h1>
      <p>Enter clinical values manually or import them from a medical report.</p>
      <p className="assessment-note">Research demo · Use sample or synthetic records. The output describes a pattern learned from historical data.</p>
      <div className="assessment-sources">
        <div className="assessment-card manual"><h2><span><Icon name="imgLucidePencil"/></span>Enter Manually</h2><p>Enter values from your clinical records.</p></div>
        <div className="assessment-card">
          <h2><span><Icon name="imgLucideFileText"/></span>Use Medical Report (OCR)</h2>
          <input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png,.csv" hidden onChange={upload}/>
          <button disabled={busy} onClick={() => fileInput.current.click()}>Upload Medical Report</button>
        </div>
      </div>
      <form onSubmit={review}>
        <div className="assessment-grid">
          <div className="assessment-card">
            <h2>Clinical measurements</h2>
            {fields.map(([key, label, unit, hint, icon]) => <label className="assessment-field" key={key}>
              <span className="measurement-icon"><Icon name={icon}/></span>
              <span><strong>{label}</strong><small>{hint}</small></span>
              <input disabled={busy} type="number" min={key === 'age' ? 29 : 1} max={key === 'age' ? 77 : 1000}
                step={key === 'age' ? 1 : 'any'} value={values[key] ?? ''} required
                onChange={e => update(key, e.target.value)} placeholder="Enter value"/>
              <span>{unit}</span>
              {sources[key] && <small className="measurement-source">{sources[key]}</small>}
            </label>)}
          </div>
          <div className="assessment-card assessment-guidance">
            <span><Icon name="imgLucideHeartPulse"/></span>
            <h2>Use measured values</h2>
            <p>Use values from a clinical record or a recent exercise test. Review entries before assessment.</p>
            <p>Single-record CSV columns are age, trestbps, chol and thalach.</p>
          </div>
        </div>
        <div className="workflow-actions">
          <button className="assessment-primary" disabled={busy}>Review values</button>
          <button type="button" disabled={busy} onClick={() => {
            setValues(sample); setSources({}); setPreview(null); setResult(null); setMessage('Synthetic sample loaded.');
          }}>Load sample values</button>
        </div>
      </form>
      {preview && <div className="assessment-card assessment-result">
        <h2>Review clinical values</h2>
        <dl>{fields.map(([key, label, unit]) => <div key={key}><dt>{label}</dt><dd>{preview[key]} {unit}</dd></div>)}</dl>
        <button className="assessment-primary" disabled={busy} onClick={predict}>{busy ? 'Working…' : 'Run demo assessment'}</button>
        {result && <div role="status">
          <p><strong>{result.disease_pattern ? 'Pattern classified as disease present' : 'Pattern classified as disease absent'}</strong></p>
          <p>Cleveland holdout accuracy: {(result.holdout.accuracy * 100).toFixed(1)}% ({result.holdout.correct}/{result.holdout.rows}).</p>
          <p>For demonstration only. This classification cannot establish your diagnosis or future risk.</p>
          {user?.emailVerified && <button type="button" disabled={busy} onClick={saveResult}>Save assessment</button>}
        </div>}
      </div>}
      <div role="status">{message}</div>
    </div>
  </main>;
}
