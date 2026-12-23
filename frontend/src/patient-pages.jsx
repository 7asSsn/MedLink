import { canDeleteDemo, deleteDemo } from './delete-demo';
import React, { useState } from 'react';
import { appPath } from './paths';
import { DashboardHeader, DashboardNav, percent } from './dashboard';
import { Avatar, EditPhotoButton, usePhotoEditor } from './profile-photo';
import { bloodLabel, conditionsSummary, LISTED_CONDITIONS } from './conditions';
import { getLanguage, setLanguage, t as translate, useLanguage, useT } from './i18n';
import { setTheme, useTheme } from './theme';
import './patient-pages.css';
import './profile-overview.css';

const sections = [
  ['Blood Type', 'Your blood group and Rh factor (e.g., O+, A−).', '', 'Droplet', 'blood'],
  ['Allergies', 'Known allergies and their reactions (e.g., antibiotics, food).', 'Review your allergies', 'ShieldAlert', 3],
  ['Emergency Contacts', 'People to contact in case of an emergency.', 'People to contact', 'UsersRound', 1],
  ['Personal Information', 'Your name, gender and address.', 'Name and contact details', 'UserRound', 0],
  ['Chronic Conditions', 'Long-term health conditions (e.g., diabetes, hypertension).', 'Review your health conditions', 'HeartPulse', 'conditions'],
  ['Medications', 'Your current medications and dosage (e.g., name, dose, frequency).', 'Names, dose and schedule', 'Pill', 4],
  // Setup steps 6 and 7 stay editable after setup (audit F-01); the note is the one responders may see.
  ['Surgical History', 'Past operations or procedures, if any.', 'Past operations', 'assessment-imgLucideHeartPulse1', 6],
  ['Note for Responders', 'A short note responders see if you share it, such as where you keep medication.', 'Optional note for responders', 'assessment-imgLucideFileText', 7],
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
  'Surgical History': values => values.surgery === 'No' ? 'None known' : values.surgery === 'Yes' ? 'Surgery recorded' : 'Not recorded',
  'Note for Responders': values => values.note?.trim() ? 'Note added' : 'Not recorded',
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

export function ProfileOverview({ uid, signOut, onPhotoChange, values, completeness, move }) {
  const t = useT();
  const [query, setQuery] = useState('');
  const contacts = [values.contact, values.secondary && values.secondName].filter(Boolean);
  const matching = sections.filter(([name]) => [name, t(name)].some(label =>
    label.toLowerCase().includes(query.trim().toLowerCase())));
  const summary = name => {
    if (name === 'Personal Information') return values.name || t('Not recorded');
    if (name === 'Emergency Contacts') return contacts.length ? t(contacts.length === 1 ? '1 contact' : '2 contacts') : t('Not recorded');
    return displaySummary(summaries[name](values));
  };
  return <main className="dashboard profile-overview" style={{'--profile-banner': `url("${appPath('/design/profile-BannerArtwork.png')}")`}}>
    <DashboardNav active="Medical Profile" move={move}/>
    <div className="dashboard-content">
      <DashboardHeader {...{uid, signOut, onPhotoChange, move, query, setQuery}} title="Medical Profile"
        fullName={values.name?.trim() || t('Patient')} photo={values.photo}/>
      <div className="profile-sheet">
        <div className="profile-heading">
          <div><h1>{t('Medical Profile')}</h1><p>{t('Review your details and choose what to share.')}</p></div>
          <section className="profile-meter">
            <h2>{t('Profile completion')}</h2><strong>{percent(completeness)}</strong>
            <progress max={100} value={completeness} aria-label={t('Profile completeness')}/>
          </section>
        </div>
        <div className="profile-sections">
          {matching.map(([name, explanation, mobileCopy, icon, destination]) =>
            <button type="button" key={name} data-icon={icon} onClick={() => move(destination)}>
              <span className="profile-section-icon"><Icon asset={icon.includes('-') ? icon : 'home-mobile-Lucide' + icon}/></span>
              <strong>{t(name)}</strong>
              <span className="profile-edit-glyph" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 4H7a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-5"/>
                  <path d="m9 15 1-4 8-8a2.12 2.12 0 0 1 3 3l-8 8-4 1Zm7.5-10.5 3 3"/>
                </svg>
              </span>
              <bdi className="profile-reading">{summary(name)}</bdi>
              <small>{name === 'Emergency Contacts' && contacts.length ? contacts.map((v,i) => <bdi key={i}>{i ? ' · ' : ''}{v}</bdi>) : t(mobileCopy || explanation)}</small>
          </button>)}
        {!matching.length && <p>{t('No matching sections.')}</p>}
      </div>
        <div className="profile-action profile-visibility">
          <Icon asset="profile-mobile-LucideShieldCheck"/>
          <span><strong>{t('Your Emergency Profile')}</strong><small>{t('Control which medical information is shared when your NFC tag is scanned in an emergency.')}</small></span>
          <button type="button" onClick={() => move(13)}>{t('Manage Visibility')}<Icon asset="home-mobile-LucideChevronRight"/></button>
        </div>
        <button className="profile-action" type="button" onClick={() => move(10)}>
          <Icon asset="assessment-imgLucideFileText"/>
          <span><strong>{t('Medical Reports')}</strong><small>{t('View & manage')}</small></span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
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

function DeleteDemo({ uid }) {
  const t = useT();
  const [state, setState] = useState('closed');
  const busy = state === 'busy';
  async function remove(event) {
    event.preventDefault();
    const input = event.currentTarget.elements.password;
    const password = input.value;
    input.value = '';
    setState('busy');
    try {
      await deleteDemo(uid, password);
      location.replace(appPath('/login'));
    } catch { setState('error'); }
  }
  return <SettingsRow title="Delete demo account" description="Revokes the link and permanently removes your profile, files and login. A revoked card identifier stays blocked.">
    {state === 'closed' ? <button className="settings-action" onClick={() => setState('confirm')}>{t('Delete demo account')}</button> :
      <form onSubmit={remove}>
        <label className="workflow-field">{t('Current password')}<input name="password" type="password" autoComplete="current-password" required disabled={busy}/></label>
        <button className="settings-action" type="submit" disabled={busy}>{t(busy ? 'Deleting…' : 'Permanently delete')}</button>
        <button className="settings-action" type="button" disabled={busy} onClick={() => setState('closed')}>{t('Cancel')}</button>
        {state === 'error' && <p role="alert">{t('Deletion incomplete. Some data may already be removed. Check your password and retry.')}</p>}
      </form>}
  </SettingsRow>;
}

export function AccountSettings({ user, name, photo, onPhotoChange, move, signOut, onSave }) {
  const t = useT();
  const language = useLanguage();
  const theme = useTheme();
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
            onClick={() => { setTab(label); setStatus(''); }}><Icon asset={'settings-mobile-Lucide' + asset}/><span>{t(label)}</span></button>)}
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
            {canDeleteDemo && <DeleteDemo uid={user.uid}/>}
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
            {/* Same saved theme as the sidebar switch; on phones this is the only theme control (owner, 2026-12-14). */}
            <SettingsRow title="Appearance" description="Choose light or dark. Your choice is saved on this device.">
              <div className="settings-language settings-theme" role="group" aria-label={t('Appearance')}>
                <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>{t('Light')}</button>
                <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>{t('Dark')}</button>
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
