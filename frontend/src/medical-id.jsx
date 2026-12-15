// Public Emergency Medical ID (Phase 3): anonymous, read-only responder page at /e/#<token>.
// Lightweight on purpose: no account, assessment, OCR or PDF code is loaded for this route.
// The token stays in the URL fragment. It is never logged, rendered, stored or sent to analytics.
import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { pagesPreview } from './auth';
import { readEmergencyProfile } from './emergency-data';
import { appPath } from './paths';
import { text } from './medical-id-text';
import './medical-id.css';

// Only well-formed international numbers become tel: links; anything else is shown as text (audit 2026-12-14).
const dialable = phone => typeof phone === 'string' && /^\+[1-9]\d{6,14}$/.test(phone);

const LOAD_TIMEOUT_MS = 8000;
const severityRank = { Severe: 0, Moderate: 1, Mild: 2 };

function setMeta(name, content) {
  const meta = document.head.querySelector(`meta[name="${name}"]`) ?? document.head.appendChild(
    Object.assign(document.createElement('meta'), { name }));
  meta.content = content;
}
// The fragment is never sent in a Referer header; this also keeps the path from leaking onward.
setMeta('referrer', 'strict-origin');
setMeta('robots', 'noindex, nofollow, noarchive');

// Same preference key as the rest of MedLink, but read here directly: this route must not load the app's dictionaries.
const languageKey = 'medlink-language';
const initialLanguage = () => {
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'ar' || requested === 'en') { try { localStorage.setItem(languageKey, requested); } catch { /* optional */ } return requested; }
  try { return localStorage.getItem(languageKey) === 'ar' ? 'ar' : 'en'; } catch { return 'en'; }
};
const slotValues = group => Object.entries(group ?? {}).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([, value]) => value);

function withTimeout(request) {
  let timer;
  return Promise.race([
    request,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT_MS); }),
  ]).finally(() => clearTimeout(timer));
}

const paths = {
  blood: <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>,
  allergy: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4M12 16h.01"/></>,
  condition: <><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></>,
  pill: <><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>,
  note: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></>,
};
const Icon = ({ name }) => <svg className="mid-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;

function Header({ t, onLanguage }) {
  return <header className="mid-header">
    <div className="mid-header-row">
      <div className="mid-brand"><img src={appPath('/design/home-MedLinkBrandMark.svg')} alt="" width="40" height="40"/>
        <span><strong>{t.brand}</strong><small>{t.tagline}</small></span></div>
      <button type="button" className="mid-lang" lang={t.switchLang} onClick={onLanguage}>{t.switchTo}</button>
    </div>
    <h1 className="mid-pill"><Icon name="allergy"/>{t.pill}</h1>
  </header>;
}

function Shell({ t, state, onLanguage, children }) {
  return <div className="mid-page" data-state={state}>
    <main className="mid-main">
      <Header t={t} onLanguage={onLanguage}/>
      {children}
    </main>
  </div>;
}

function Section({ icon, title, tone, className = '', children, id }) {
  return <section className={`mid-card ${tone ? 'mid-card--' + tone : ''} ${className}`} aria-labelledby={id}>
    <h2 id={id} className="mid-card-title"><Icon name={icon}/>{title}</h2>
    {children}
  </section>;
}

function Profile({ profile, updatedAt, t }) {
  const allergies = slotValues(profile.allergies).sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  const conditions = slotValues(profile.conditions);
  const medications = slotValues(profile.medications);
  const contacts = slotValues(profile.contacts);
  const date = updatedAt && new Intl.DateTimeFormat(t.locale, { dateStyle: 'long' }).format(updatedAt);
  return <>
    <section className="mid-identity" aria-label={t.provided}>
      <h2 className={profile.fullName ? 'mid-name' : 'mid-name mid-name--unshared'}>{profile.fullName ? <bdi>{profile.fullName}</bdi> : t.nameNotShared}</h2>
      <p>{t.provided}</p>
    </section>

    {(profile.bloodType || allergies.length > 0) && <div className="mid-critical">
      {profile.bloodType && <section className="mid-card mid-blood" aria-labelledby="mid-blood">
        <h2 id="mid-blood" className="mid-card-title"><Icon name="blood"/>{t.bloodType}</h2>
        <p className="mid-blood-value">{profile.bloodType === 'Unknown' ? t.bloodUnknown : <bdi dir="ltr">{profile.bloodType}</bdi>}</p>
      </section>}
      {allergies.length > 0 && <Section id="mid-allergies" icon="allergy" title={t.allergies} tone="danger" className="mid-allergies">
        <ul className="mid-list">{allergies.map((allergy, i) => <li key={i}>
          <span className="mid-allergy-main"><strong><bdi>{allergy.name}</bdi></strong>
            {allergy.type && <small>{t.allergyType[allergy.type]}</small>}</span>
          <span className={`mid-severity mid-severity--${allergy.severity.toLowerCase()}`}>{t.severity[allergy.severity]}</span>
        </li>)}</ul>
      </Section>}
    </div>}

    {(conditions.length > 0 || medications.length > 0) && <div className="mid-summary">
      {conditions.length > 0 && <Section id="mid-conditions" icon="condition" title={t.conditions}>
        <ul className="mid-list mid-list--plain">{conditions.map((c, i) => <li key={i}>
          <strong>{c.name === 'Other' ? <bdi>{c.detail}</bdi> : t.condition[c.name]}</strong></li>)}</ul>
      </Section>}
      {medications.length > 0 && <Section id="mid-medications" icon="pill" title={t.medications}>
        <ul className="mid-list mid-list--plain">{medications.map((m, i) => <li key={i}>
          <strong><bdi>{m.name}</bdi></strong><span><bdi>{m.dose}</bdi> · <bdi>{m.schedule}</bdi></span></li>)}</ul>
      </Section>}
    </div>}

    {profile.responderNote && <Section id="mid-note" icon="note" title={t.note}>
      <p className="mid-note" dir="auto">{profile.responderNote}</p>
    </Section>}

    <section className="mid-card mid-contacts" aria-labelledby="mid-contacts">
      <h2 id="mid-contacts" className="mid-card-title"><Icon name="phone"/>{t.contacts}</h2>
      {contacts.length === 0 ? <p className="mid-muted">{t.noContacts}</p> : <ul className="mid-contact-list">
        {contacts.map((c, i) => {
          const relation = c.relationship === 'Other' ? c.relationshipOther : t.relation[c.relationship];
          return <li key={i}>
            <p className="mid-relation">{c.relationship === 'Other' ? <bdi>{relation}</bdi> : relation}</p>
            {dialable(c.phone) ? <a className="mid-call" href={`tel:${c.phone}`} aria-label={t.callLabel(c.name, relation, c.phone)}>
              <Icon name="phone"/><span className="mid-call-text"><strong>{t.call}{' '}<bdi>{c.name}</bdi></strong>
                <bdi dir="ltr" className="mid-phone">{c.phone}</bdi></span>
            </a> : <p className="mid-call mid-call-static"><span className="mid-call-text"><strong><bdi>{c.name}</bdi></strong>
                <bdi dir="ltr" className="mid-phone">{c.phone}</bdi></span></p>}
          </li>;
        })}
      </ul>}
    </section>

    <aside className="mid-notice" aria-labelledby="mid-notice">
      <h2 id="mid-notice" className="mid-card-title"><Icon name="info"/>{t.noticeTitle}</h2>
      <p>{t.notice}</p>
    </aside>
    <footer className="mid-footer"><p>{t.footer}</p>{date && <p>{t.updated(date)}</p>}</footer>
  </>;
}

function Skeleton({ t }) {
  return <div className="mid-loading" role="status" aria-live="polite">
    <span className="mid-visually-hidden">{t.loading}</span>
    <div className="mid-skel mid-skel--identity"/><div className="mid-skel mid-skel--critical"/>
    <div className="mid-skel mid-skel--block"/><div className="mid-skel mid-skel--block"/>
  </div>;
}

function Message({ t, title, lead, body, role, action }) {
  return <section className="mid-card mid-message" role={role} aria-labelledby="mid-message">
    <h2 id="mid-message" className="mid-message-title">{title}</h2>
    {lead && <p className="mid-lead">{lead}</p>}
    <p className="mid-muted">{body}</p>
    {action}
  </section>;
}

function MedicalId() {
  const [language, setLanguage] = useState(initialLanguage);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: pagesPreview ? 'preview' : 'loading' });
  const t = text[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = t.title;
  }, [language, t]);

  useEffect(() => {
    if (pagesPreview) return undefined;
    let current = true;
    setState({ status: 'loading' });
    withTimeout(readEmergencyProfile(location.hash.slice(1)))
      .then(result => current && setState(result ? { status: 'ready', ...result } : { status: 'unavailable' }))
      .catch(() => current && setState({ status: 'error' }));
    return () => { current = false; };
  }, [attempt]);

  // A different link opened in the same tab (the fragment changes without a reload) loads afresh.
  useEffect(() => {
    // Clear first so the previous person's profile is never visible while the new one loads.
    const reload = () => { setState({ status: 'loading' }); setAttempt(count => count + 1); };
    window.addEventListener('hashchange', reload);
    return () => window.removeEventListener('hashchange', reload);
  }, []);

  // Single mark for the NFR-01 check: navigation start to the first complete render of the outcome.
  useEffect(() => {
    if (state.status !== 'loading') performance.mark('medical-id-rendered');
  }, [state.status]);

  // Keeps the fragment: only the query string changes, and no navigation happens.
  const switchLanguage = useCallback(() => {
    const next = language === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem(languageKey, next); } catch { /* preference is optional */ }
    const url = new URL(location.href);
    if (next === 'ar') url.searchParams.set('lang', 'ar'); else url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
    setLanguage(next);
  }, [language]);

  let body;
  if (state.status === 'loading') body = <Skeleton t={t}/>;
  else if (state.status === 'ready') body = <Profile profile={state.profile} updatedAt={state.updatedAt} t={t}/>;
  else if (state.status === 'error') body = <Message t={t} title={t.errorTitle} body={t.errorBody} role="alert"
    action={<button type="button" className="mid-retry" onClick={() => setAttempt(attempt + 1)}>{t.retry}</button>}/>;
  else if (state.status === 'preview') body = <Message t={t} title={t.previewTitle} body={t.previewBody} role="status"/>;
  else body = <Message t={t} title={t.unavailableTitle} lead={t.unavailableLead} body={t.unavailableBody} role="status"/>;
  return <Shell t={t} state={state.status} onLanguage={switchLanguage}>{body}</Shell>;
}

createRoot(document.getElementById('root')).render(<MedicalId/>);
