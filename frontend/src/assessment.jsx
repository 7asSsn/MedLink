import measurementArt from './measurement-art.svg';
import { newId } from './ids';
import { appPath } from './paths';
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { DashboardNav } from './dashboard';
import { assessmentConfidence, validAssessmentResult } from './assessment-confidence';
import { BackgroundBox } from './ui/background-box';
import { MaskedHeading } from './ui/masked-heading';
import Ferrofluid from './ui/ferrofluid';
import HoldButton from './ui/hold-button';
import { z } from 'zod';
import { readReport, reportSizeLimit, ReportInputError } from './report';

import { ReportPreview } from './report-preview';
import { CallChip } from './ui/motion/reports-effects';
import { useOnceWhenEnabled } from './ui/motion/use-motion';
import './assessment.css';
import { pagesPreview, watchAccount } from './auth';
import { loadReport, saveProfile, uploadReport } from './patient-data';
import { isArabic, useLanguage, useT } from './i18n';

// The model service gets 20 s (covers a cold start) before the request is abandoned. (Audit F-03)
const ASSESSMENT_TIMEOUT_MS = 20000;
class ServiceError extends Error {}
const validationMessages = new Set([
  'Provide all six assessment inputs.',
  'Measurements must be positive numbers in the displayed units.',
  'Choose sex and chest pain type from the listed options.',
  'Enter age in whole years.',
  'One or more values are outside the range in the Cleveland records used for this demo.',
]);

// Keeps a number-and-unit run left-to-right inside an Arabic sentence; English text is left untouched.
const isolate = text => isArabic() ? `\u2066${text}\u2069` : text;

// Translates a report source note ("Page 1 · Age: 54", "Imported CSV · age", fixed messages). Matched report text stays as read.
function SourceNote({ source }) {
  const t = useT();
  const page = /^Page (\d+) · (.*)$/s.exec(source ?? '');
  if (page) return <>{t('Page {n}', { n: page[1] })} · <bdi dir="ltr">{page[2]}</bdi></>;
  const csv = /^Imported CSV · (.*)$/s.exec(source ?? '');
  if (csv) return <>{t('Imported CSV')} · <bdi dir="ltr">{csv[1]}</bdi></>;
  return t(source);
}

const fields = [
  ['age', 'Age', 'years', 'Enter age in whole years', 'imgLucideUserRound'],
  ['trestbps', 'Resting systolic blood pressure', 'mmHg', 'The top blood pressure number measured at rest', 'imgLucideHeartPulse'],
  ['chol', 'Total cholesterol', 'mg/dL', 'From your clinical record', 'imgLucideDroplet'],
  ['thalach', 'Maximum heart rate achieved', 'bpm', 'Measured peak during an exercise stress test', 'imgLucideHeartPulse1'],
];
// Coded inputs, sent with the UCI codes the model was trained on. Chest pain type is the clinician's classification.
const choiceFields = [
  ['sex', 'Sex', [['1', 'Male'], ['0', 'Female']], 'As recorded in your clinical record', 'imgLucideUserRound'],
  ['cp', 'Chest pain type', [['1', 'Typical angina'], ['2', 'Atypical angina'], ['3', 'Non-anginal pain'], ['4', 'Asymptomatic (as classified by your clinician)']],
    'Use the type your doctor recorded. If you are not sure, ask your doctor instead of guessing. The training records come from people referred for heart testing, so “asymptomatic” is a clinical category here, not a sign of lower or higher personal risk.', 'imgLucideHeartPulse'],
];
const choiceKeys = choiceFields.map(([key]) => key);
const allInputs = [...fields, ...choiceFields];
const choiceName = (key, code) => choiceFields.find(([id]) => id === key)?.[2].find(([value]) => value === String(code))?.[1];
const sample = { age: 54, trestbps: 132, chol: 210, thalach: 154, sex: '1', cp: '3' };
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
  sex: z.string().regex(/^[01]$/, 'Choose one of the listed options.').transform(Number).optional(),
  cp: z.string().regex(/^[1-4]$/, 'Choose one of the listed options.').transform(Number).optional(),
});

function normalizeEntry(value) {
  return String(value).trim()
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
      .replace('٫', '.');
}

function confirmMeasurements(values, setErrors, onConfirm) {
  const entered = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '' && value !== undefined));
  for (const key of Object.keys(entered)) {
    entered[key] = normalizeEntry(entered[key]);
  }
  const parsed = measurementSchema.safeParse(entered);
  if (!parsed.success) {
    setErrors(z.flattenError(parsed.error).fieldErrors);
    return;
  }
  setErrors({});
  onConfirm(parsed.data);
}

// The shared sidebar moves between screens by step number; Assessment is its own page, so map each step to its address.
const screenPaths = { 9: '/account', 12: '/account?view=profile', 15: '/account?view=nfc', 11: '/account?view=settings' };
const goTo = step => { location.href = appPath(screenPaths[step] ?? '/account'); };

function Icon({ name }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false };
  if (name === 'imgLucideUserRound' || name === 'imgUserRound') return <svg {...common}><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></svg>;
  if (name === 'imgLucideHeartPulse' || name === 'imgLucideHeartPulse1') return <svg {...common}><path d="M20.8 8.6c0 5.4-8.8 11.4-8.8 11.4S3.2 14 3.2 8.6A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.8 2.2Z"/><path d="M4 12h4l2-3 3.2 6 2-3H20"/></svg>;
  if (name === 'imgLucideDroplet') return <svg {...common}><path d="M12 3.2S5.5 10.4 5.5 14.1a6.5 6.5 0 0 0 13 0C18.5 10.4 12 3.2 12 3.2Z"/><path d="M9 15.2a3.2 3.2 0 0 0 3.1 2.5"/></svg>;
  if (name === 'imgLucideFileText') return <svg {...common}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>;
  if (name === 'imgLucidePencil') return <svg {...common}><path d="m15 5 4 4M4 20l4.4-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.4 16 4 20Z"/></svg>;
  if (name === 'imgLucideInfo') return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>;
  if (name === 'imgLucideCircleCheck') return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>;
  if (name === 'imgLucideMinus') return <svg {...common}><path d="M5 12h14"/></svg>;
  if (name === 'imgLucideGripHorizontal') return <svg {...common}><circle cx="8" cy="7" r=".8"/><circle cx="12" cy="7" r=".8"/><circle cx="16" cy="7" r=".8"/><circle cx="8" cy="12" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="16" cy="12" r=".8"/><circle cx="8" cy="17" r=".8"/><circle cx="12" cy="17" r=".8"/><circle cx="16" cy="17" r=".8"/></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="9"/></svg>;
}

function AccuracyGauge({ holdout, crossValidation: cv, modelScore, reducedMotion }) {
  const crossValidation = Math.max(0, Math.min(100, Number(cv?.mean || 0) * 100));
  const t = useT();
  const confidence = assessmentConfidence(modelScore);
  const target = confidence?.percent ?? 0;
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
    aria-label={t('Random Forest model score for these entered values: {score} percent, {confidence}. Separate Cleveland validation accuracy: {accuracy} percent, {correct} of {rows} past records correct. The score is not a diagnosis or personal disease probability.', { score: target.toFixed(1), confidence: confidence ? t(`${confidence.label} model confidence`) : t('model confidence unavailable'), accuracy: validation.toFixed(1), correct, rows })}>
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
        <small>{confidence ? t(`${confidence.label} model confidence`) : t('Model score')}</small>
      </div>
    </div>
    <p className="assessment-accuracy-count"><span>{t('Holdout accuracy (Cleveland, {rows} records)', { rows })}</span><strong><bdi dir="ltr">{validation.toFixed(1)}% · {correct}/{rows}</bdi></strong></p>
    {crossValidation > 0 && <p className="assessment-accuracy-count"><span>{t('Cross-validation accuracy')}</span><strong><bdi dir="ltr">{crossValidation.toFixed(1)}%</bdi></strong></p>}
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
  const t = useT();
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
  const tipText = t(value ? 'Drag left or right to fine-tune this measured value' : 'Type a measured value first, then drag to fine-tune');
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
      autoComplete="off" spellCheck={false} dir="ltr" value={String(value ?? '')} placeholder={placeholder}
      aria-labelledby={`${inputId}-label`} aria-describedby={describedBy} aria-invalid={invalid}
      onChange={event => onChange(event.currentTarget.value)}/>
    <button ref={handleRef} className="measurement-scrubber" type="button" disabled={disabled}
      aria-describedby={tipOpen ? tipId : `${tipId}-hint`}
      onMouseEnter={() => { if (!canTip()) return; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setTipOpen(true), 300); }}
      onMouseLeave={hideTip}
      onFocus={event => { if (!pointerFocus.current && canTip() && event.currentTarget.matches(':focus-visible')) setTipOpen(true); }}
      onBlur={hideTip}
      aria-label={value ? t('Fine-tune {label} by dragging or using the arrow keys.', { label: t(label) }) : t('Enter {label} first, then drag to fine-tune.', { label: t(label) })}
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
        event.currentTarget.dataset.dragging = 'true';
        drag.current = { pointerId: event.pointerId, x: event.clientX, value: Number(value), step: 0 };
      }}
      onPointerMove={event => {
        const active = drag.current;
        if (!active || active.pointerId !== event.pointerId) return;
        const step = Math.trunc((event.clientX - active.x) / 10);
        if (step === active.step) return;
        event.currentTarget.dataset.dir = step > active.step ? '1' : '-1';
        active.step = step;
        onChange(String(clamp(active.value + step)));
      }}
      onPointerUp={event => { pointerFocus.current = false; delete event.currentTarget.dataset.dragging; if (drag.current?.pointerId === event.pointerId) drag.current = null; }}
      onPointerCancel={event => { pointerFocus.current = false; delete event.currentTarget.dataset.dragging; drag.current = null; }}
      onLostPointerCapture={event => { delete event.currentTarget.dataset.dragging; drag.current = null; }}>
      <Icon name="imgLucideGripHorizontal"/>
    </button>
    {!tipOpen && <span className="assessment-sr-only" id={`${tipId}-hint`}>{tipText}</span>}
    {tipOpen && <ScrubTooltip id={tipId} anchor={handleRef} shell={shellRef} text={tipText}/>}
  </span>;
}

function GlassSlider({ label, unit, value, disabled, onChange }) {
  const t = useT();
  const min = label === 'Age' ? 0 : 1;
  const max = label === 'Age' ? 130 : 1000;
  const number = Number(normalizeEntry(value));
  const valid = value !== '' && Number.isFinite(number) && number >= min && number <= max;
  const position = valid ? 100 * (number - min) / (max - min) : 0;
  return <div className="glass-slider" dir="ltr" data-empty={!valid} style={{ '--position': position + '%' }}>
    <input type="range" min={min} max={max} step="1" disabled={disabled || !valid}
      aria-label={t('Adjust {measurement}', { measurement: t(label) })} aria-valuetext={valid ? number + ' ' + t(unit) : t('Not entered')}
      value={valid ? Math.round(number) : min} onChange={e => onChange(e.target.value)}/>
  </div>;
}

function ChoiceFields({ values, errors = {}, busy, onChange }) {
  const t = useT();
  const fieldId = useId();
  return choiceFields.map(([key, label, options, hint, icon]) => <fieldset key={key} className="assessment-choice"
    aria-describedby={`${fieldId}-${key}-hint${errors[key] ? ` ${fieldId}-${key}-error` : ''}`}>
    <legend><span className="measurement-icon"><Icon name={icon}/></span><strong>{t(label)}</strong></legend>
    <small id={`${fieldId}-${key}-hint`}>{t(hint)}</small>
    <div className="assessment-choice-options">
      {options.map(([code, name]) => <label key={code}>
        <input type="radio" name={`${fieldId}-${key}`} value={code} disabled={busy}
          checked={String(values[key] ?? '') === code} onChange={() => onChange(key, code)}/>
        <span>{t(name)}</span>
      </label>)}
    </div>
    {errors[key] && <small className="measurement-source measurement-error" role="alert" id={`${fieldId}-${key}-error`}>{t(errors[key][0])}</small>}
  </fieldset>);
}

function MeasurementFields({ values, sources = {}, errors, busy, onChange }) {
  const t = useT();
  const fieldId = useId();
  const [pressureSkipped, setPressureSkipped] = useState(false);
  return fields.map(([key, label, unit, hint, icon]) => <React.Fragment key={key}>
  <div className="assessment-field">
    <span className="measurement-icon"><Icon name={icon}/></span>
    <span><label htmlFor={`${fieldId}-${key}`} id={`${fieldId}-${key}-label`}><strong>{t(label)}</strong></label><small id={`${fieldId}-${key}-hint`}>{t(hint)}</small></span>
    <ScrubField label={label} inputId={`${fieldId}-${key}`} disabled={busy}
      inputMode={key === 'age' ? 'numeric' : 'decimal'} value={values[key]}
      placeholder={t(unit)}
      describedBy={`${fieldId}-${key}-unit ${fieldId}-${key}-hint${errors[key] ? ` ${fieldId}-${key}-error` : ''}${sources[key] ? ` ${fieldId}-${key}-source` : ''}`}
      invalid={Boolean(errors[key])}
      onChange={value => {
        if (!numericDraft.test(value)) return;
        if (key === 'trestbps') setPressureSkipped(false);
        onChange(key, value);
      }}/>
    <span className="assessment-sr-only" id={`${fieldId}-${key}-unit`}>{t('Unit:')} <bdi dir="ltr">{t(unit)}</bdi></span>
    {sources[key] && <small className="measurement-source" id={`${fieldId}-${key}-source`}><SourceNote source={sources[key].source}/></small>}
    {errors[key] && <small className="measurement-source measurement-error" role="alert" id={`${fieldId}-${key}-error`}>{t(errors[key][0])}</small>}
  </div>
  <GlassSlider label={label} unit={unit} value={values[key]} disabled={busy} onChange={v => onChange(key, v)}/>
  {key === 'trestbps' && <div className="pressure-help">
    <button className="pressure-skip-button star-border" type="button" disabled={busy} onClick={() => {
      onChange('trestbps', '');
      setPressureSkipped(true);
    }}><span className="pressure-skip-icon" aria-hidden="true"><Icon name="imgLucideMinus"/></span>{t('I don’t have a blood pressure reading')}</button>
    {pressureSkipped && !values.trestbps && <p className="pressure-skipped" role="status"><span aria-hidden="true"><Icon name="imgLucideCircleCheck"/></span>{t('Blood pressure left blank. You can review your other values and enter a reading later.')}</p>}
    <details className="pressure-help-details">
      <summary>
        <span className="pressure-help-icon" aria-hidden="true"><Icon name="imgLucideInfo"/></span>
        <span className="pressure-help-summary"><strong>{t('How to measure blood pressure')}</strong><small>{t('Three steps for a more reliable reading')}</small></span>
      </summary>
      <div className="pressure-help-content">
        <p>{t('Use an upper-arm monitor at home, or ask at a pharmacy or clinic.')}</p>
        <ol>
          <li>{t('Sit quietly for 5 minutes with your feet flat and your arm supported at heart level.')}</li>
          <li>{t('Avoid caffeine and smoking for 30 minutes before measuring.')}</li>
          <li>{t('Take two readings one minute apart and enter the average of the top numbers.')}</li>
        </ol>
      <a className="animated-link" href="https://www.cdc.gov/high-blood-pressure/measure/index.html" rel="noopener noreferrer">{t('CDC blood pressure measurement guide')}</a>
      </div>
    </details>
  </div>}
  </React.Fragment>);
}

function ReportReview({ report, age, choices, user, onReplace, onCancel, onConfirm }) {
  const t = useT();
  const { file, saved } = report;
  const [candidates, setCandidates] = useState({});
  const [edits, setEdits] = useState({});
  const [errors, setErrors] = useState({});
  const [reading, setReading] = useState(true);
  const [readMessage, setReadMessage] = useState('Reading report…');
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [stored, setStored] = useState(saved);
  const [saveState, setSaveState] = useState(saved ? 'success' : 'idle');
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
      if (active) setReadMessage(error instanceof ReportInputError ? error.message : 'Could not read this report. Enter measured values manually.');
    }).finally(() => { if (active) setReading(false); });
    return () => { active = false; };
  }, [file]);

  async function saveOriginal() {
    if (!canSave || stored || saving) return;
    setSaving(true);
    setSaveState('pending');
    setSaveMessage('Saving to My Reports…');
    try {
      await uploadReport(user.uid, file, report.key);
      setStored(true);
      setSaveState('success'); // only after the upload promise resolved
      setSaveMessage('Saved to My Reports.');
    } catch (error) {
      setSaveState('failed');
      setSaveMessage(error.code ? 'Could not save the report. Try again.' : error.message);
    } finally {
      setSaving(false);
    }
  }

  const draft = Object.fromEntries(allInputs.map(([key]) => [key,
    edits[key] ?? (candidates[key]?.value === '' && choiceKeys.includes(key) ? undefined : candidates[key]?.value)
      ?? (key === 'age' ? age : choiceKeys.includes(key) ? choices?.[key] ?? '' : ''),
  ]));
  const sources = Object.fromEntries(fields.map(([key]) => [key, edits[key] === undefined && candidates[key]
    ? candidates[key]
    : { source: draft[key] === '' || draft[key] === undefined ? 'No value entered' : 'Entered manually' }]));

  return <>
    <MaskedHeading ref={heading} tabIndex={-1} lines={[t('Review Extracted Data')]}/>
    <p>{t('Check each value against the report. Add any missing measurements you have.')}</p>
    <ol className="assessment-review-steps" aria-label={t('Assessment progress')}>
      <li><span className="review-step-full">{t('1. Clinical Information')}</span><span className="review-step-short">{t('Clinical info')}</span></li>
      <li aria-current="step"><span className="review-step-full">{t('2. Review Data')}</span><span className="review-step-short">{t('Review data')}</span></li>
      <li><span className="review-step-full">{t('3. Assessment')}</span><span className="review-step-short">{t('Assessment')}</span></li>
    </ol>
    <form onSubmit={event => { event.preventDefault(); confirmMeasurements(draft, setErrors, onConfirm); }}>
      <div className="report-review-grid">
        <BackgroundBox className="assessment-card report-measurements-card">
          <h2><span><Icon name="imgLucideHeartPulse"/></span>{t('Extracted Information')}</h2>
          <p role="status">{t(readMessage)}</p>
          {reading && <div className="report-scan" aria-hidden="true"/>}
          <MeasurementFields values={draft} sources={reading ? {} : sources} errors={errors} onChange={(key, value) => {
            setEdits(previous => ({ ...previous, [key]: value }));
            setErrors(previous => ({ ...previous, [key]: undefined }));
          }}/>
          <ChoiceFields values={draft} errors={errors} onChange={(key, value) => {
            setEdits(previous => ({ ...previous, [key]: value }));
            setErrors(previous => ({ ...previous, [key]: undefined }));
          }}/>
          <p>{t(exerciseRateGuidance)}</p>
        </BackgroundBox>
        <BackgroundBox className="assessment-card report-preview-card">
          <h2><span><Icon name="imgLucideFileText"/></span>{t('Uploaded Medical Report')}</h2>
          <p className="report-file-name"><bdi dir="ltr">{file.name}</bdi></p>
          <div className="report-preview"><ReportPreview file={file} candidates={candidates} fields={fields} selectedPage={page} onPage={setPage}/></div>
          {stored ? <p>{t('This report is in your private library.')} <a href={appPath('/account?view=reports')}>{t('Open My Reports')}</a></p>
            : canSave ? <><p>{t('Save a private copy only if you want to keep this file. You can delete it from My Reports.')}</p>
              <span className="report-save-row"><button type="button" disabled={saving} onClick={saveOriginal}>{t('Save to My Reports')}</button>
                <CallChip state={saveState} pending="Saving…" success="Saved" failure="Not saved"/></span></>
            : <p>{t(pagesPreview ? 'This preview reads the report in your browser. Saving to My Reports is unavailable here.'
              : /\.csv$/i.test(file.name) ? 'CSV imports measurements for this assessment.'
              : 'Sign in and verify your email to save a private copy in My Reports.')}</p>}
          <div role="status">{t(saveMessage)}</div>
        </BackgroundBox>
      </div>
      <div className="workflow-actions report-review-actions">
        <button className="assessment-primary" disabled={reading || saving}>{t('Confirm values and continue')}</button>
        <button type="button" disabled={saving} onClick={onReplace}>{t('Choose a different file')}</button>
        <button type="button" disabled={saving} onClick={onCancel}>{t('Edit manually')}</button>
      </div>
    </form>
  </>;
}

const shortLabels = ['Age', 'Pressure', 'Cholesterol', 'Pulse'];

function MobileMetricReview({ values, onEdit, onConfirm, onBack }) {
  const t = useT();
  const [index, select] = useState(0);
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [key, label, unit, hint] = fields[index];
  const heading = useRef(null);
  const editing = draft !== null;
  useLayoutEffect(() => {
    if (editing) document.getElementById('metric-input')?.focus();
    else heading.current?.focus({ preventScroll: true });
  }, [editing]);
  const missing = allInputs.filter(([id]) => values[id] == null).length;
  function save(event) {
    event.preventDefault();
    confirmMeasurements({ ...values, [key]: draft }, setErrors, confirmed => {
      onEdit(confirmed);
      setDraft(null);
    });
  }
  return <section className="metric-review" aria-label={t('Review measurements')}>
    <div className="metric-toolbar">
      <button type="button" onClick={editing ? () => setDraft(null) : onBack}>{editing ? t('Cancel') : t('Back')}</button>
      <strong>MedLink</strong>
      <button type="button" onClick={() => {
        setErrors({});
        setDraft(String(values[key] ?? ''));
      }} hidden={editing}>{t('Edit')}</button>
    </div>
    <img className="metric-art" alt="" src={measurementArt}/>
    <h2 ref={heading} tabIndex={-1}>{t(label)}</h2>
    {editing ? <form onSubmit={save}>
      <label id="metric-input-label" htmlFor="metric-input">{t(label)} ({t(unit)})</label>
      <div className="assessment-field"><ScrubField label={label} inputId="metric-input" inputMode={key === 'age' ? 'numeric' : 'decimal'}
        placeholder={t(unit)} value={draft} invalid={!!errors[key]} describedBy="metric-hint"
        onChange={value => { if (numericDraft.test(value)) { setDraft(value); setErrors({}); } }}/>
      </div>
      <GlassSlider label={label} unit={unit} value={draft} onChange={v => { setDraft(v); setErrors({}); }}/>
      <p id="metric-hint" role="status">{t(errors[key]?.[0] ?? hint)}</p>
      <button className="assessment-primary">{t('Done')}</button>
    </form> : <>
      <div className="metric-number" aria-live="polite">{values[key] == null ? t('Not entered') :
        <bdi dir="ltr">{values[key]} <small>{t(unit)}</small></bdi>}</div>
      <div className="metric-options">
        {fields.map(([id, name, suffix], i) => <button key={id} type="button" aria-pressed={index === i}
          aria-label={t(name) + ' ' + (values[id] == null ? t('Not entered') : values[id] + ' ' + t(suffix))}
          onClick={() => select(i)}>
          {t(shortLabels[i])}<bdi>{values[id] ?? '—'}</bdi>
        </button>)}
      </div>
      <p className="metric-note">{missing ? t('Not entered') + ' · ' + allInputs.filter(([id]) => values[id] == null).map(([,name]) => t(name)).join(', ') : t('All 6 inputs entered.')}</p>
      <button className="assessment-primary" type="button" onClick={onConfirm}>{t('Review all values')}</button>
    </>}
  </section>;
}

export function Assessment() {
  const t = useT();
  const language = useLanguage();
  useEffect(() => { document.title = t('AI Assessment') + ' | MedLink'; }, [language]); // was left as the sign-in title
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
  const sweepManual = useOnceWhenEnabled(true); // Enter manually is the selected mode: one sweep when the page opens
  const sweepReview = useOnceWhenEnabled(!busy); // Review values: one sweep each time it becomes enabled
  const [mobileReviewOpen, setMobileReviewOpen] = useState(false); // mobile-only overlay after entry
  const openingSavedReport = useRef(Boolean(reportId));
  const missingMeasurements = preview ? allInputs.filter(([key]) => preview[key] === undefined) : [];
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
    setReport({ file, key: newId(), saved: false });
  }

  useEffect(() => watchAccount(setUser), []);
  useEffect(() => {
    if (mobileReviewOpen) {
      window.scrollTo(0, 0);
      const media = window.matchMedia('(max-width: 720px)');
      const close = () => { if (!media.matches) setMobileReviewOpen(false); };
      media.addEventListener('change', close);
      return () => media.removeEventListener('change', close);
    }
    if (!preview) return undefined;
    reviewHeading.current?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => reviewHeading.current?.closest('.assessment-result')?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    }));
    return () => cancelAnimationFrame(frame);
  }, [preview, reducedMotion, mobileReviewOpen]);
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

  // Close the mobile metric overlay when a report upload begins
  useEffect(() => { if (report) setMobileReviewOpen(false); }, [report]);

  function cancelReview() {
    setReport(null);
    setMessage('');
  }

  function finishReview(draft) {
    setValues(draft);
    setErrors({});
    setPreview(draft);
    setMobileReviewOpen(window.matchMedia('(max-width: 720px)').matches);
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
    confirmMeasurements(values, setErrors, confirmed => {
      setPreview(confirmed);
      // On phone viewports open the metric review overlay instead of scrolling to the inline card.
      if (typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches) {
        setMobileReviewOpen(true);
      }
    });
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
    // A stalled or unreachable service must not leave the form locked: abort after a fixed wait and show a translated
    // message. Only the service's own validation errors (non-2xx JSON) are shown as returned. (Audit F-03)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ASSESSMENT_TIMEOUT_MS);
    try {
      const response = await fetch('/api/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preview),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        const known = [400, 422].includes(response.status) && validationMessages.has(data?.error);
        throw new ServiceError(known ? data.error : 'The assessment service is unavailable.');
      }
      if (!validAssessmentResult(data)) throw new Error('Invalid assessment response');
      setResult(data);
    } catch (error) {
      setMessage(error instanceof ServiceError ? error.message
        : error?.name === 'AbortError' ? 'The assessment service did not respond. Try again.'
        : 'The assessment service is unavailable. Try again.');
    } finally { clearTimeout(timer); setBusy(false); }
  }

  return <main className={report ? 'assessment dashboard assessment-review' : 'assessment dashboard'}>
    <DashboardNav active="AI Assessment" move={goTo}/>
    {mobileReviewOpen && preview && <MobileMetricReview values={preview}
      onEdit={confirmed => { setPreview(confirmed); setValues(Object.fromEntries(Object.entries(confirmed).map(([k,v]) => [k,String(v)]))); }}
      onBack={() => { setMobileReviewOpen(false); setPreview(null); }}
      onConfirm={() => setMobileReviewOpen(false)}/>}
    <div className="assessment-body" hidden={mobileReviewOpen}>
      <div className="assessment-top">
        {report && !reportId ? <button className="star-border" type="button" onClick={cancelReview}>{t('Back')}</button>
          : <a className="star-border" href={appPath(returnTo)}>{t('Back')}</a>}
        <span>{t('AI Assessment')}</span>
      </div>
      <input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png,.csv" hidden onChange={upload}/>
      <aside className="assessment-emergency">
        <span className="assessment-emergency-icon" aria-hidden="true">
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.2"/>
          </svg>
        </span>
        <div>
          <strong>{t('When to get emergency help')}</strong>
          <p>{t('For sudden or persistent chest pain, severe trouble breathing, or fainting with these symptoms, call your local emergency number immediately.')}</p>
        </div>
      </aside>
      {report ? <ReportReview key={report.key} report={report} age={values.age} choices={{ sex: values.sex, cp: values.cp }} user={user}
        onReplace={() => fileInput.current.click()} onCancel={cancelReview}
        onConfirm={finishReview}/> : <>
      <MaskedHeading lines={[t('Clinical Information')]}/>
      <p>{t('Enter clinical values manually or import them from a medical report.')}</p>
      <p className="assessment-note">{t('Research demo · Use sample or synthetic records. The output describes a pattern learned from historical data.')}</p>
      <div className="assessment-sources">
        <BackgroundBox className={`assessment-card manual${sweepManual ? ' motion-sweep-card' : ''}`}>
          <h2><span><Icon name="imgLucidePencil"/></span>{t('Enter Manually')}</h2>
          <p>{t('Enter values from your clinical records.')}</p>
          <svg className="assessment-clipboard" aria-hidden="true" viewBox="0 0 160 130" fill="none">
            <defs>
              <linearGradient id="paper-blue" x2="1" y2="1">
                <stop stopColor="#41c7ff"/><stop offset="1" stopColor="#0646bc"/>
              </linearGradient>
            </defs>
            <g transform="rotate(14 84 65)">
              <rect x="43" y="14" width="82" height="106" rx="13" fill="url(#paper-blue)" stroke="#fff"/>
              <rect x="50" y="22" width="68" height="90" rx="8" fill="#effaff"/>
              <rect x="67" y="9" width="34" height="17" rx="6" fill="#176acf" stroke="#a7ecff"/>
              <path d="M62 45h43M62 55h25M62 93h34" stroke="#b3d8fa" strokeWidth="5" strokeLinecap="round"/>
            </g>
            <rect x="12" y="61" width="83" height="41" rx="13" fill="#0876ed" fillOpacity=".88" stroke="#fff"/>
            <path d="M23 82h16l5-8 7 19 8-25 6 14h19" stroke="white" strokeWidth="3" strokeLinejoin="round"/>
          </svg>
        </BackgroundBox>
        <BackgroundBox className="assessment-card">
          <h2><span><Icon name="imgLucideFileText"/></span>{t('Use Medical Report (OCR)')}</h2>
          <p>{t('Read a file in your browser. Saving a private copy to My Reports is optional.')}</p>
          <button disabled={busy} onClick={() => fileInput.current.click()}>{t('Upload Medical Report')}</button>
        </BackgroundBox>
      </div>
      <form onSubmit={review}>
        <div className="assessment-grid">
          <BackgroundBox className="assessment-card">
            <h2>{t('Clinical measurements')}</h2>
            <MeasurementFields values={values} errors={errors} busy={busy} onChange={update}/>
            <ChoiceFields values={values} errors={errors} busy={busy} onChange={update}/>
          </BackgroundBox>
          <BackgroundBox className="assessment-card assessment-guidance">
            <span><Icon name="imgLucideHeartPulse"/></span>
            <h2>{t('Use measured values')}</h2>
            <p>{t(exerciseRateGuidance)}</p>
            <p>{t('Single-record CSV columns are age, trestbps, chol and thalach, optionally with sex (1 male, 0 female) and cp (chest pain type 1–4).')}</p>
          </BackgroundBox>
        </div>
        <div className="workflow-actions">
          <button className={`assessment-primary${sweepReview ? ' motion-sweep-btn' : ''}`} disabled={busy}>{t('Review values')} <svg className="cta-chevron" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5"/></svg></button>
          <HoldButton disabled={busy} className="assessment-sample-hold"
          backgroundColor="#e3edfb" fillColor="#1262e5" textColor="#0055b8" fillTextColor="#ffffff"
            size="md" radius={999} holdTime={900} resetAfter={1400}
            doneLabel={t('Sample values loaded')} onHold={loadSampleValues} onTap={loadSampleValues}>
            {t('Load sample values')}
          </HoldButton>
        </div>
      </form>
      {preview && <BackgroundBox as={motion.div} className="assessment-card assessment-result" role="region" aria-labelledby="clinical-values-heading" {...reveal}>
        <h2 id="clinical-values-heading" ref={reviewHeading} tabIndex={-1}>{t('Review clinical values')}</h2>
        <motion.dl className="assessment-result-values" variants={valueGridMotion} initial={reducedMotion ? 'visible' : 'hidden'} animate="visible">
          {fields.map(([key, label, unit, , icon]) => <motion.div key={key} variants={valueCardMotion} data-missing={preview[key] === undefined}>
            <dt><span className="measurement-icon"><Icon name={icon}/></span>{t(label)}</dt>
            <dd>{preview[key] === undefined ? t('Not entered') : <bdi dir="ltr">{preview[key]} <span>{t(unit)}</span></bdi>}</dd>
          </motion.div>)}
          {choiceFields.map(([key, label, , , icon]) => <motion.div key={key} variants={valueCardMotion} data-missing={preview[key] === undefined}>
            <dt><span className="measurement-icon"><Icon name={icon}/></span>{t(label)}</dt>
            <dd>{preview[key] === undefined ? t('Not entered') : t(choiceName(key, preview[key]))}</dd>
          </motion.div>)}
        </motion.dl>
        {(missingMeasurements.length > 0 || modelRangeIssues.length > 0) && <div className="assessment-result-notice">
          {missingMeasurements.length > 0 && <>
          <p>{t('The current demo needs all six inputs to run.')}</p>
          <p>{missingMeasurements.length > 1 ? t('There isn’t enough information to show a result.') + ' ' : ''}{t('Still needed: {list}.', { list: missingMeasurements.map(([, label]) => t(label)).join(t(', ')) })}</p>
          </>}
          {modelRangeIssues.map(([key, label, unit]) => <p key={key}>{t('{label}: {value} is outside this demo’s data range ({range}).', { label: t(label), value: isolate(`${preview[key]} ${t(unit)}`), range: isolate(`${modelRanges[key].min}–${modelRanges[key].max} ${t(unit)}`) })}</p>)}
        </div>}
        <div className="assessment-result-actions">
          <button className="assessment-primary" disabled={busy || Boolean(missingMeasurements.length) || Boolean(modelRangeIssues.length)} onClick={predict}>
            {busy && !result && <span className="assessment-result-spinner" aria-hidden="true"/>}
            {busy && !result ? t('Working…') : t('Run demo assessment')}
          </button>
          {busy && !result && <motion.div className="assessment-running" role="status" initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <span className="assessment-running-pulse" aria-hidden="true"><Icon name="imgLucideHeartPulse"/></span>
            <span><strong>{t('Running the research model')}</strong><span>{t('Preparing your informational result…')}</span></span>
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
            <p className="assessment-outcome-notice">{t('Informational assessment only. This is not a diagnosis.')}</p>
            <h3>{t(result.disease_pattern ? 'Model found a disease-present pattern' : 'Model found a disease-absent pattern')}</h3>
            <p>{t('This research score is not a diagnosis or your personal chance of heart disease.')}</p>
            <p>{t('The model learned from people referred for heart testing, so it is less reliable for people without symptoms.')}</p>
          </div>
          <AccuracyGauge holdout={result.holdout} crossValidation={result.cross_validation} modelScore={result.model_score} reducedMotion={reducedMotion}/>
          {user?.emailVerified && <button type="button" disabled={busy} onClick={saveResult}>{t('Save assessment')}</button>}
        </motion.div>}
      </BackgroundBox>}
      </>}
      <div role="status">{t(message)}</div>
    </div>
  </main>;
}
