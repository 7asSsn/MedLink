// Phase 2: Manage Visibility and Emergency Profile Preview (owner-only account screens).
// Data flows through the Phase 1 contract (emergency-data.js); values come from a freshly read
// Medical Profile, mapped by emergency-mapping.js. Never logs tokens or medical values.
import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { DashboardNav } from './dashboard';
import { readProfile } from './patient-data';
import { EmergencyDataError, publishEmergencyProfile, readEmergencyProfile, withdrawEmergencyConsent } from './emergency-data';
import { conditionsAnswerOf } from './conditions';
import { formatDate, formatNumber, isArabic, t, useLanguage } from './i18n';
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
const sharingIcons = {
  fullName: ['#2867cb', 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0'],
  bloodType: ['#d73862', 'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12ZM8.5 14q0 2 2 3'],
  allergies: ['#bd640c', 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM12 8v4m0 3v.2'],
  conditions: ['#008779', 'M3 10C1 4 8 1 12 6c4-5 11-2 9 4M5 15l7 6 7-6M2 12h6l2-3 3 7 2-4h7'],
  medications: ['#7951cb', 'M4 12 12 4a5.66 5.66 0 0 1 8 8l-8 8a5.66 5.66 0 0 1-8-8ZM8 8l8 8'],
  contacts: ['#087da5', 'M12 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM2 20a6.5 6 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 7m1 2q5 1 5 6'],
  responderNote: ['#5368b4', 'M14 3H6q-2 0-2 2v14q0 2 2 2h12q2 0 2-2V9ZM14 3v6h6M8 13h8m-8 4h5'],
};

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
const listOf = fields => isArabic() ? fields.map(field => t(LABELS[field])).join('، ')
  : fields.map(field => LABELS[field].toLowerCase()).join(', ').replace(/^./, c => c.toUpperCase());
const formatTime = date => date ? formatDate(date, { dateStyle: 'medium', timeStyle: 'short' }) : '';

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

const CHECK_TEXT = {
  'check-save': 'MedLink is reachable, but your change isn’t confirmed yet. Keep this page open — it will confirm automatically.',
  'check-stop': 'MedLink is reachable, but your change isn’t confirmed yet. Keep this page open — it will confirm automatically. If you need to be sure your link is off, reload the page and check the sharing status; press Stop sharing again if it still shows sharing on.',
  'check-offline': 'Can’t reach MedLink right now. If you keep this page open, your change will be sent when your connection returns. Try again.',
};
/** Mapped reasons are English; the one that carries counts is translated from its parts. */
function reasonText(reason) {
  const match = /^You have (\d+) ([\w ]+?); the emergency link can show up to (\d+)\. /.exec(reason);
  if (!match) return t(reason);
  return t('You have {count} {group}; the emergency link can show up to {limit}. To avoid showing an incomplete list, this field cannot be shared.',
    { count: formatNumber(Number(match[1])), group: t(match[2]), limit: formatNumber(Number(match[3])) });
}
const ANSWER_TEXT = { conditions: { No: 'No known conditions', 'Not sure': 'Not sure' }, allergies: { No: 'No' }, medications: { No: 'No' } };
/** An explicit "No"/"Not sure" is an answer, not a missing record. */
function emptyReason(field, answers = {}) {
  const text = ANSWER_TEXT[field]?.[answers[field]];
  return text ? t('You answered “{answer}”, so there is nothing to share.', { answer: t(text) }) : t('Nothing saved yet. Add it in your Medical Profile.');
}

/** Presentation only: the count is derived from the same data the card rows render. */
function ShareCount({ count, tense, reduce }) {
  useLanguage();
  const previous = useRef(count);
  const direction = count >= previous.current ? 1 : -1;
  useEffect(() => { previous.current = count; }, [count]);
  const move = reduce ? 0 : 8 * direction;
  return <p className="ev-count">
    <span className="ev-count-num"><AnimatePresence initial={false}>
      <motion.span key={count} initial={{ opacity: 0, y: move }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -move }}
        transition={{ duration: reduce ? 0 : 0.18, ease: [0.2, 0.8, 0.2, 1] }}>{formatNumber(count)}</motion.span>
    </AnimatePresence></span>
    {' '}{t((count === 1 ? 'field ' : 'fields ') + tense)}
  </p>;
}

const STATE_LINES = {
  pending: ['Waiting for confirmation…', '', ''],
  ready: ['Ready to share', ' · ', 'Emergency link on'],
  off: ['Switched off', ' — ', 'your link shows nothing'],
};
function stateLine(state, { publishing, stale, liveMissing }) {
  if (STATE_LINES[state]) return STATE_LINES[state];
  if (publishing && liveMissing) return ['Published version unavailable', ' · ', 'Save to publish again'];
  if (stale) return ['Published version is out of date', '', ''];
  return [publishing ? 'Your link still shows the published version' : 'Private until you save', '', ''];
}

/** Display text for one emergency field. Names, drugs and phone numbers stay as entered; phones and blood type are LTR. */
function FieldText({ field, value }) {
  if (field === 'bloodType') return <bdi dir="ltr">{value === 'Unknown' ? t('Unknown') : value}</bdi>;
  if (field === 'contacts') {
    const list = Object.keys(value ?? {}).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).map(key => value[key]);
    return <bdi>{list.map((k, i) => <React.Fragment key={i}>{i > 0 && '; '}{k.name} · {k.relationship === 'Other' ? k.relationshipOther : t(k.relationship)} · <bdi dir="ltr">{k.phone}</bdi></React.Fragment>)}</bdi>;
  }
  return <bdi>{describeField(field, value, t)}</bdi>;
}

/**
 * Read-only emergency card shared by Manage Visibility and Emergency Profile Preview.
 * `state` is never decided here: "ready" and "off" are passed in only after the owning screen has
 * read the confirmed state back, so no animation can claim an outcome before it is acknowledged.
 */
function PhonePreview({ data, badge, badgeKind, emptyText, state = 'draft', publishing = false, stale = false, liveMissing = false }) {
  useLanguage();
  const reduce = useReducedMotion();
  const shown = PREVIEW_FIELDS.filter(([field]) => data?.[field] !== undefined);
  const count = FIELDS.filter(([field]) => data?.[field] !== undefined).length;
  const [headline, sep, detail] = stateLine(state, { publishing, stale, liveMissing });
  const settle = { duration: reduce ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] };
  return <div className={'ev-phone ev-phone--' + state} data-share-state={state}>
    {!(state === 'ready' && badgeKind === 'same') && <p className={'ev-badge ev-badge--' + badgeKind}>{t(badge)}</p>}
    <ShareCount count={count} tense={state === 'ready' ? 'shared' : state === 'off' ? 'shared' : 'to share'} reduce={reduce}/>
    <div className="ev-share-state">
      <AnimatePresence initial={false} mode="wait">
        <motion.p key={state} className={'ev-share-line ev-share-line--' + state}
          initial={{ opacity: 0, y: reduce ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.12 }}>
          {state === 'ready' && <svg className="ev-check-mark" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
            <circle cx="10" cy="10" r="9" fill="currentColor" opacity=".16"/>
            <motion.path d="M5.5 10.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 0.26, delay: reduce ? 0 : 0.06 }}/>
          </svg>}
          <span><strong>{t(headline)}</strong>{detail && sep + t(detail)}</span>
        </motion.p>
      </AnimatePresence>
    </div>
    <p className="ev-phone-brand">MedLink</p>
    <p className="ev-phone-title">{t('Patient Medical ID')}</p>
    <p className="ev-phone-name">
      <span className="ev-mobile-icon"><Icon asset="home-mobile-LucideUserRound"/></span>
      <span><motion.span key={data?.fullName === undefined ? 'hidden' : 'name'} className="ev-name-text"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.15 }}>
        {data?.fullName ?? <span className="ev-muted">{t('Name hidden')}</span>}</motion.span>
        <small className="mobile">{t('Emergency profile')}</small></span>
    </p>
    <ul className="ev-phone-rows">
      <AnimatePresence initial={false} mode="popLayout">
        {shown.map(([field, label, icon]) => <motion.li key={field} layout={reduce ? false : 'position'}
          initial={{ opacity: 0, scale: reduce ? 1 : 0.96, y: reduce ? 0 : -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: reduce ? 1 : 0.96 }} transition={settle}>
          <span className="ev-tile"><Icon asset={icon}/></span>
          <span><strong>{t(label)}</strong><small><FieldText field={field} value={data[field]}/></small></span>
        </motion.li>)}
      </AnimatePresence>
    </ul>
    {!shown.length && <motion.p className="ev-phone-empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      transition={{ duration: reduce ? 0 : 0.18, delay: reduce ? 0 : 0.1 }}>{t(emptyText)}</motion.p>}
  </div>;
}

/** Modal confirmation built on <dialog>: focus moves in, Escape cancels, focus returns. */
export function ConfirmDialog({ open, title, onCancel, returnFocus, locked, children, actions }) {
  useLanguage();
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
  useLanguage();
  const [state, setState] = useState({ status: pagesPreview ? 'unavailable' : 'loading' });
  const [draft, setDraft] = useState([]);
  const [consent, setConsent] = useState(false);
  const [view, setView] = useState(page === 'preview' ? 'live' : 'draft');
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState('');
  const [confirmedKind, setConfirmedKind] = useState(null);
  const [announce, setAnnounce] = useState('');
  const touched = useRef(false);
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
      setCheckResult(kind === 'stop' ? 'check-stop' : 'check-save');
    } catch {
      if (gen === checkGen.current && inFlight.current) setCheckResult('check-offline');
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
    setConfirmedKind(null);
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
      if (await load({ keepMessage: true })) { touched.current = false; setAnnounce(''); setConfirmedKind(kind); setMessage(success); }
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
  // Card state is derived from the state read back after a write, never from the click: "ready"
  // needs a confirmed live read, "off" needs a confirmed stop, and any pending write or error clears both.
  const settled = state.status === 'ready' && !busy && !failure;
  const liveReady = settled && publishing && !liveMissing && !stale;
  const stoppedConfirmed = settled && !publishing && confirmedKind === 'stop' && Boolean(message);
  const draftCardState = busy ? 'pending' : stoppedConfirmed ? 'off' : liveReady && !unsaved ? 'ready' : 'draft';
  const liveCardState = busy ? 'pending' : liveReady ? 'ready' : 'draft';
  // Polite announcement of the field count, only after the owner changed a switch and after a pause.
  const sharedCount = enabled.length;
  useEffect(() => {
    if (!touched.current) return undefined;
    const timer = setTimeout(() => inFlight.current || setAnnounce(sharedCount
      ? t(sharedCount === 1 ? '{count} field will be shared once you save.' : '{count} fields will be shared once you save.', { count: formatNumber(sharedCount) })
      : t('No fields will be shared.')), 600);
    return () => clearTimeout(timer);
  }, [sharedCount]);
  // After a confirmed ready/off result, keep the card visible without moving focus.
  const settledState = useRef('draft');
  useEffect(() => {
    const was = settledState.current;
    settledState.current = draftCardState;
    if (was !== 'pending' || !['ready', 'off'].includes(draftCardState) || page === 'preview') return;
    const node = document.querySelector('.ev-preview-card .ev-phone');
    const rect = node?.getBoundingClientRect();
    if (rect && (rect.top < 0 || rect.bottom > window.innerHeight)) node.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [draftCardState]);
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
    touched.current = true;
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
      : { tone: 'success', title: 'Sharing on · link active', done: true,
        text: t(shared.length === 1 ? '{count} field shared: {list}.' : '{count} fields shared: {list}.', { count: formatNumber(shared.length), list: listOf(shared) })
          + (state.liveUpdatedAt ? ' ' + t('Published {time}.', { time: formatTime(state.liveUpdatedAt) }) : '') };
  }
  const summaryCard = summary && <div ref={summaryRef} tabIndex={-1} role="group" aria-labelledby={ids + 'summary'}
    className={'ev-summary ev-summary--' + summary.tone + (summary.className ? ' ' + summary.className : '')}>
    <span className="ev-tile ev-summary-icon"><Icon asset={publishing ? 'home-mobile-LucideNfc1' : 'settings-mobile-LucideLockKeyhole'}/></span>
    <div className="ev-summary-text">
      <p className="ev-summary-title" id={ids + 'summary'}>{t(summary.title)}
        {unsaved && !busy && <span className="ev-pill ev-pill--draft">{t('Unsaved changes')}</span>}</p>
      <p>{summary.done ? summary.text : t(summary.text)}</p>
    </div>
    {publishing && <button type="button" ref={stopButton} className="ev-danger ev-summary-action" disabled={Boolean(busy)}
      onClick={() => { if (!busy) setConfirming(true); }}>{t('Stop sharing')}</button>}
  </div>;

  const pendingText = stalled ? null : slow
    ? (busy === 'stop' ? 'Still stopping sharing… we’ll confirm when it finishes.' : 'Still saving… we’ll confirm when it finishes.')
    : busy ? (busy === 'stop' ? 'Stopping sharing…' : 'Saving…') : state.status === 'refreshing' ? 'Refreshing…' : message;
  const recovery = <div className="ev-recovery" role="alert">
    <p><strong>{t('This is taking longer than expected.')}</strong> {t('Your connection may have dropped.')} {busy === 'stop'
      ? t('Stopping is a single all-at-once change: either your link is already off or nothing changed.')
      : t('Each publishing step is saved all at once, so nothing is left half-shared, and saving again safely continues where it stopped.')}
      {' '}{t('Reloading is safe: the page will read your saved state again.')}</p>
    <div className="ev-actions">
      <button type="button" ref={busy === 'stop' ? stopRecoveryRef : undefined} className="ev-secondary" disabled={checking}
        onClick={checkStatus}>{t(checking ? 'Checking…' : 'Check status')}</button>
      <button type="button" className="ev-secondary" onClick={() => { reloading.current = true; location.reload(); }}>{t('Reload page')}</button>
    </div>
    <p role="status" aria-live="polite" className="ev-recovery-result">{checkResult && t(CHECK_TEXT[checkResult])}</p>
  </div>;
  const feedback = <div className="ev-feedback">
    <p className={'ev-status' + (message && !busy ? ' ev-status--success' : '')} role="status" aria-live="polite">{t(pendingText)}</p>
    {stalled && busy !== 'stop' && recovery}
    {ready && failure && <div className="ev-error"><p role="alert">{t(failure)}</p>
      <button type="button" className="ev-secondary" disabled={Boolean(busy) || state.status === 'refreshing'} onClick={() => load()}>{t('Retry')}</button></div>}
  </div>;

  const showingLive = view === 'live' && publishing;
  const shownData = showingLive ? (liveMissing ? {} : state.live) : draftData;
  const preview = <div className="ev-card ev-preview-card" aria-labelledby={ids + 'preview'}>
    <h2 id={ids + 'preview'}>{t('Emergency Profile Preview')}</h2>
    <p className="ev-card-note">{t('Read-only preview of your emergency link')}</p>
    <div className="ev-segment" role="group" aria-label={t('Preview version')}>
      <button type="button" aria-pressed={!showingLive} onClick={() => setView('draft')}>{t('Your changes')}</button>
      <button type="button" aria-pressed={showingLive} disabled={!publishing} onClick={() => setView('live')}>{t(publishing ? 'Published' : 'Not published yet')}</button>
    </div>
    {showingLive
      ? state.liveError ? <p className="ev-phone-empty ev-live-missing" role="alert">{t('Could not load the published version. Retry to check it.')}</p>
        : !state.live ? <p className="ev-phone-empty ev-live-missing" role="alert">{t('The published profile is not available, so your emergency link may show nothing. Save to publish it again, or stop sharing.')}</p>
        : <PhonePreview key="live" data={state.live} badgeKind="live" badge="Currently published · what responders see"
            emptyText="The emergency link is not showing any information." state={liveCardState} publishing stale={stale}/>
      : <PhonePreview key="draft" data={draftData} badgeKind={draftBadge[0]} badge={draftBadge[1]}
          emptyText="Nothing is turned on yet." state={draftCardState} publishing={publishing} stale={stale && !unsaved} liveMissing={liveMissing}/>}

    {page !== 'preview' && <p className="ev-sr" role="status" aria-live="polite" aria-atomic="true">{announce}</p>}
  </div>;

  let body;
  if (state.status === 'unavailable') {
    body = <p className="ev-notice" role="status">{t('Emergency sharing is unavailable in this preview.')}</p>;
  } else if (state.status === 'loading') {
    body = <div className="ev-notice ev-loading" role="status" aria-label={t('Loading your sharing settings')}>
      <span/><span/><span/><p>{t('Loading your sharing settings…')}</p></div>;
  } else if (!ready && state.status === 'error') {
    body = <div className="ev-notice ev-notice--error"><p role="alert">{t(failure)}</p>
      <button type="button" className="ev-secondary" disabled={Boolean(busy)} onClick={() => load()}>{t('Retry')}</button></div>;
  } else if (nothingToShare) {
    body = <div className="ev-notice"><p>{t('Your Medical Profile has no information to share yet. Add details such as your blood type, allergies or an emergency contact, then come back to choose what to share.')}</p>
      <button type="button" className="ev-primary" onClick={() => go(12)}>{t('Open Medical Profile')}</button></div>;
  } else if (page === 'preview') {
    const privateFields = FIELDS.filter(([field]) => shownData?.[field] === undefined).map(([field]) => field);
    body = <>{summaryCard}<div className="ev-preview-layout">
      {preview}
      <div className="ev-side">
        <div className="ev-card ev-notes" aria-labelledby={ids + 'notes'}>
          <span className="ev-tile ev-tile--large"><Icon asset="home-mobile-LucideNfc1"/></span>
          <h2 id={ids + 'notes'}>{t('View as responder')}</h2>
          <p>{t('The emergency link opens a read-only medical ID.')} {t(publishing ? '“Published” shows exactly what responders see now.' : 'Sharing is off, so the link shows nothing.')}</p>
          <div className="ev-actions">
            <button type="button" className="ev-primary" disabled={!publishing} onClick={() => setView('live')}>{t('Show published Medical ID')}</button>
            <button type="button" className="ev-secondary" onClick={() => go(13)}>{t('Manage visibility')}</button>
          </div>
        </div>
        <div className="ev-card ev-private" aria-labelledby={ids + 'private'}>
          <h2 id={ids + 'private'}>{t('Kept private')}</h2>
          <p className="ev-card-note">{t(showingLive ? 'Not shown in the published version.' : 'Not shown in the previewed version.')}</p>
          <ul>
            {privateFields.map(field => <li key={field}><Icon asset="settings-mobile-LucideLockKeyhole"/>{t(LABELS[field])}</li>)}
            <li><Icon asset="settings-mobile-LucideLockKeyhole"/>{t('AI assessment, its inputs and medical reports (never shared)')}</li>
          </ul>
        </div>
      </div>
    </div>{feedback}</>;
  } else {
    body = <>{summaryCard}<div className="ev-manage-layout">
      <div className="ev-manage-main">
        <div className="ev-card ev-fields" aria-labelledby={ids + 'fields'}>
          <h2 id={ids + 'fields'}>{t('Shared information')}</h2>
          <ul>
            {FIELDS.map(([field, label]) => {
              const [ink, path] = sharingIcons[field];
              const on = draft.includes(field) && shareable(field);
              const reason = mapped.issues[field] ? reasonText(mapped.issues[field]) : (mapped.emergency[field] === undefined ? emptyReason(field, state.answers) : '');
              return <li key={field}>
                <button type="button" role="switch" className="ev-switch-row" aria-checked={on}
                  aria-labelledby={ids + field} aria-disabled={reason || busy ? true : undefined}
                  aria-describedby={reason ? ids + field + 'why' : undefined} onClick={() => toggle(field)}>
                  <span className="ev-tile" style={{ '--ink': ink }} aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
                  </span>
                  <span className="ev-label" id={ids + field}>{t(label)}</span>
                  <span className={'ev-chip' + (on ? ' ev-chip--on' : '')} aria-hidden="true">{t(on ? 'On' : 'Off')}</span>
                  <span className="ev-track" aria-hidden="true"><span/></span>
                </button>
                {reason && <p className="ev-reason" id={ids + field + 'why'}>{reason}</p>}
              </li>;
            })}
          </ul>
          <p className="ev-footnote"><Icon asset="settings-mobile-LucideLockKeyhole"/>{t('AI assessment results, their inputs and your original reports always stay private.')}</p>
        </div>
        <div className="ev-card ev-consent">
          <label className="ev-check">
            <input type="checkbox" checked={consent} disabled={Boolean(busy)} aria-describedby={ids + 'bearer'}
              onChange={event => { setConsent(event.target.checked); setMessage(''); }}/>
            <span>{t('I agree that anyone who opens my emergency link can see the information I turn on.')}</span>
          </label>
          <p id={ids + 'bearer'}>{t('Your link works like a key: anyone who has it, for example by tapping your NFC tag, can open it without signing in. Stop sharing turns it off immediately.')}</p>
        </div>
        <div className="ev-actions ev-main-actions">
          <button type="button" className={'ev-primary ev-save' + (busy === 'save' ? ' is-busy' : '')} disabled={!canSave}
            aria-describedby={ids + 'savehint'} onClick={save}>
            {busy === 'save' && <span className="ev-spinner" aria-hidden="true"/>}
            {t(busy === 'save' ? 'Saving…' : 'Save Changes')}</button>
          <button type="button" className="ev-secondary" onClick={() => go(14)}>
            <Icon asset="home-mobile-LucideEye"/>{t('Preview Emergency Profile')}</button>
        </div>
        <p className="ev-hint" id={ids + 'savehint'}>{busy ? '' : !consent ? t('Tick the agreement to save.')
          : !enabled.length ? t(publishing ? 'Turn on at least one field with information, or use Stop sharing.' : 'Turn on at least one field with information.') : ''}</p>
        {feedback}
      </div>
      {preview}
    </div></>;
  }

  return <MotionConfig reducedMotion="user"><main className="dashboard patient-pages ev-page">
    <DashboardNav active="NFC & Emergency" move={go}/>
    <div className="ev-content">
      <div className="ev-topnav">
        <button type="button" className="ev-back" onClick={back}><Icon asset="settings-mobile-LucideArrowLeft"/>{t('Back')}</button>
        <span className="desktop ev-crumb">{t('NFC & Emergency')}</span><span className="mobile ev-crumb">{t('NFC')}</span>
      </div>
      <header className="ev-heading"><h1>{t(title)}</h1><p>{t(subtitle)}</p></header>
      {body}
      <ConfirmDialog open={confirming} title={t('Stop sharing?')} returnFocus={stopButton} locked={Boolean(busy)}
        onCancel={() => { if (!busy) setConfirming(false); }}
        actions={<>
          <button type="button" className="ev-secondary" data-autofocus disabled={busy === 'stop'}
            onClick={() => setConfirming(false)}>{t('Cancel')}</button>
          <button type="button" className="ev-danger ev-danger--solid" disabled={busy === 'stop'} onClick={stopSharing}>
            {t(busy === 'stop' ? 'Stopping…' : 'Stop sharing')}</button>
        </>}>
        {slow && !stalled && busy === 'stop' && <p role="status">{t('Still stopping sharing… we’ll confirm when it finishes.')}</p>}
        <p>{t('Your emergency link stops working immediately, and every field is turned off. Responders will no longer see your information.')}</p>
        {stalled && busy === 'stop' && recovery}
      </ConfirmDialog>
      <ConfirmDialog open={leaving !== null} title={t(busy ? 'Leave while saving?' : 'Leave without saving?')}
        returnFocus={leaveOrigin} onCancel={() => setLeaving(null)}
        actions={<>
          <button type="button" className="ev-secondary" data-autofocus onClick={() => setLeaving(null)}>{t('Stay on this page')}</button>
          <button type="button" className="ev-primary" onClick={() => { const next = leaving; setLeaving(null); move(next); }}>{t('Leave')}</button>
        </>}>
        <p>{t(busy ? 'Your change is still being saved. It will finish in the background, but you will not see the confirmation here. Come back to check your sharing status.'
          : 'Your visibility changes are not saved. Nothing changes on your emergency link until you save.')}</p>
      </ConfirmDialog>
    </div>
  </main></MotionConfig>;
}
