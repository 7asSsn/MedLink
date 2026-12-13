import React, { useState } from 'react';
import { appPath } from './paths';
import { DashboardNav, percent } from './dashboard';
import { Avatar, EditPhotoButton, usePhotoEditor } from './profile-photo';
import { bloodLabel, conditionsSummary, LISTED_CONDITIONS } from './conditions';
import { getLanguage, setLanguage, t as translate, useLanguage, useT } from './i18n';
import './patient-pages.css';

const sections = [
  ['Personal Information', 'Your name, gender and address.', 'Name and contact details', 'UserRound', 0],
  ['Blood Type', 'Your blood group and Rh factor (e.g., O+, A−).', '', 'Droplet', 2],
  ['Allergies', 'Known allergies and their reactions (e.g., antibiotics, food).', 'Review your allergies', 'ShieldAlert', 3],
  ['Chronic Conditions', 'Long-term health conditions (e.g., diabetes, hypertension).', 'Review your health conditions', 'HeartPulse', 2],
  ['Medications', 'Your current medications and dosage (e.g., name, dose, frequency).', 'Names, dose and schedule', 'Pill', 4],
  ['Emergency Contacts', 'People to contact in case of an emergency.', 'People to contact', 'UsersRound', 1],
];

const tabs = [
  ['My Account', 'UserRound'],
  ['Security', 'LockKeyhole'],
  ['Privacy & Access', 'ShieldCheck'],
  ['Preferences', 'Settings'],
];

const entriesSummary = (answer, items, one, many) => answer === 'No' ? 'None known'
  : answer === 'Yes' && items?.length ? `${items.length} ${items.length === 1 ? one : many} recorded` : 'Not recorded';
const summaries = {
  'Blood Type': values => bloodLabel(values.blood),
  'Chronic Conditions': conditionsSummary,
  Allergies: values => entriesSummary(values.allergiesAnswer, values.allergies, 'allergy', 'allergies'),
  Medications: values => entriesSummary(values.medicationsAnswer, values.medications, 'medication', 'medications'),
};

function Icon({ asset }) {
  return <img src={appPath('/design/' + asset + '.svg')} alt=""/>;
}

// Summaries are built in English by shared helpers; translate the display text only (stored values stay English).
function displaySummary(text) {
  if (typeof text !== 'string') return text;
  const countMatch = text.match(/^(\d+) (allergy|allergies|medication|medications) recorded$/);
  if (countMatch) return translate(`{count} ${countMatch[2]} recorded`, { count: new Intl.NumberFormat(getLanguage() === 'ar' ? 'ar-EG' : 'en').format(Number(countMatch[1])) });
  if (!/[a-z]{3}/i.test(text)) return text; // blood types stay as entered
  const names = text.split(', ');
  if (names.every(name => LISTED_CONDITIONS.includes(name))) return names.map(name => translate(name)).join(getLanguage() === 'ar' ? '، ' : ', ');
  return translate(text);
}

export function ProfileOverview({ values, completeness, move }) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const matching = sections.filter(([name]) => name.toLowerCase().includes(query.trim().toLowerCase()) || t(name).includes(query.trim()));
  return <main className="dashboard patient-pages profile-overview">
    <DashboardNav active="Medical Profile" move={move}/>
    <div className="patient-page-content">
      <div className="patient-mobile-bar"><span><Icon asset="home-mobile-MedLinkBrandMark"/>MedLink</span>{t('Profile')}</div>
      <div className="profile-toolbar">
        <label><Icon asset="profile-LucideSearch"/><input type="search" aria-label={t('Search medical profile')} placeholder={t('Search for health information or settings...')} value={query} onChange={e => setQuery(e.target.value)}/></label>
        <details><summary aria-label={t('Notifications')}><Icon asset="profile-NotificationsEmpty"/></summary><p>{t('No notifications.')}</p></details>
        <strong><bdi>{values.name}</bdi></strong>
      </div>
      <header className="profile-hero" style={{ '--profile-banner': `url("${appPath('/design/profile-BannerArtwork.png')}")` }}>
        <div className="profile-hero-icon"><Icon asset="home-mobile-LucideUserRound"/></div>
        <div><h1>{t('Medical Profile')}</h1><p><span className="desktop">{t('Manage your medical information, all in one place.')}</span><span className="mobile">{t('Manage your saved medical information.')}</span></p></div>
      </header>
      <section className="profile-progress">
        <div><h2>{t('Profile Completeness')}</h2><p>{t('Keep your medical profile up to date for better emergency care.')}</p></div>
        <strong>{percent(completeness)}<span> {t('complete')}</span></strong>
        <progress max={100} value={completeness} aria-label={t('Profile completeness')}/>
      </section>
      <div className="profile-sections">
        {matching.map(([name, explanation, mobileCopy, icon, destination]) =>
          <button type="button" key={name} data-icon={icon} onClick={() => move(destination)}>
            <span className="profile-section-icon"><Icon asset={icon === 'UserRound' ? 'home-mobile-LucideUserRound' : 'home-mobile-Lucide' + icon}/></span>
            <span className="profile-section-text"><strong>{t(name)}</strong>
              <small className="desktop">{t(explanation)}</small>
              {summaries[name] && (text => <em className="profile-section-value" data-empty={text === 'Not recorded' || undefined}><bdi>{displaySummary(text)}</bdi></em>)(summaries[name](values))}
              {!summaries[name] && <small className="mobile">{t(mobileCopy)}</small>}
            </span>
            <span className="profile-edit-glyph" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m3 10-.8 3.8L6 13l7-7a1.4 1.4 0 0 0 0-2L12 3a1.4 1.4 0 0 0-2 0zM9 4l3 3"/></svg>
            </span>
          </button>)}
        {!matching.length && <p>{t('No matching sections.')}</p>}
      </div>
      <div className="profile-visibility">
        <Icon asset="profile-mobile-LucideShieldCheck"/>
        <span><strong>{t('Your Emergency Profile')}</strong><small>{t('Control which medical information is shared when your NFC tag is scanned in an emergency.')}</small></span>
        <button type="button" onClick={() => move(13)}>
          <strong>{t('Manage Visibility')}</strong><small>{t('Choose what is shared')}</small><Icon asset="home-mobile-LucideChevronRight"/>
        </button>
      </div>
      <button className="profile-reports" type="button" onClick={() => move(10)}>{t('Medical Reports')} · {t('View & manage')}</button>
      <p role="status">{t(status)}</p>
    </div>
  </main>;
}

function SettingsRow({ title, description, children }) {
  const t = useT();
  return <div className="settings-row">
    <div className="settings-row-text"><strong>{t(title)}</strong><p>{t(description)}</p></div>
    {children}
  </div>;
}

export function AccountSettings({ user, name, photo, onPhotoChange, move, signOut, onSave }) {
  const t = useT();
  const language = useLanguage();
  const [tab, setTab] = useState('My Account');
  const [draft, setDraft] = useState(name ?? '');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const display = name || user.displayName || 'Patient';
  const initials = display.split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join('');

  const editor = usePhotoEditor({ uid: user.uid, photo, initials, onChange: onPhotoChange });

  async function save(event) {
    event.preventDefault();
    const fullName = draft.trim();
    if (!fullName) { setStatus('Enter your full name.'); return; }
    setStatus('');
    setBusy(true);
    try { await onSave(fullName); }
    catch { setStatus('Could not save your changes. Try again.'); }
    finally { setBusy(false); }
  }

  return <main className="dashboard patient-pages settings-page">
    <DashboardNav active="Settings" move={move}/>
    <div className="patient-page-content">
      <div className="patient-mobile-bar"><button type="button" onClick={() => move(9)}><Icon asset="settings-mobile-LucideArrowLeft"/>{t('Back')}</button>{t('Settings')}</div>
      <div className="settings-toolbar"><span>{t('Patient workspace / Settings')}</span><strong><bdi>{display}</bdi></strong></div>
      <header className="settings-hero"><h1><Icon asset="settings-LucideSettings"/>{t('Settings')}</h1><p>{t('Manage your account, security and emergency sharing.')}</p></header>
      <h1 className="mobile settings-mobile-title">{t(tab)}</h1>
      {tab === 'My Account' && <p className="mobile settings-mobile-description">{t('Manage your sign-in information.')}</p>}
      <div className="settings-layout">
        <nav aria-label={t('Settings')} className="settings-tabs">
          <p>{t('Settings')}</p>
          {tabs.map(([label, asset]) => <button type="button" key={label} aria-current={label === tab ? 'page' : undefined}
            onClick={() => { setTab(label); setStatus(''); }}><Icon asset={'settings-mobile-Lucide' + asset}/><span>{t(label)}</span><Icon asset="settings-mobile-LucideChevronRight"/></button>)}
        </nav>
        {tab === 'My Account' ? <form className="settings-content" onSubmit={save}>
          <div className="settings-fields">
            <header><h2>{t('My Account')}</h2><p>{t('Manage the information associated with your MedLink account.')}</p></header>
            <div className="settings-account"><Avatar uid={user.uid} photo={photo} initials={initials} className="settings-initials"/>
              <div><strong className="desktop"><bdi>{display}</bdi></strong><strong className="mobile">{t('Patient account')}</strong>
                <p className="desktop">{t('Patient account')}</p><p className="mobile"><bdi>{display}</bdi></p></div>
              <EditPhotoButton editor={editor} className="photo-edit-button settings-photo-button">{t('Edit photo')}</EditPhotoButton>
            </div>
            <div className="settings-inputs">
              <label className="workflow-field">{t('Full name')}<input required value={draft} onChange={e => setDraft(e.target.value)}/></label>
              <label className="workflow-field">{t('Email address')}<input type="email" dir="ltr" readOnly value={user.email ?? ''}/></label>
            </div>
            <SettingsRow title="Medical Profile" description="Medical details are managed in your Medical Profile.">
              <button type="button" className="settings-action" onClick={() => move(12)}>{t('Open Medical Profile')}</button>
            </SettingsRow>
          </div>
          <div className="settings-controls"><button type="button" className="desktop" onClick={() => move(9)}>{t('Cancel')}</button><button type="submit" disabled={busy}>{t('Save changes')}</button></div>
          <p role="status">{t(status)}</p>
        </form> : <div className="settings-content settings-other">
          <h2>{t(tab)}</h2>
          {tab === 'Security' && <>
            <SettingsRow title="Reset password" description="We'll email you a secure link to set a new password.">
              <a className="settings-action" href={appPath('/forgot-password')}>{t('Reset password')}</a>
            </SettingsRow>
            <SettingsRow title="Log out" description="Sign out of MedLink on this device.">
              <button type="button" className="settings-action" onClick={signOut}>{t('Log out')}</button>
            </SettingsRow>
          </>}
          {tab === 'Privacy & Access' && <SettingsRow title="Emergency visibility" description="Choose which medical information is shared when your NFC tag is scanned in an emergency.">
            <button type="button" className="settings-action" onClick={() => move(13)}>{t('Manage emergency visibility')}</button>
          </SettingsRow>}
          {tab === 'Preferences' && <>
            <SettingsRow title="Language" description="Choose the language used across MedLink. Medical values you saved are not changed.">
              <div className="settings-language" role="group" aria-label={t('Language')}>
                <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
                <button type="button" lang="ar" aria-pressed={language === 'ar'} onClick={() => setLanguage('ar')}>العربية</button>
              </div>
            </SettingsRow>
            <SettingsRow title="Notifications" description="There are no preferences to set yet. Notification options are not available in this release."/>
          </>}
        </div>}
      </div>
    </div>
    {editor.dialogs}
  </main>;
}
