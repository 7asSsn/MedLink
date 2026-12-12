import { appPath } from './paths';
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { FadeContent } from './ui/fade-content';
import { WavyBackground } from './ui/wavy-background';
import { BackgroundBox } from './ui/background-box';
import { MaskedHeading } from './ui/masked-heading';
import Ferrofluid from './ui/ferrofluid';
import HoldButton from './ui/hold-button';
import { z } from 'zod';
import { readReport, reportSizeLimit } from './report';
import { ReportPreview } from './report-preview';
import './assessment.css';
import { pagesPreview, watchAccount } from './auth';
import { loadReport, saveProfile, uploadReport } from './patient-data';

const fields = [
  ['age', 'Age', 'years', 'Enter age in whole years', 'imgLucideUserRound'],
  ['trestbps', 'Resting systolic blood pressure', 'mmHg', 'The top blood pressure number measured at rest', 'imgLucideHeartPulse'],
  ['chol', 'Total cholesterol', 'mg/dL', 'From your clinical record', 'imgLucideDroplet'],
  ['thalach', 'Maximum heart rate achieved', 'bpm', 'Measured peak during an exercise stress test', 'imgLucideHeartPulse1'],
];
const sample = { age: 54, trestbps: 132, chol: 210, thalach: 154 };
const modelRanges = {
  age: { min: 29, max: 77 },
  trestbps: { min: 94, max: 200 },
  chol: { min: 126, max: 564 },
  thalach: { min: 71, max: 202 },
};
const numericDraft = /^[0-9٠-٩۰-۹]*(?:[.٫][0-9٠-٩۰-۹]*)?$/;
const exerciseRateGuidance = 'Use the peak heart rate measured during an exercise stress test. Leave it blank if unavailable. Estimates such as 220 − age and smartwatch readings cannot be used for this field.';
const numberEntry = z.string().regex(/^\d+(?:\.\d+)?$|^\.\d+$/, 'Enter a number.').transform(Number);
const measurement = numberEntry.pipe(z.number().min(1, 'Enter a value from 1 to 1,000.').max(1000, 'Enter a value from 1 to 1,000.'));
const measurementSchema = z.object({
  age: numberEntry.pipe(z.number().int('Enter age in whole years.').min(0, 'Enter an age from 0 to 130.').max(130, 'Enter an age from 0 to 130.')).optional(),
  trestbps: measurement.optional(),
  chol: measurement.optional(),
  thalach: measurement.optional(),
});

function confirmMeasurements(values, setErrors, onConfirm) {
  const entered = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '' && value !== undefined));
  for (const key of Object.keys(entered)) {
    entered[key] = String(entered[key]).trim()
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
      .replace('٫', '.');
  }
  const parsed = measurementSchema.safeParse(entered);
  if (!parsed.success) {
    setErrors(z.flattenError(parsed.error).fieldErrors);
    return;
  }
  setErrors({});
  onConfirm(parsed.data);
}

function Icon({ name }) {
  if (name === 'imgMedLinkBrandMark') return <img src={appPath('/design/assessment-' + name + '.svg')} alt=""/>;
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false };
  if (name === 'imgLucideUserRound' || name === 'imgUserRound') return <svg {...common}><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></svg>;
  if (name === 'imgLucideHeartPulse' || name === 'imgLucideHeartPulse1') return <svg {...common}><path d="M20.8 8.6c0 5.4-8.8 11.4-8.8 11.4S3.2 14 3.2 8.6A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.8 2.2Z"/><path d="M4 12h4l2-3 3.2 6 2-3H20"/></svg>;
  if (name === 'imgLucideDroplet') return <svg {...common}><path d="M12 3.2S5.5 10.4 5.5 14.1a6.5 6.5 0 0 0 13 0C18.5 10.4 12 3.2 12 3.2Z"/><path d="M9 15.2a3.2 3.2 0 0 0 3.1 2.5"/></svg>;
  if (name === 'imgLucideFileText') return <svg {...common}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>;
  if (name === 'imgLucidePencil') return <svg {...common}><path d="m15 5 4 4M4 20l4.4-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.4 16 4 20Z"/></svg>;
  if (name === 'imgHouse') return <svg {...common} viewBox="0 0 32 32" strokeWidth="2.1"><path d="m5 14 11-9 11 9v12a2 2 0 0 1-2 2h-6v-9h-6v9H7a2 2 0 0 1-2-2Z"/><path d="M11 13.5 16 9l5 4.5"/><circle className="nav-icon-beacon" cx="24" cy="8" r="1.5" fill="currentColor" stroke="none"/></svg>;
  if (name === 'imgHeart') return <svg {...common} viewBox="0 0 32 32" strokeWidth="2.1"><path d="M27 13.1C27 21 16 28 16 28S5 21 5 13.1C5 6.7 13.5 4.3 16 10c2.5-5.7 11-3.3 11 3.1Z"/><path className="nav-icon-pulse" d="M7.5 16h5l2.2-4 3.2 8 2.2-4H25"/><circle className="nav-icon-beacon" cx="26" cy="7" r="1.3" fill="currentColor" stroke="none"/></svg>;
  if (name === 'imgNfc') return <svg {...common} viewBox="0 0 32 32" strokeWidth="2.1"><circle className="nav-icon-beacon" cx="6" cy="16" r="1.7" fill="currentColor" stroke="none"/><path className="nav-icon-signal" d="M11 10a8.5 8.5 0 0 1 0 12M15 6a14 14 0 0 1 0 20M19 3a18 18 0 0 1 0 26"/></svg>;
  if (name === 'imgUserRound') return <svg {...common} viewBox="0 0 32 32" strokeWidth="2.1"><path className="nav-icon-orbit" d="M5.5 12a10.5 10.5 0 0 1 4-8M26.5 12a10.5 10.5 0 0 0-4-8"/><circle cx="16" cy="12" r="4.3"/><path d="M6 28c.7-5.9 4.2-9 10-9s9.3 3.1 10 9"/><path className="nav-icon-orbit" d="M3 18v4m26-4v4"/></svg>;
  if (name === 'imgSettings') return <svg {...common} viewBox="0 0 32 32" strokeWidth="2.1"><path d="M13.4 3.5h5.2l1 3.2 2.7 1.6 3.2-.9 2.6 4.5-2.4 2.3v3.6l2.4 2.3-2.6 4.5-3.2-.9-2.7 1.6-1 3.2h-5.2l-1-3.2-2.7-1.6-3.2.9-2.6-4.5 2.4-2.3v-3.6l-2.4-2.3 2.6-4.5 3.2.9 2.7-1.6Z"/><circle cx="16" cy="16" r="4.1"/><circle className="nav-icon-beacon" cx="26" cy="6" r="1.3" fill="currentColor" stroke="none"/></svg>;
  if (name === 'imgLucideInfo') return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>;
  if (name === 'imgLucideCircleCheck') return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>;
  if (name === 'imgLucideMinus') return <svg {...common}><path d="M5 12h14"/></svg>;
  if (name === 'imgLucideGripHorizontal') return <svg {...common}><circle cx="8" cy="7" r=".8"/><circle cx="12" cy="7" r=".8"/><circle cx="16" cy="7" r=".8"/><circle cx="8" cy="12" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="16" cy="12" r=".8"/><circle cx="8" cy="17" r=".8"/><circle cx="12" cy="17" r=".8"/><circle cx="16" cy="17" r=".8"/></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="9"/></svg>;
}

function AccuracyGauge({ holdout, modelScore, reducedMotion }) {
  const target = Math.max(0, Math.min(100, Number(modelScore || 0) * 100));
  const validation = Math.max(0, Math.min(100, Number(holdout?.accuracy || 0) * 100));
  const [displayed, setDisplayed] = useState(reducedMotion ? target : 0);
  const gradientId = useId().replace(/:/g, '');
  const glowId = useId().replace(/:/g, '');
  const correct = Number(holdout?.correct || 0);
  const rows = Number(holdout?.rows || 0);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayed(target);
      return undefined;
    }
    const start = performance.now();
    let frame = 0;
    const tick = now => {
      const progress = Math.min(1, (now - start) / 1250);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplayed(target * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, target]);

  return <div className="assessment-accuracy" role="img"
    aria-label={`Random Forest model score for these entered values: ${target.toFixed(1)} percent. Separate Cleveland validation accuracy: ${validation.toFixed(1)} percent, ${correct} of ${rows} past records correct. The score is not a diagnosis or personal disease probability.`}>
    <div className="assessment-accuracy-gauge">
      <svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#58c8ff"/>
            <stop offset="55%" stopColor="#55e4e8"/>
            <stop offset="100%" stopColor="#f2fdff"/>
          </linearGradient>
          <filter id={glowId} x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="3.5" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
        <circle className="assessment-accuracy-ticks" cx="80" cy="80" r="72"/>
        <circle className="assessment-accuracy-track" cx="80" cy="80" r="59"/>
        <motion.circle className="assessment-accuracy-progress" cx="80" cy="80" r="59"
          transform="rotate(-90 80 80)"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: target / 100 }}
          transition={{ duration: reducedMotion ? 0 : 1.3, delay: reducedMotion ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
          stroke={`url(#${gradientId})`} filter={`url(#${glowId})`}/>
        <circle className="assessment-accuracy-node" cx="80" cy="8" r="2.4"/>
      </svg>
      <div className="assessment-accuracy-value" aria-hidden="true">
        <strong>{displayed.toFixed(1)}<span>%</span></strong>
        <small>MODEL SCORE</small>
      </div>
    </div>
    <p className="assessment-accuracy-count"><span>Validation accuracy</span><strong>{validation.toFixed(1)}% · {correct}/{rows}</strong></p>
  </div>;
}

const scrubTipQuery = '(pointer: coarse), (max-width: 720px)';

/** Accessible hover/focus tooltip for the scrubber, rendered in a portal so card overflow never clips it. */
function ScrubTooltip({ id, anchor, shell, text }) {
  const ref = useRef(null);
  const [place, setPlace] = useState(null);
  useLayoutEffect(() => {
    const tip = ref.current;
    if (!tip || !anchor.current || !shell.current) return;
    const handle = anchor.current.getBoundingClientRect();
    const field = shell.current.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    const margin = 8;
    let left = Math.min(field.right, window.innerWidth - margin) - width;
    left = Math.max(margin, left);
    let top = handle.top - 8 - height;
    if (top < margin) top = handle.bottom + 8;
    setPlace({ left, top });
  }, [anchor, shell, text]);
  return createPortal(
    <div ref={ref} id={id} role="tooltip" className="measurement-tooltip"
      style={place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: 'hidden' }}>{text}</div>,
    document.body);
}

function ScrubField({ label, value, disabled, inputId, inputMode, placeholder, describedBy, invalid, onChange }) {
  const inputRef = useRef(null);
  const drag = useRef(null);
  const isAge = label === 'Age';
  const min = isAge ? 0 : 1;
  const max = isAge ? 130 : 1000;
  const clamp = number => Math.min(max, Math.max(min, number));
  const shellRef = useRef(null);
  const handleRef = useRef(null);
  const timer = useRef(0);
  const pointerFocus = useRef(false);
  const tipId = useId();
  const [tipOpen, setTipOpen] = useState(false);
  const tipText = value ? 'Drag left or right to fine-tune this measured value' : 'Type a measured value first, then drag to fine-tune';
  const canTip = () => !disabled && !window.matchMedia(scrubTipQuery).matches;
  const hideTip = () => { window.clearTimeout(timer.current); setTipOpen(false); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!tipOpen) return undefined;
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('resize', hideTip);
    const onKey = event => { if (event.key === 'Escape') hideTip(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('scroll', hideTip, true); window.removeEventListener('resize', hideTip); window.removeEventListener('keydown', onKey); };
  }, [tipOpen]);

  function adjust(direction, multiplier = 1) {
    if (String(value ?? '').trim() === '') {
      inputRef.current?.focus();
      return;
    }
    const current = Number(value);
    if (!Number.isFinite(current)) {
      inputRef.current?.focus();
      return;
    }
    onChange(String(clamp(current + direction * multiplier)));
  }

  return <span className="measurement-input-shell" ref={shellRef}>
    <input ref={inputRef} id={inputId} disabled={disabled} type="text" inputMode={inputMode}
      autoComplete="off" spellCheck={false} value={String(value ?? '')} placeholder={placeholder}
      aria-labelledby={`${inputId}-label`} aria-describedby={describedBy} aria-invalid={invalid}
      onChange={event => onChange(event.currentTarget.value)}/>
    <button ref={handleRef} className="measurement-scrubber" type="button" disabled={disabled}
      aria-describedby={tipOpen ? tipId : `${tipId}-hint`}
      onMouseEnter={() => { if (!canTip()) return; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setTipOpen(true), 300); }}
      onMouseLeave={hideTip}
      onFocus={event => { if (!pointerFocus.current && canTip() && event.currentTarget.matches(':focus-visible')) setTipOpen(true); }}
      onBlur={hideTip}
      aria-label={value ? `Fine-tune ${label} by dragging or using the arrow keys.` : `Enter ${label} first, then drag to fine-tune.`}
      onKeyDown={event => {
        if (event.key === 'Escape') hideTip();
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { event.preventDefault(); adjust(1, event.shiftKey ? 10 : 1); }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); adjust(-1, event.shiftKey ? 10 : 1); }
      }}
      onPointerDown={event => {
        hideTip();
        pointerFocus.current = true;
        if (!value || !Number.isFinite(Number(value))) { inputRef.current?.focus(); return; }
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointerId: event.pointerId, x: event.clientX, value: Number(value), step: 0 };
      }}
      onPointerMove={event => {
        const active = drag.current;
        if (!active || active.pointerId !== event.pointerId) return;
        const step = Math.trunc((event.clientX - active.x) / 10);
        if (step === active.step) return;
        active.step = step;
        onChange(String(clamp(active.value + step)));
      }}
      onPointerUp={event => { pointerFocus.current = false; if (drag.current?.pointerId === event.pointerId) drag.current = null; }}
      onPointerCancel={() => { pointerFocus.current = false; drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <Icon name="imgLucideGripHorizontal"/>
    </button>
    {!tipOpen && <span className="assessment-sr-only" id={`${tipId}-hint`}>{tipText}</span>}
    {tipOpen && <ScrubTooltip id={tipId} anchor={handleRef} shell={shellRef} text={tipText}/>}
  </span>;
}

function MeasurementFields({ values, sources = {}, errors, busy, onChange }) {
  const fieldId = useId();
  const [pressureSkipped, setPressureSkipped] = useState(false);
  return fields.map(([key, label, unit, hint, icon]) => <React.Fragment key={key}>
  <div className="assessment-field">
    <span className="measurement-icon"><Icon name={icon}/></span>
    <span><label htmlFor={`${fieldId}-${key}`} id={`${fieldId}-${key}-label`}><strong>{label}</strong></label><small id={`${fieldId}-${key}-hint`}>{hint}</small></span>
    <ScrubField label={label} inputId={`${fieldId}-${key}`} disabled={busy}
      inputMode={key === 'age' ? 'numeric' : 'decimal'} value={values[key]}
      placeholder={unit}
      describedBy={`${fieldId}-${key}-unit ${fieldId}-${key}-hint${errors[key] ? ` ${fieldId}-${key}-error` : ''}${sources[key] ? ` ${fieldId}-${key}-source` : ''}`}
      invalid={Boolean(errors[key])}
      onChange={value => {
        if (!numericDraft.test(value)) return;
        if (key === 'trestbps') setPressureSkipped(false);
        onChange(key, value);
      }}/>
    <span className="assessment-sr-only" id={`${fieldId}-${key}-unit`}>Unit: {unit}</span>
    {sources[key] && <small className="measurement-source" id={`${fieldId}-${key}-source`}>{sources[key].source}</small>}
    {errors[key] && <small className="measurement-source measurement-error" role="alert" id={`${fieldId}-${key}-error`}>{errors[key][0]}</small>}
  </div>
  {key === 'trestbps' && <div className="pressure-help">
    <button className="pressure-skip-button star-border" type="button" disabled={busy} onClick={() => {
      onChange('trestbps', '');
      setPressureSkipped(true);
    }}><span className="pressure-skip-icon" aria-hidden="true"><Icon name="imgLucideMinus"/></span>I don’t have a blood pressure reading</button>
    {pressureSkipped && !values.trestbps && <p className="pressure-skipped" role="status"><span aria-hidden="true"><Icon name="imgLucideCircleCheck"/></span>Blood pressure left blank. You can review your other values and enter a reading later.</p>}
    <details className="pressure-help-details">
      <summary>
        <span className="pressure-help-icon" aria-hidden="true"><Icon name="imgLucideInfo"/></span>
        <span className="pressure-help-summary"><strong>How to measure blood pressure</strong><small>Three steps for a more reliable reading</small></span>
      </summary>
      <div className="pressure-help-content">
        <p>Use an upper-arm monitor at home, or ask at a pharmacy or clinic.</p>
        <ol>
          <li>Sit quietly for 5 minutes with your feet flat and your arm supported at heart level.</li>
          <li>Avoid caffeine and smoking for 30 minutes before measuring.</li>
          <li>Take two readings one minute apart and enter the average of the top numbers.</li>
        </ol>
      <a className="animated-link" href="https://www.cdc.gov/high-blood-pressure/measure/index.html">CDC blood pressure measurement guide</a>
      </div>
    </details>
  </div>}
  </React.Fragment>);
}

function ReportReview({ report, age, user, onReplace, onCancel, onConfirm }) {
  const { file, saved } = report;
  const [candidates, setCandidates] = useState({});
  const [edits, setEdits] = useState({});
  const [errors, setErrors] = useState({});
  const [reading, setReading] = useState(true);
  const [readMessage, setReadMessage] = useState('Reading report…');
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [stored, setStored] = useState(saved);
  const [saveMessage, setSaveMessage] = useState('');
  const heading = useRef(null);
  const canSave = !pagesPreview && user?.emailVerified && /\.(pdf|jpe?g|png)$/i.test(file.name);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    let active = true;
    readReport(file).then(found => {
      if (!active) return;
      setCandidates(found);
      setReadMessage(Object.keys(found).length ? ''
        : 'No matching measurements found. Enter measured values manually.');
    }).catch(error => {
      if (active) setReadMessage(error.message || 'Could not read this report. Enter measured values manually.');
    }).finally(() => { if (active) setReading(false); });
    return () => { active = false; };
  }, [file]);

  async function saveOriginal() {
    if (!canSave || stored || saving) return;
    setSaving(true);
    setSaveMessage('Saving to My Reports…');
    try {
      await uploadReport(user.uid, file, report.key);
      setStored(true);
      setSaveMessage('Saved to My Reports.');
    } catch (error) {
      setSaveMessage(error.code ? 'Could not save the report. Try again.' : error.message);
    } finally {
      setSaving(false);
    }
  }

  const draft = Object.fromEntries(fields.map(([key]) => [key,
    edits[key] ?? candidates[key]?.value ?? (key === 'age' ? age : ''),
  ]));
  const sources = Object.fromEntries(fields.map(([key]) => [key, edits[key] === undefined && candidates[key]
    ? candidates[key]
    : { source: draft[key] === '' || draft[key] === undefined ? 'No value entered' : 'Entered manually' }]));

  return <>
    <MaskedHeading ref={heading} tabIndex={-1} lines={['Review Extracted Data']}/>
    <p>Check each value against the report. Add any missing measurements you have.</p>
    <ol className="assessment-review-steps" aria-label="Assessment progress">
      <li><span className="review-step-full">1. Clinical Information</span><span className="review-step-short">Clinical info</span></li>
      <li aria-current="step"><span className="review-step-full">2. Review Data</span><span className="review-step-short">Review data</span></li>
      <li><span className="review-step-full">3. Assessment</span><span className="review-step-short">Assessment</span></li>
    </ol>
    <form onSubmit={event => { event.preventDefault(); confirmMeasurements(draft, setErrors, onConfirm); }}>
      <div className="report-review-grid">
        <BackgroundBox className="assessment-card report-measurements-card">
          <h2><span><Icon name="imgLucideHeartPulse"/></span>Extracted Information</h2>
          <p role="status">{readMessage}</p>
          <MeasurementFields values={draft} sources={reading ? {} : sources} errors={errors} onChange={(key, value) => {
            setEdits(previous => ({ ...previous, [key]: value }));
            setErrors(previous => ({ ...previous, [key]: undefined }));
          }}/>
          <p>{exerciseRateGuidance}</p>
        </BackgroundBox>
        <BackgroundBox className="assessment-card report-preview-card">
          <h2><span><Icon name="imgLucideFileText"/></span>Uploaded Medical Report</h2>
          <p className="report-file-name">{file.name}</p>
          <div className="report-preview"><ReportPreview file={file} candidates={candidates} fields={fields} selectedPage={page} onPage={setPage}/></div>
          {stored ? <p>This report is in your private library. <a href={appPath('/account?view=reports')}>Open My Reports</a></p>
            : canSave ? <><p>Save a private copy only if you want to keep this file. You can delete it from My Reports.</p>
              <button type="button" disabled={saving} onClick={saveOriginal}>Save to My Reports</button></>
            : <p>{pagesPreview ? 'This preview reads the report in your browser. Saving to My Reports is unavailable here.'
              : /\.csv$/i.test(file.name) ? 'CSV imports measurements for this assessment.'
              : 'Sign in and verify your email to save a private copy in My Reports.'}</p>}
          <div role="status">{saveMessage}</div>
        </BackgroundBox>
      </div>
      <div className="workflow-actions report-review-actions">
        <button className="assessment-primary" disabled={reading || saving}>Confirm values and continue</button>
        <button type="button" disabled={saving} onClick={onReplace}>Choose a different file</button>
        <button type="button" disabled={saving} onClick={onCancel}>Edit manually</button>
      </div>
    </form>
  </>;
}

export function Assessment() {
  const reducedMotion = useReducedMotion();
  const reveal = {
    initial: reducedMotion ? false : { opacity: 0, y: 18, scale: 0.99 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: reducedMotion ? 0 : 0.42, ease: 'easeOut' },
  };
  const valueGridMotion = {
    hidden: {},
    visible: { transition: { delayChildren: reducedMotion ? 0 : 0.1, staggerChildren: reducedMotion ? 0 : 0.09 } },
  };
  const valueCardMotion = {
    hidden: reducedMotion ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: 0.97 },
    visible: { opacity: 1, y: 0, scale: 1, transition: reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 340, damping: 28 } },
  };
  const params = new URLSearchParams(location.search);
  const reportId = params.get('report');
  const returnTo = reportId && params.get('from') !== 'setup' ? '/account?view=reports' : '/account';
  const fileInput = useRef(null);
  const reviewHeading = useRef(null);
  const outcomeCard = useRef(null);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [report, setReport] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(undefined);
  const openingSavedReport = useRef(Boolean(reportId));
  const missingMeasurements = preview ? fields.filter(([key]) => preview[key] === undefined) : [];
  const modelRangeIssues = preview ? fields.filter(([key]) => preview[key] !== undefined
    && (preview[key] < modelRanges[key].min || preview[key] > modelRanges[key].max)) : [];

  function update(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
    setErrors(previous => ({ ...previous, [key]: undefined }));
    setPreview(null);
    setResult(null);
  }

  function loadSampleValues() {
    setValues(sample);
    setErrors({});
    setPreview(null);
    setResult(null);
    setMessage('Synthetic sample loaded.');
  }

  function upload(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!/\.(pdf|jpe?g|png|csv)$/i.test(file.name) || file.size > reportSizeLimit) {
      setMessage('Choose a PDF, JPG, PNG or CSV file no larger than 10 MB.');
      return;
    }
    openingSavedReport.current = false;
    setMessage('');
    setReport({ file, key: crypto.randomUUID(), saved: false });
  }

  useEffect(() => watchAccount(setUser), []);
  useEffect(() => {
    if (!preview) return undefined;
    reviewHeading.current?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => reviewHeading.current?.closest('.assessment-result')?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    }));
    return () => cancelAnimationFrame(frame);
  }, [preview, reducedMotion]);
  useEffect(() => {
    if (!result) return undefined;
    const frame = requestAnimationFrame(() => outcomeCard.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    }));
    return () => cancelAnimationFrame(frame);
  }, [result, reducedMotion]);
  useEffect(() => {
    if (!reportId || user === undefined || !openingSavedReport.current) return;
    if (pagesPreview || !user?.emailVerified || !/^[^/]{38,157}$/.test(reportId)) {
      setMessage('Could not open the saved report.');
      return;
    }
    let active = true;
    setMessage('Opening saved report…');
    loadReport(user.uid, reportId).then(blob => {
      if (active && openingSavedReport.current) {
        setReport({ file: new File([blob], reportId.slice(37), { type: blob.type }), key: reportId, saved: true });
        setMessage('');
      }
    }).catch(() => {
      if (active && openingSavedReport.current) setMessage('Could not open the saved report.');
    });
    return () => { active = false; };
  }, [user, reportId]);

  function cancelReview() {
    setReport(null);
    setMessage('');
  }

  function finishReview(draft) {
    setValues(draft);
    setErrors({});
    setPreview(draft);
    setResult(null);
    setReport(null);
    setMessage('');
  }

  async function saveResult() {
    setBusy(true);
    setMessage('');
    try {
      const { disease_pattern, model_score, model } = result;
      await saveProfile(user.uid, { assessment: { disease_pattern, model_score, model, inputs: preview, savedAt: Date.now() } });
      setMessage('Assessment saved.');
    } catch {
      setMessage('Could not save the assessment. Try again.');
    } finally { setBusy(false); }
  }

  function review(event) {
    event.preventDefault();
    setResult(null);
    setMessage('');
    confirmMeasurements(values, setErrors, setPreview);
  }

  async function predict() {
    if (!preview || missingMeasurements.length || modelRangeIssues.length) return;
    if (pagesPreview) {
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

  return <main className={report ? 'assessment assessment-review' : 'assessment'}>
    <aside className="assessment-sidebar">
      <div className="brand"><Icon name="imgMedLinkBrandMark"/>MedLink</div>
      <nav aria-label="MedLink">
        <a style={{ '--nav-index': 0 }} href={appPath('/account')}><Icon name="imgHouse"/>Home</a>
        <a style={{ '--nav-index': 1 }} href={appPath('/assessment')} aria-current="page"><Icon name="imgHeart"/>AI Assessment</a>
        <a style={{ '--nav-index': 2 }} href={appPath('/account?view=profile')}><Icon name="imgUserRound"/>Medical Profile</a>
        <span style={{ '--nav-index': 3 }}><Icon name="imgNfc"/>NFC &amp; Emergency</span>
        <a style={{ '--nav-index': 4 }} href={appPath('/account?view=settings')}><Icon name="imgSettings"/>Settings</a>
      </nav>
      <FadeContent className="assessment-waves" disabled={reducedMotion}>
        <WavyBackground paused={Boolean(reducedMotion)}/>
      </FadeContent>
    </aside>
    <div className="assessment-body">
      <div className="assessment-top">
        {report && !reportId ? <button className="star-border" type="button" onClick={cancelReview}>Back</button>
          : <a className="star-border" href={appPath(returnTo)}>Back</a>}
        <span>AI Assessment</span>
      </div>
      <input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png,.csv" hidden onChange={upload}/>
      <p className="assessment-note"><strong>Get emergency help for urgent symptoms.</strong> For sudden or persistent chest pain, severe trouble breathing, or fainting with these symptoms, call your local emergency number immediately.</p>
      {report ? <ReportReview key={report.key} report={report} age={values.age} user={user}
        onReplace={() => fileInput.current.click()} onCancel={cancelReview}
        onConfirm={finishReview}/> : <>
      <MaskedHeading lines={['Clinical Information']}/>
      <p>Enter clinical values manually or import them from a medical report.</p>
      <p className="assessment-note">Research demo · Use sample or synthetic records. The output describes a pattern learned from historical data.</p>
      <div className="assessment-sources">
        <BackgroundBox className="assessment-card manual"><h2><span><Icon name="imgLucidePencil"/></span>Enter Manually</h2><p>Enter values from your clinical records.</p></BackgroundBox>
        <BackgroundBox className="assessment-card">
          <h2><span><Icon name="imgLucideFileText"/></span>Use Medical Report (OCR)</h2>
          <p>Read a file in your browser. Saving a private copy to My Reports is optional.</p>
          <button disabled={busy} onClick={() => fileInput.current.click()}>Upload Medical Report</button>
        </BackgroundBox>
      </div>
      <form onSubmit={review}>
        <div className="assessment-grid">
          <BackgroundBox className="assessment-card">
            <h2>Clinical measurements</h2>
            <MeasurementFields values={values} errors={errors} busy={busy} onChange={update}/>
          </BackgroundBox>
          <BackgroundBox className="assessment-card assessment-guidance">
            <span><Icon name="imgLucideHeartPulse"/></span>
            <h2>Use measured values</h2>
            <p>{exerciseRateGuidance}</p>
            <p>Single-record CSV columns are age, trestbps, chol and thalach.</p>
          </BackgroundBox>
        </div>
        <div className="workflow-actions">
          <button className="assessment-primary" disabled={busy}>Review values</button>
          <HoldButton disabled={busy} className="assessment-sample-hold"
          backgroundColor="#e3edfb" fillColor="#1262e5" textColor="#0055b8" fillTextColor="#ffffff"
            size="md" radius={999} holdTime={900} resetAfter={1400}
            doneLabel="Sample values loaded" onHold={loadSampleValues} onTap={loadSampleValues}>
            Load sample values
          </HoldButton>
        </div>
      </form>
      {preview && <BackgroundBox as={motion.div} className="assessment-card assessment-result" role="region" aria-labelledby="clinical-values-heading" {...reveal}>
        <h2 id="clinical-values-heading" ref={reviewHeading} tabIndex={-1}>Review clinical values</h2>
        <motion.dl className="assessment-result-values" variants={valueGridMotion} initial={reducedMotion ? 'visible' : 'hidden'} animate="visible">
          {fields.map(([key, label, unit, , icon]) => <motion.div key={key} variants={valueCardMotion} data-missing={preview[key] === undefined}>
            <dt><span className="measurement-icon"><Icon name={icon}/></span>{label}</dt>
            <dd>{preview[key] === undefined ? 'Not entered' : <>{preview[key]} <span>{unit}</span></>}</dd>
          </motion.div>)}
        </motion.dl>
        {(missingMeasurements.length > 0 || modelRangeIssues.length > 0) && <div className="assessment-result-notice">
          {missingMeasurements.length > 0 && <>
          <p>The current demo needs all four measured values to run.</p>
          <p>{missingMeasurements.length > 1 ? 'There isn’t enough information to show a result. ' : ''}Still needed: {missingMeasurements.map(([, label]) => label).join(', ')}.</p>
          </>}
          {modelRangeIssues.map(([key, label, unit]) => <p key={key}>{label}: {preview[key]} {unit} is outside this demo’s data range ({modelRanges[key].min}–{modelRanges[key].max} {unit}).</p>)}
        </div>}
        <div className="assessment-result-actions">
          <button className="assessment-primary" disabled={busy || Boolean(missingMeasurements.length) || Boolean(modelRangeIssues.length)} onClick={predict}>
            {busy && !result && <span className="assessment-result-spinner" aria-hidden="true"/>}
            {busy && !result ? 'Working…' : 'Run demo assessment'}
          </button>
          {busy && !result && <motion.div className="assessment-running" role="status" initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <span className="assessment-running-pulse" aria-hidden="true"><Icon name="imgLucideHeartPulse"/></span>
            <span><strong>Running the research model</strong><span>Preparing your informational result…</span></span>
            <span className="assessment-running-track" aria-hidden="true"><span/></span>
          </motion.div>}
        </div>
        {result && <motion.div ref={outcomeCard} className="assessment-outcome" {...reveal}>
          {!reducedMotion && <div className="assessment-outcome-fluid" aria-hidden="true">
            <Ferrofluid colors={['#58a5ff', '#49c5e8', '#013a67']} speed={0.22} scale={2.2}
              spikeHeight={0.62} sharpness={3.2} turbulence={0.65} fluidity={0.35} tilt={38}
              magnetism={0.75} brightness={0.38} mouseInteraction mouseStrength={0.58}
              mouseRadius={0.2} mouseDampening={0.2} clickPulse={false} transparent
              opacity={0.48} dpr={0.75}/>
          </div>}
          <div className="assessment-outcome-content" role="status">
            <p className="assessment-outcome-notice">Informational assessment only. This is not a diagnosis.</p>
            <h3>{result.disease_pattern ? 'Model found a disease-present pattern' : 'Model found a disease-absent pattern'}</h3>
            <p>This research score is not a diagnosis or your personal chance of heart disease.</p>
          </div>
          <AccuracyGauge holdout={result.holdout} modelScore={result.model_score} reducedMotion={reducedMotion}/>
          {user?.emailVerified && <button type="button" disabled={busy} onClick={saveResult}>Save assessment</button>}
        </motion.div>}
      </BackgroundBox>}
      </>}
      <div role="status">{message}</div>
    </div>
  </main>;
}
