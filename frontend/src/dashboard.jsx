import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { readProfile } from './patient-data';
import './dashboard.css';

const navItems = [
  ['Home', 'Home', 'House', 'LucideHouse', 9],
  ['AI Assessment', 'AI', 'Heart', 'LucideHeartPulse1', '/assessment'],
  ['Medical Profile', 'Profile', 'UserRound', 'LucideUserRound', 12],
  ['NFC & Emergency', 'NFC', 'Nfc', 'LucideNfc1', 15],
  ['Settings', 'Settings', 'Settings', 'LucideSettings', 11],
];

const shortcutIcons = {
  'Blood Type': ['Droplet', 'LucideDroplet'],
  Allergies: ['ShieldAlert', 'LucideShieldAlert'],
  Medications: ['Pill', 'LucidePill'],
  'Emergency Contacts': ['Users', 'LucideUsersRound'],
};

const src = (name, mobile = false) => appPath('/design/home-' + (mobile ? 'mobile-' : '') + name);
function Art({ name, mobileName, extension = 'svg', className }) {
  return <picture className={className}>
    {mobileName && <source media="(max-width: 720px)" srcSet={src(mobileName, true) + '.svg'}/>}
    <img src={src(name) + '.' + extension} alt=""/>
  </picture>;
}

export function DashboardNav({ active, move }) {
  const renderItem = ([label, shortLabel, icon, phoneIcon, destination]) => {
    const content = <><Art name={icon} mobileName={phoneIcon}/><span>{label}</span><small>{shortLabel}</small></>;
    const current = label === active ? 'page' : undefined;
    return typeof destination === 'string'
      ? <a key={label} href={appPath(destination)}>{content}</a>
      : <button key={label} type="button" aria-current={current}
          onClick={() => move(destination)}>{content}</button>;
  };
  return <aside className="dashboard-nav">
    <div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div>
    <div className="dashboard-sidebar-waves" aria-hidden="true">
      <Art name="Vector"/><Art name="Vector1"/>
    </div>
    <nav className="dashboard-nav-desktop" aria-label="MedLink">{navItems.map(renderItem)}</nav>
    <nav className="dashboard-nav-mobile" aria-label="MedLink">
      {[navItems[0], navItems[2], navItems[1], navItems[3], navItems[4]].map(renderItem)}
    </nav>
  </aside>;
}

export function Dashboard({ uid, name, shortcuts, latest, completeness, move, signOut, onRemoveAssessment }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [removing, setRemoving] = useState(false);
  const search = useRef(null);
  // Private sharing state only (not a public read): never claims a card is linked or the link works.
  const [link, setLink] = useState(pagesPreview ? 'preview' : 'checking');
  useEffect(() => {
    if (pagesPreview) return undefined;
    let active = true;
    readProfile(uid).then(data => { if (active) setLink(data?.sharing?.consent && data.sharing.token ? 'on' : 'off'); })
      .catch(() => { if (active) setLink('unknown'); });
    return () => { active = false; };
  }, [uid]);
  const reduceMotion = useReducedMotion();
  const linkText = { on: 'Sharing on', off: 'Sharing off', checking: 'Checking sharing…',
    unknown: 'Sharing status unavailable', preview: 'Preview only' }[link];
  const normalized = query.trim().toLowerCase();
  const matches = shortcuts.filter(([label]) => label.toLowerCase().includes(normalized));
  const cards = normalized ? matches : shortcuts.slice(0, 4);
  const fullName = name?.trim() || 'Patient';
  const firstName = fullName.split(/\s+/)[0];
  const initials = fullName.split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join('');
  const blood = shortcuts[0][1];

  useEffect(() => {
    function focusSearch(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && search.current?.offsetWidth) {
        event.preventDefault();
        search.current.focus();
      }
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  async function removeAssessment() {
    setRemoving(true);
    try { await onRemoveAssessment(); setStatus('Saved assessment removed.'); }
    catch { setStatus('Could not remove the assessment. Try again.'); }
    finally { setRemoving(false); }
  }

  return <main className="dashboard">
    <DashboardNav active="Home" move={move}/>
    <div className="dashboard-content">
      <div className="dashboard-mobile-header"><div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div>Home</div>
      <header className="dashboard-toolbar">
        <label className="dashboard-search"><Art name="Search"/>
          <input ref={search} type="search" placeholder="Search for anything..." aria-label="Search" value={query} onChange={event => setQuery(event.target.value)}/>
          <kbd>⌘ K</kbd>
        </label>
        <div className="dashboard-account-actions">
          <details className="dashboard-notifications">
            <summary aria-label="Notifications"><Art name="PrototypeHomeNotifications"/></summary>
            <p>No notifications.</p>
          </details>
        <details className="dashboard-account">
          <summary><span className="dashboard-avatar">{initials}</span>{fullName}<Art name="ChevronDown"/></summary>
          <div><button type="button" onClick={() => move(11)}>Settings</button><button type="button" onClick={signOut}>Log out</button></div>
        </details>
        </div>
      </header>
      <header className="dashboard-greeting">
        <h1>Good morning, {firstName}<Art name="MdiHandWave"/></h1>
        <p><span>Your health, always connected.</span><span>Your MedLink overview</span></p>
      </header>
      <div className="dashboard-hero">
        <section className="dashboard-assessment">
          <Art name="BackgroundWave" className="assessment-wave"/>
          <Art name="AnatomyIllustration" extension="png" className="assessment-figure"/>
          <div className="assessment-hero-copy">
            <h2><Art name="Heart" mobileName="LucideHeartPulse"/>Latest assessment</h2>
            <div className="assessment-badge"><span>AI assessment</span>
              <strong><Art name="StatusDot"/>{latest ? 'Research result saved' : 'Not assessed yet'}</strong>
            </div>
            <p className="assessment-mobile-state">{latest ? 'Research result saved' : 'Information needed'}</p>
            <p>{latest ? (latest.disease_pattern ? 'Research result: disease-present pattern' : 'Research result: disease-absent pattern') : 'Add the clinical values needed for assessment.'}</p>
            {latest && <p>Informational assessment only. This is not a diagnosis.</p>}
            <a className="dashboard-cta" href={appPath('/assessment')}>Continue assessment <Art name="ArrowRight"/></a>
            {latest && <button className="dashboard-cta" disabled={removing} type="button" onClick={removeAssessment}>Remove saved assessment</button>}
          </div>
        </section>
        <section className="dashboard-emergency">
          <Art name="NfcTagArtwork" extension="png" className="emergency-art"/>
          <p className="emergency-connection"><Art name="Nfc1"/>
            <motion.span key={link} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>{linkText}</motion.span></p>
          <h2><Art name="Nfc" mobileName="LucideNfc"/>Emergency Medical ID</h2>
          <p>Review what your NFC tag opens.</p>
          <div className="emergency-footer">
            <div className="emergency-patient"><span className="dashboard-avatar">{initials}</span><div>{fullName}<small>{blood}</small></div></div>
            <div className="emergency-actions">
              <button type="button" onClick={() => move(14)}><Art name="Nfc" mobileName="LucideEye"/>Preview Emergency Profile</button>
              <button type="button" onClick={() => move(15)}>Manage NFC Tag</button>
            </div>
          </div>
        </section>
      </div>
      <p className="dashboard-feedback" role="status">{status}</p>
      <section className="dashboard-quick">
        <h2><span className="desktop">Quick Access</span><span className="mobile">Quick access</span></h2>
        <div className="dashboard-shortcuts">
          {cards.map(([label, value, target]) => {
            const icons = shortcutIcons[label];
            return <button key={label} type="button" className={target === 2 ? 'blood-card' : ''} onClick={() => move(target)}>
              {icons && <Art name={icons[0]} mobileName={icons[1]}/>}
              <span>{label}{value !== '' && <strong data-text={String(value).length > 4 || undefined}>{value}</strong>}</span>
              <Art className="shortcut-arrow" name={target === 2 ? 'ChevronRight1' : 'ChevronRight'} mobileName="LucideChevronRight"/>
            </button>;
          })}
          {!cards.length && <p>No matching sections.</p>}
          {!normalized && <button className="dashboard-completion" type="button" onClick={() => move(12)}>
            <Art name="Layers"/><span>Profile Completion <span>{completeness}%</span><progress max={100} value={completeness} aria-label="Profile completion"/><strong>Review medical profile</strong></span><Art name="ChevronRight2"/>
          </button>}
        </div>
        {!normalized && <div className="dashboard-utility"><button type="button" onClick={() => move(10)}>Medical Reports</button></div>}
      </section>
    </div>
  </main>;
}
