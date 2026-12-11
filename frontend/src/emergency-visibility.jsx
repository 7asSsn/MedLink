// Phase 2: Manage Visibility and Emergency Profile Preview (owner-only account screens).
// Data flows through the Phase 1 contract (emergency-data.js); values come from a freshly read
// Medical Profile, mapped by emergency-mapping.js. Never logs tokens or medical values.
import React, { useEffect, useId, useRef, useState } from 'react';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { DashboardNav } from './dashboard';
import { readProfile } from './patient-data';
import { EmergencyDataError, publishEmergencyProfile, readEmergencyProfile, withdrawEmergencyConsent } from './emergency-data';
import { conditionsAnswerOf } from './conditions';
import { describeField, mapProfileToEmergency, orderedFields, pickFields, sameValue } from './emergency-mapping';
import './patient-pages.css';
import './emergency-visibility.css';

const FIELDS = [
  ['fullName', 'Full name', 'home-mobile-LucideUserRound'],
  ['bloodType', 'Blood type', 'home-mobile-LucideDroplet'],
  ['allergies', 'Allergies', 'home-mobile-LucideShieldAlert'],
  ['conditions', 'Chronic conditions', 'home-mobile-LucideHeartPulse'],
  ['medications', 'Current medications', 'home-mobile-LucidePill'],
  ['contacts', 'Emergency contacts', 'home-mobile-LucideUsersRound'],
  ['responderNote', 'Note for responders', 'assessment-imgLucideFileText'],
];
const PREVIEW_FIELDS = FIELDS.filter(([field]) => field !== 'fullName');
const NO_SHARING = { consent: false, enabledFields: [], token: null };
const REQUEST_TIMEOUT_MS = 15_000;
// Writes are never abandoned: after this delay only the message changes, and the screen stays
// locked until the real operation settles, so a second publish or stop cannot start meanwhile.
const SLOW_WRITE_MS = 8_000;
// After this, offer recovery: check the stored state or reload. Both are safe because every
// publish step is atomic and a repeated publish resumes where it stopped.
const STALLED_WRITE_MS = 45_000;
const LABELS = Object.fromEntries(FIELDS.map(([field, label]) => [field, label]));
const listOf = fields => fields.map(field => LABELS[field].toLowerCase()).join(', ').replace(/^./, c => c.toUpperCase());
const formatTime = date => date ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : '';

function Icon({ asset }) {
  return <img src={appPath('/design/' + asset + '.svg')} alt=""/>;
}

function withTimeout(request) {
  let timer;
  return Promise.race([request, new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'visibility/timeout' })), REQUEST_TIMEOUT_MS);
  })]).finally(() => clearTimeout(timer));
}

function errorMessage(error, action) {
  // Never show raw Firebase text: it can contain document paths.
  if (error instanceof EmergencyDataError) return error.message;
  if (error?.code === 'visibility/timeout' || /timeout$/.test(error?.code ?? '')) {
    return action === 'load' ? 'The sharing service did not answer in time. Check your connection, then retry.'
      : 'The sharing service did not answer in time. Nothing was changed. Check your connection, then try again.';
  }
  if (error?.code === 'permission-denied') return 'Access to your sharing settings was denied. Sign in again, then retry.';
  return action === 'load' ? 'Could not load your sharing settings. Check your connection, then retry.'
    : 'Could not complete the change. Check your connection, then retry.';
}

/** Read the private profile, the mapped emergency values and the live public projection. */
async function loadState(uid) {
  const data = await withTimeout(readProfile(uid));
  const mapped = mapProfileToEmergency(data?.values);
  const sharing = data?.sharing?.consent ? data.sharing : NO_SHARING;
  const published = data?.emergency ?? {};
  let live = null;
  let liveUpdatedAt = null;
  let liveError = false;
  if (sharing.token) {
    // null means the public read was refused or the document is missing: never shown as published.
    try {
      const result = await withTimeout(readEmergencyProfile(sharing.token));
      live = result?.profile ?? null;
      liveUpdatedAt = result?.updatedAt ?? null;
    } catch { liveError = true; }
  }
  const answers = { conditions: conditionsAnswerOf(data?.values), allergies: data?.values?.allergiesAnswer, medications: data?.values?.medicationsAnswer };
  return { mapped, sharing, published, live, liveUpdatedAt, liveError, answers };
}

const ANSWER_TEXT = { conditions: { No: 'No known conditions', 'Not sure': 'Not sure' }, allergies: { No: 'No' }, medications: { No: 'No' } };
/** An explicit "No"/"Not sure" is an answer, not a missing record. */
function emptyReason(field, answers = {}) {
  const text = ANSWER_TEXT[field]?.[answers[field]];
  return text ? `You answered “${text}”, so there is nothing to share.` : 'Nothing saved yet. Add it in your Medical Profile.';
}

function PhonePreview({ data, badge, badgeKind, emptyText }) {
  const shown = PREVIEW_FIELDS.filter(([field]) => data?.[field] !== undefined);
  return <div className="ev-phone">
    <p className={'ev-badge ev-badge--' + badgeKind}>{badge}</p>
    <p className="ev-phone-brand">MedLink</p>
    <p className="ev-phone-title">Patient Medical ID</p>
    <p className="ev-phone-name">
      <span className="ev-mobile-icon"><Icon asset="home-mobile-LucideUserRound"/></span>
      <span>{data?.fullName ?? <span className="ev-muted">Name hidden</span>}
        <small className="mobile">Emergency profile</small></span>
    </p>
    {shown.length ? <ul className="ev-phone-rows">
      {shown.map(([field, label, icon]) => <li key={field}>
        <span className="ev-tile"><Icon asset={icon}/></span>
        <span><strong>{label}</strong><small>{describeField(field, data[field])}</small></span>
      </li>)}
    </ul> : <p className="ev-phone-empty">{emptyText}</p>}
  </div>;
}

/** Modal confirmation built on <dialog>: focus moves in, Escape cancels, focus returns. */
export function ConfirmDialog({ open, title, onCancel, returnFocus, locked, children, actions }) {
  const node = useRef(null);
  const ids = useId();
  useEffect(() => {
    const dialog = node.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector('[data-autofocus]')?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      returnFocus?.current?.focus();
    }
  }, [open]);
  return <dialog ref={node} className="ev-dialog" aria-labelledby={ids + 't'} aria-describedby={ids + 'd'}
    onCancel={event => { event.preventDefault(); if (!locked) onCancel(); }}
    onClose={() => {
      // A modal that the browser closed while a write is pending (second Escape) is shown again.
      if (open && locked) node.current?.showModal(); else if (open) onCancel();
    }}>
    <h2 id={ids + 't'}>{title}</h2>
    <div id={ids + 'd'}>{children}</div>
    <div className="ev-actions">{actions}</div>
  </dialog>;
}

export function EmergencyVisibility({ user, page, move }) {
  const [state, setState] = useState({ status: pagesPreview ? 'unavailable' : 'loading' });
  const [draft, setDraft] = useState([]);
  const [consent, setConsent] = useState(false);
  const [view, setView] = useState(page === 'preview' ? 'live' : 'draft');
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(null);
  const [slow, setSlow] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState('');
  const checkGen = useRef(0);
  const inFlight = useRef(false);
  const reloading = useRef(false);
  const stopButton = useRef(null);
  const summaryRef = useRef(null);
  const stopRecoveryRef = useRef(null);
  const focusSummary = useRef(false);
  const leaveOrigin = useRef(null);
  const ids = useId();

  /** Reload everything; resolves true only when the current state was read successfully. */
  async function load({ keepMessage = false } = {}) {
    if (pagesPreview) return false;
    setState(previous => ({ ...previous, status: previous.mapped ? 'refreshing' : 'loading' }));
    if (!keepMessage) setMessage('');
    setFailure('');
    try {
      const next = await loadState(user.uid);
      setState({ status: 'ready', ...next });
      setDraft(orderedFields(next.sharing.enabledFields));
      setConsent(next.sharing.consent === true);
      if (!next.sharing.token) setView('draft');
      return true;
    } catch (error) {
      setState(previous => ({ ...previous, status: 'error' }));
      setFailure(errorMessage(error, 'load'));
      return false;
    }
  }

  /** While a write is pending: re-read what is stored without touching the draft or the lock. */
  async function checkStatus() {
    if (checking || !inFlight.current) return;
    const gen = ++checkGen.current;
    const kind = busy;
    setChecking(true);
    setCheckResult('');
    try {
      await loadState(user.uid);
      // A result that lands after the write settled (and load() ran) or after a newer check is stale.
      if (gen !== checkGen.current || !inFlight.current) return;
      // Reads include this browser's own unacknowledged writes, so a check never claims an outcome
      // and never touches the shown state; the definitive result comes from load() after the write.
      setCheckResult('MedLink is reachable, but your change isn’t confirmed yet. Keep this page open — it will confirm automatically.'
        + (kind === 'stop' ? ' If you need to be sure your link is off, reload the page and check the sharing status; press Stop sharing again if it still shows sharing on.' : ''));
    } catch {
      if (gen === checkGen.current && inFlight.current) setCheckResult('Can’t reach MedLink right now. If you keep this page open, your change will be sent when your connection returns. Try again.');
    } finally { if (gen === checkGen.current) setChecking(false); }
  }

  /**
   * Run one write. The lock (inFlight/busy) is held until the real promise settles, however long
   * that takes; only the on-screen message changes after SLOW_WRITE_MS, and recovery actions
   * appear after STALLED_WRITE_MS. State is then re-read, and success is reported only if that
   * re-read succeeded.
   */
  async function runWrite(kind, operation, success) {
    if (inFlight.current) return;
    inFlight.current = true;
    checkGen.current++;
    setChecking(false);
    setCheckResult('');
    setBusy(kind);
    setSlow(false);
    setStalled(false);
    setMessage('');
    setFailure('');
    const slowTimer = setTimeout(() => setSlow(true), SLOW_WRITE_MS);
    const stalledTimer = setTimeout(() => setStalled(true), STALLED_WRITE_MS);
    let outcome;
    try {
      outcome = await operation();
    } catch (error) {
      outcome = { error };
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(stalledTimer);
    }
    try {
      if (outcome?.blocked) {
        setFailure(outcome.blocked);
        return;
      }
      if (kind === 'stop') setConfirming(false);
      if (outcome?.error) {
        const text = errorMessage(outcome.error, kind);
        // Re-read so the screen matches the stored state after a failed write.
        await load();
        setFailure(text);
        return;
      }
      if (await load({ keepMessage: true })) setMessage(success);
      else setFailure('Your change was sent, but the result could not be confirmed. Retry to check the current state.');
    } finally {
      inFlight.current = false;
      checkGen.current++; // invalidate any check still in flight
      setChecking(false);
      setCheckResult('');
      setSlow(false);
      setStalled(false);
      setBusy(null);
      // The Stop button may be gone (success) or was disabled while focus moved; land on the
      // status summary, a stable element that announces the outcome.
      if (kind === 'stop') focusSummary.current = true;
    }
  }

  useEffect(() => { load(); }, [user.uid]);
  useEffect(() => {
    // Runs after the dialog has closed and restored focus, so this wins.
    if (!busy && !confirming && focusSummary.current) {
      focusSummary.current = false;
      summaryRef.current?.focus();
    }
  }, [busy, confirming, state]);
  useEffect(() => {
    // A stalled stop keeps the modal open; move focus to its recovery actions so nobody is trapped.
    if (stalled && busy === 'stop') stopRecoveryRef.current?.focus();
  }, [stalled, busy]);

  const ready = state.mapped !== undefined;
  const mapped = state.mapped ?? { emergency: {}, issues: {} };
  const sharing = state.sharing ?? NO_SHARING;
  const shareable = field => mapped.emergency[field] !== undefined && !mapped.issues[field];
  const enabled = draft.filter(shareable);
  const draftData = pickFields(mapped.emergency, enabled);
  const publishing = Boolean(sharing.token);
  const liveMissing = publishing && (state.liveError || !state.live);
  const stale = publishing && sharing.enabledFields.some(field => !sameValue(mapped.emergency[field], state.published?.[field]));
  const unsaved = ready && !sameValue(orderedFields(draft), orderedFields(sharing.enabledFields));
  // Draft badge, consistent with the status summary.
  const draftBadge = !publishing
    ? (enabled.length ? ['draft', 'Unsaved changes · not published yet'] : ['same', 'Not published yet · nothing selected'])
    : unsaved ? ['draft', 'Unsaved changes · draft, not published']
    : liveMissing ? ['draft', 'Published profile unavailable · save to publish again']
    : stale ? ['draft', 'Medical Profile updated · save to publish']
    : ['same', 'Draft matches the published version'];
  const blockedDraft = draft.filter(field => !shareable(field));
  const canSave = ready && consent && enabled.length > 0 && blockedDraft.length === 0 && !busy;
  const nothingToShare = ready && !publishing && FIELDS.every(([field]) => mapped.emergency[field] === undefined && !mapped.issues[field]);

  // Warn before the tab is closed or reloaded while a write is pending or changes are unsaved.
  const guardLeaving = Boolean(busy) || unsaved;
  useEffect(() => {
    if (!guardLeaving) return undefined;
    const warn = event => {
      if (reloading.current) return; // "Reload page" in the recovery panel is a deliberate, safe reload.
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [guardLeaving]);

  /** In-app navigation. Moving between Manage and Preview keeps the draft, so it is never guarded. */
  function go(next) {
    if (!busy) setMessage('');
    if ([13, 14].includes(next) || !guardLeaving) { move(next); return; }
    leaveOrigin.current = document.activeElement;
    setLeaving(next);
  }

  function toggle(field) {
    if (busy || !shareable(field)) return;
    setMessage('');
    setDraft(previous => orderedFields(previous.includes(field) ? previous.filter(f => f !== field) : [...previous, field]));
  }

  function save() {
    if (!canSave) return;
    return runWrite('save', async () => {
      // Build from a freshly read profile so stale screen state is never published.
      const fresh = mapProfileToEmergency((await readProfile(user.uid))?.values);
      const unavailable = enabled.filter(field => fresh.emergency[field] === undefined || fresh.issues[field]);
      if (unavailable.length) {
        setState(previous => ({ ...previous, mapped: fresh }));
        return { blocked: 'Your Medical Profile changed. Review the fields marked as not shareable, then save again.' };
      }
      await publishEmergencyProfile(user.uid, {
        consent: true, emergency: pickFields(fresh.emergency, enabled), enabledFields: enabled,
      });
      return {};
    }, 'Saved. Your emergency link now shows only the information you turned on.');
  }

  function stopSharing() {
    return runWrite('stop', async () => { await withdrawEmergencyConsent(user.uid); return {}; },
      'Sharing stopped. Your emergency link no longer opens your information.');
  }

  const title = page === 'preview' ? 'Emergency Profile Preview' : 'Manage Visibility';
  const subtitle = page === 'preview' ? 'Review the information shown to people who open your emergency link.'
    : 'Choose what people can see when they open your emergency link.';
  const back = () => go(page === 'preview' ? 13 : 15);

  // At-a-glance sharing state. Never claims "published" unless the public read succeeded.
  let summary = null;
  if (ready && state.status !== 'unavailable') {
    const shared = publishing ? sharing.enabledFields : [];
    summary = busy ? { tone: 'info', title: busy === 'stop' ? 'Stopping sharing…' : 'Saving your changes…',
      text: 'Keep this page open. Controls unlock when the change is confirmed.' }
      : !publishing ? { tone: 'neutral', title: 'Sharing is off',
        text: 'Nobody can open your emergency information. Turn on fields, agree, and save to publish.' }
      : liveMissing ? { tone: 'danger', title: 'Published profile unavailable',
        text: 'Your emergency link may show nothing right now. Save to publish it again, or stop sharing.' }
      : stale ? { tone: 'warning', title: 'Sharing on · out of date', className: 'ev-stale',
        text: 'Your published emergency profile is out of date with your Medical Profile. Save to update it.' }
      : { tone: 'success', title: 'Sharing on · link active',
        text: `${shared.length} ${shared.length === 1 ? 'field' : 'fields'} shared: ${listOf(shared)}.`
          + (state.liveUpdatedAt ? ` Published ${formatTime(state.liveUpdatedAt)}.` : '') };
  }
  const summaryCard = summary && <div ref={summaryRef} tabIndex={-1} role="group" aria-labelledby={ids + 'summary'}
    className={'ev-summary ev-summary--' + summary.tone + (summary.className ? ' ' + summary.className : '')}>
    <span className="ev-tile ev-summary-icon"><Icon asset={publishing ? 'home-mobile-LucideNfc1' : 'settings-mobile-LucideLockKeyhole'}/></span>
    <div className="ev-summary-text">
      <p className="ev-summary-title" id={ids + 'summary'}>{summary.title}
        {unsaved && !busy && <span className="ev-pill ev-pill--draft">Unsaved changes</span>}</p>
      <p>{summary.text}</p>
    </div>
    {publishing && <button type="button" ref={stopButton} className="ev-danger ev-summary-action" disabled={Boolean(busy)}
      onClick={() => { if (!busy) setConfirming(true); }}>Stop sharing</button>}
  </div>;

  const pendingText = stalled ? null : slow
    ? (busy === 'stop' ? 'Still stopping sharing… we’ll confirm when it finishes.' : 'Still saving… we’ll confirm when it finishes.')
    : busy ? (busy === 'stop' ? 'Stopping sharing…' : 'Saving…') : state.status === 'refreshing' ? 'Refreshing…' : message;
  const recovery = <div className="ev-recovery" role="alert">
    <p><strong>This is taking longer than expected.</strong> Your connection may have dropped. {busy === 'stop'
      ? 'Stopping is a single all-at-once change: either your link is already off or nothing changed.'
      : 'Each publishing step is saved all at once, so nothing is left half-shared, and saving again safely continues where it stopped.'}
      {' '}Reloading is safe: the page will read your saved state again.</p>
    <div className="ev-actions">
      <button type="button" ref={busy === 'stop' ? stopRecoveryRef : undefined} className="ev-secondary" disabled={checking}
        onClick={checkStatus}>{checking ? 'Checking…' : 'Check status'}</button>
      <button type="button" className="ev-secondary" onClick={() => { reloading.current = true; location.reload(); }}>Reload page</button>
    </div>
    <p role="status" aria-live="polite" className="ev-recovery-result">{checkResult}</p>
  </div>;
  const feedback = <div className="ev-feedback">
    <p className={'ev-status' + (message && !busy ? ' ev-status--success' : '')} role="status" aria-live="polite">{pendingText}</p>
    {stalled && busy !== 'stop' && recovery}
    {ready && failure && <div className="ev-error"><p role="alert">{failure}</p>
      <button type="button" className="ev-secondary" disabled={Boolean(busy) || state.status === 'refreshing'} onClick={() => load()}>Retry</button></div>}
  </div>;

  const showingLive = view === 'live' && publishing;
  const shownData = showingLive ? (liveMissing ? {} : state.live) : draftData;
  const preview = <div className="ev-card ev-preview-card" aria-labelledby={ids + 'preview'}>
    <h2 id={ids + 'preview'}>Emergency Profile Preview</h2>
    <p className="ev-card-note">Read-only preview of your emergency link</p>
    <div className="ev-segment" role="group" aria-label="Preview version">
      <button type="button" aria-pressed={!showingLive} onClick={() => setView('draft')}>Your changes</button>
      <button type="button" aria-pressed={showingLive} disabled={!publishing} onClick={() => setView('live')}>{publishing ? 'Published' : 'Not published yet'}</button>
    </div>
    {showingLive
      ? state.liveError ? <p className="ev-phone-empty ev-live-missing" role="alert">Could not load the published version. Retry to check it.</p>
        : !state.live ? <p className="ev-phone-empty ev-live-missing" role="alert">The published profile is not available, so your emergency link may show nothing. Save to publish it again, or stop sharing.</p>
        : <PhonePreview data={state.live} badgeKind="live" badge="Currently published · what responders see"
            emptyText="The emergency link is not showing any information."/>
      : <PhonePreview data={draftData} badgeKind={draftBadge[0]} badge={draftBadge[1]}
          emptyText="Nothing is turned on yet."/>}
  </div>;

  let body;
  if (state.status === 'unavailable') {
    body = <p className="ev-notice" role="status">Emergency sharing is unavailable in this preview.</p>;
  } else if (state.status === 'loading') {
    body = <div className="ev-notice ev-loading" role="status" aria-label="Loading your sharing settings">
      <span/><span/><span/><p>Loading your sharing settings…</p></div>;
  } else if (!ready && state.status === 'error') {
    body = <div className="ev-notice ev-notice--error"><p role="alert">{failure}</p>
      <button type="button" className="ev-secondary" disabled={Boolean(busy)} onClick={() => load()}>Retry</button></div>;
  } else if (nothingToShare) {
    body = <div className="ev-notice"><p>Your Medical Profile has no information to share yet. Add details such as your
      blood type, allergies or an emergency contact, then come back to choose what to share.</p>
      <button type="button" className="ev-primary" onClick={() => go(12)}>Open Medical Profile</button></div>;
  } else if (page === 'preview') {
    const privateFields = FIELDS.filter(([field]) => shownData?.[field] === undefined).map(([field]) => field);
    body = <>{summaryCard}<div className="ev-preview-layout">
      {preview}
      <div className="ev-side">
        <div className="ev-card ev-notes" aria-labelledby={ids + 'notes'}>
          <span className="ev-tile ev-tile--large"><Icon asset="home-mobile-LucideNfc1"/></span>
          <h2 id={ids + 'notes'}>View as responder</h2>
          <p>The emergency link opens a read-only medical ID. {publishing ? '“Published” shows exactly what responders see now.' : 'Sharing is off, so the link shows nothing.'}</p>
          <div className="ev-actions">
            <button type="button" className="ev-primary" disabled={!publishing} onClick={() => setView('live')}>Show published Medical ID</button>
            <button type="button" className="ev-secondary" onClick={() => go(13)}>Manage visibility</button>
          </div>
        </div>
        <div className="ev-card ev-private" aria-labelledby={ids + 'private'}>
          <h2 id={ids + 'private'}>Kept private</h2>
          <p className="ev-card-note">Not shown in the {showingLive ? 'published' : 'previewed'} version.</p>
          <ul>
            {privateFields.map(field => <li key={field}><Icon asset="settings-mobile-LucideLockKeyhole"/>{LABELS[field]}</li>)}
            <li><Icon asset="settings-mobile-LucideLockKeyhole"/>AI assessment, its inputs and medical reports (never shared)</li>
          </ul>
        </div>
      </div>
    </div>{feedback}</>;
  } else {
    body = <>{summaryCard}<div className="ev-manage-layout">
      <div className="ev-manage-main">
        <div className="ev-card ev-fields" aria-labelledby={ids + 'fields'}>
          <h2 id={ids + 'fields'}>Shared information</h2>
          <ul>
            {FIELDS.map(([field, label, icon]) => {
              const on = draft.includes(field) && shareable(field);
              const reason = mapped.issues[field] ?? (mapped.emergency[field] === undefined ? emptyReason(field, state.answers) : '');
              return <li key={field}>
                <button type="button" role="switch" className="ev-switch-row" aria-checked={on}
                  aria-labelledby={ids + field} aria-disabled={reason || busy ? true : undefined}
                  aria-describedby={reason ? ids + field + 'why' : undefined} onClick={() => toggle(field)}>
                  <span className="ev-tile"><Icon asset={icon}/></span>
                  <span className="ev-label" id={ids + field}>{label}</span>
                  <span className={'ev-chip' + (on ? ' ev-chip--on' : '')} aria-hidden="true">{on ? 'On' : 'Off'}</span>
                  <span className="ev-track" aria-hidden="true"><span/></span>
                </button>
                {reason && <p className="ev-reason" id={ids + field + 'why'}>{reason}</p>}
              </li>;
            })}
          </ul>
          <p className="ev-footnote"><Icon asset="settings-mobile-LucideLockKeyhole"/>AI assessment results, their inputs and your original reports always stay private.</p>
        </div>
        <div className="ev-card ev-consent">
          <label className="ev-check">
            <input type="checkbox" checked={consent} disabled={Boolean(busy)} aria-describedby={ids + 'bearer'}
              onChange={event => { setConsent(event.target.checked); setMessage(''); }}/>
            <span>I agree that anyone who opens my emergency link can see the information I turn on.</span>
          </label>
          <p id={ids + 'bearer'}>Your link works like a key: anyone who has it, for example by tapping your NFC tag, can open it
            without signing in. Stop sharing turns it off immediately.</p>
        </div>
        <div className="ev-actions ev-main-actions">
          <button type="button" className="ev-primary" disabled={!canSave} aria-describedby={ids + 'savehint'}
            onClick={save}>{busy === 'save' ? 'Saving…' : 'Save Changes'}</button>
          <button type="button" className="ev-secondary" onClick={() => go(14)}>
            <Icon asset="home-mobile-LucideEye"/>Preview Emergency Profile</button>
        </div>
        <p className="ev-hint" id={ids + 'savehint'}>{busy ? '' : !consent ? 'Tick the agreement to save.'
          : !enabled.length ? 'Turn on at least one field with information' + (publishing ? ', or use Stop sharing.' : '.') : ''}</p>
        {feedback}
      </div>
      {preview}
    </div></>;
  }

  return <main className="dashboard patient-pages ev-page">
    <DashboardNav active="NFC & Emergency" move={go}/>
    <div className="ev-content">
      <div className="ev-topnav">
        <button type="button" className="ev-back" onClick={back}><Icon asset="settings-mobile-LucideArrowLeft"/>Back</button>
        <span className="desktop ev-crumb">NFC &amp; Emergency</span><span className="mobile ev-crumb">NFC</span>
      </div>
      <header className="ev-heading"><h1>{title}</h1><p>{subtitle}</p></header>
      {body}
      <ConfirmDialog open={confirming} title="Stop sharing?" returnFocus={stopButton} locked={Boolean(busy)}
        onCancel={() => { if (!busy) setConfirming(false); }}
        actions={<>
          <button type="button" className="ev-secondary" data-autofocus disabled={busy === 'stop'}
            onClick={() => setConfirming(false)}>Cancel</button>
          <button type="button" className="ev-danger ev-danger--solid" disabled={busy === 'stop'} onClick={stopSharing}>
            {busy === 'stop' ? 'Stopping…' : 'Stop sharing'}</button>
        </>}>
        {slow && !stalled && busy === 'stop' && <p role="status">Still stopping sharing… we’ll confirm when it finishes.</p>}
        <p>Your emergency link stops working immediately, and every field is turned off. Responders will no longer see your information.</p>
        {stalled && busy === 'stop' && recovery}
      </ConfirmDialog>
      <ConfirmDialog open={leaving !== null} title={busy ? 'Leave while saving?' : 'Leave without saving?'}
        returnFocus={leaveOrigin} onCancel={() => setLeaving(null)}
        actions={<>
          <button type="button" className="ev-secondary" data-autofocus onClick={() => setLeaving(null)}>Stay on this page</button>
          <button type="button" className="ev-primary" onClick={() => { const next = leaving; setLeaving(null); move(next); }}>Leave</button>
        </>}>
        <p>{busy ? 'Your change is still being saved. It will finish in the background, but you will not see the confirmation here. Come back to check your sharing status.'
          : 'Your visibility changes are not saved. Nothing changes on your emergency link until you save.'}</p>
      </ConfirmDialog>
    </div>
  </main>;
}
