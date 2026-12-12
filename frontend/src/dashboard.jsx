import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { readProfile } from './patient-data';
import { readEmergencyProfile } from './emergency-data';
import { mapProfileToEmergency, sameValue } from './emergency-mapping';
import { Avatar, EditPhotoButton, usePhotoEditor } from './profile-photo';
import { AnimatedContent } from './ui/motion/animated-content';
import { DitherVeil, GradientAscii } from './ui/motion/canvas-effects';
import { FolderGlyph } from './ui/motion/reports-effects';
import { AnatomyTurntable, SloshGauge } from './ui/motion/misc-effects';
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

const turntableFrames = Array.from({ length: 48 }, (_, i) => appPath(`/design/anatomy-turntable/frame-${String(i).padStart(3, '0')}.png`));
const src = (name, mobile = false) => appPath('/design/home-' + (mobile ? 'mobile-' : '') + name);
function Art({ name, mobileName, extension = 'svg', className }) {
  return <picture className={className}>
    {mobileName && <source media="(max-width: 720px)" srcSet={src(mobileName, true) + '.svg'}/>}
    <img src={src(name) + '.' + extension} alt=""/>
  </picture>;
}

// Each screen mounts its own DashboardNav, so the previous indicator position lives at module level
// and the pill glides from it on the next screen (decorative only; aria-current stays on the item).
let lastIndicatorTop = null;
// Every screen mounts a fresh sidebar (Assessment is even a separate page load); the waves take their phase from the wall clock,
// so they resume where they were instead of restarting from zero.
const waveDelay = period => ({ animationDelay: `-${((Date.now() / 1000) % period).toFixed(3)}s` });

// Two horizontally periodic waves (period = half the SVG width) so a -50% translate loops seamlessly.
const wavePaths = [
  'M0 70C200 20 300 20 500 70S800 120 1000 70S1300 20 1500 70S1800 120 2000 70V302H0Z',
  'M0 96C250 140 250 140 500 96S750 52 1000 96S1250 140 1500 96S1750 52 2000 96V302H0Z',
];

function SidebarWaves() {
  return <div className="dashboard-sidebar-waves" aria-hidden="true">
    <svg className="sidebar-wave sidebar-wave-1" style={waveDelay(31)} viewBox="0 0 2000 300" preserveAspectRatio="none" focusable="false">
      <defs><linearGradient id="sidebar-wave-fill" x1="0" y1="1" x2="1" y2="0">
        <stop stopColor="#BDDCF6" stopOpacity=".62"/><stop offset="1" stopColor="#C7E2FA" stopOpacity=".25"/>
      </linearGradient></defs>
      <path d={wavePaths[0]} fill="url(#sidebar-wave-fill)"/>
    </svg>
    <svg className="sidebar-wave sidebar-wave-2" style={waveDelay(22)} viewBox="0 0 2000 300" preserveAspectRatio="none" focusable="false">
      <path d={wavePaths[1]} fill="#E6F2FF" fillOpacity=".45"/>
    </svg>
  </div>;
}

// Small decorative chevron for pill CTAs.
function Chevron() {
  return <svg className="cta-chevron" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5"/></svg>;
}

export function DashboardNav({ active, move }) {
  const reduceMotion = useReducedMotion();
  const desktop = useRef(null);
  const indicator = useRef(null);
  const activeIndex = navItems.findIndex(([label]) => label === active);
  useLayoutEffect(() => {
    const nav = desktop.current;
    const pill = indicator.current;
    if (!nav || !pill) return undefined;
    let run;
    // Re-measure whenever the nav's box changes: mounted below the desktop breakpoint the nav is display:none (0 height).
    const place = glide => {
      run?.stop();
      const item = nav.querySelectorAll(':scope > a, :scope > button')[activeIndex];
      const box = item?.getBoundingClientRect();
      if (!box || !box.height) { pill.style.opacity = '0'; nav.classList.remove('has-pill'); return; }
      // Exact (fractional) offset inside the nav; offsetTop is rounded and can sit up to 1px off the item.
      const to = box.top - nav.getBoundingClientRect().top;
      const from = glide && lastIndicatorTop !== null ? lastIndicatorTop : to;
      lastIndicatorTop = to;
      pill.style.height = box.height + 'px';
      pill.style.opacity = '1';
      nav.classList.add('has-pill');
      // Always go through motion so its transform state and the element never disagree.
      run = animate(pill, { y: reduceMotion || from === to ? to : [from, to] },
        { duration: reduceMotion || from === to ? 0 : .28, ease: 'easeOut' });
    };
    place(true);
    let observed = false; // the first callback just reports the initial size
    const observer = new ResizeObserver(() => { if (observed) place(false); observed = true; });
    observer.observe(nav);
    return () => { observer.disconnect(); run?.stop(); };
  }, [activeIndex, reduceMotion]);
  const renderItem = ([label, shortLabel, icon, phoneIcon, destination]) => {
    const content = <><Art name={icon} mobileName={phoneIcon}/><span>{label}</span><small>{shortLabel}</small></>;
    const current = label === active ? 'page' : undefined;
    return typeof destination === 'string'
      ? <a key={label} href={appPath(destination)} aria-current={current}>{content}</a>
      : <button key={label} type="button" aria-current={current}
          onClick={() => move(destination)}>{content}</button>;
  };
  return <aside className="dashboard-nav">
    <SidebarWaves/>
    <div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div>
    <nav className="dashboard-nav-desktop" aria-label="MedLink" ref={desktop}>
      <span className="dashboard-nav-indicator" ref={indicator} aria-hidden="true"/>
      {navItems.map(renderItem)}
    </nav>
    <nav className="dashboard-nav-mobile" aria-label="MedLink">
      {[navItems[0], navItems[2], navItems[1], navItems[3], navItems[4]].map(renderItem)}
    </nav>
  </aside>;
}

export function Dashboard({ uid, name, photo, onPhotoChange, shortcuts, latest, completeness, move, signOut, onRemoveAssessment }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [removing, setRemoving] = useState(false);
  const search = useRef(null);
  // Read-only reuse of the NFC / Manage Visibility rules for "ready": consent and a token are not enough. The live public copy must be
  // readable and the published values must still match the Medical Profile (not stale). Anything less shows plain "Sharing on".
  const [link, setLink] = useState(pagesPreview ? 'preview' : 'checking');
  useEffect(() => {
    if (pagesPreview) return undefined;
    let active = true;
    (async () => {
      const data = await readProfile(uid);
      const sharing = data?.sharing;
      if (!sharing?.consent || !sharing.token) return 'off';
      let live = false;
      try { live = Boolean((await readEmergencyProfile(sharing.token))?.profile); } catch { live = false; }
      const mapped = mapProfileToEmergency(data?.values).emergency;
      const stale = (sharing.enabledFields ?? []).some(field => !sameValue(mapped[field], data.emergency?.[field]));
      return live && !stale ? 'ready' : 'on';
    })().then(next => { if (active) setLink(next); }).catch(() => { if (active) setLink('unknown'); });
    return () => { active = false; };
  }, [uid]);
  const reduceMotion = useReducedMotion();
  const linkText = { ready: 'Ready to share', on: 'Sharing on', off: 'Sharing off', checking: 'Checking sharing…',
    unknown: 'Sharing status unavailable', preview: 'Preview only' }[link];
  const normalized = query.trim().toLowerCase();
  const matches = shortcuts.filter(([label]) => label.toLowerCase().includes(normalized));
  const cards = normalized ? matches : shortcuts.slice(0, 4);
  const fullName = name?.trim() || 'Patient';
  const firstName = fullName.split(/\s+/)[0];
  const initials = fullName.split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join('');
  const blood = shortcuts[0][1];
  const editor = usePhotoEditor({ uid, photo, initials, onChange: onPhotoChange });
  const mobileAvatar = useRef(null);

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
      <div className="dashboard-mobile-header"><div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div><span className="dashboard-mobile-title">Home
        <button ref={mobileAvatar} type="button" className="photo-avatar-button" aria-label="Edit photo" onClick={() => editor.open(mobileAvatar)}>
          <Avatar uid={uid} photo={photo} initials={initials} className="dashboard-avatar" decorative/>
          <svg className="photo-avatar-badge" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="8"/><path d="M4.5 11.5l.5-2.2 4.6-4.6a.9.9 0 011.3 0l.4.4a.9.9 0 010 1.3L6.7 11 4.5 11.5z"/></svg></button></span></div>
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
          <EditPhotoButton editor={editor}/>
        <details className="dashboard-account">
          <summary><Avatar uid={uid} photo={photo} initials={initials} className="dashboard-avatar"/>{fullName}<Art name="ChevronDown"/></summary>
          <div><button type="button" onClick={() => move(11)}>Settings</button><button type="button" onClick={signOut}>Log out</button></div>
        </details>
        </div>
      </header>
      <header className="dashboard-greeting">
        <h1>Good morning, {firstName}<Art name="MdiHandWave"/></h1>
        <p><span>Your health, always connected.</span><span>Your MedLink overview</span></p>
      </header>
      <div className="dashboard-hero">
        <section className="dashboard-assessment" aria-labelledby="home-assessment">
          <Art name="BackgroundWave" className="assessment-wave"/>
          <div className="assessment-figure">
            <GradientAscii/>
            <DitherVeil><AnatomyTurntable src={src('AnatomyIllustration') + '.png'} frames={turntableFrames}/></DitherVeil>
          </div>
          <div className="assessment-hero-copy">
            <h2 id="home-assessment"><Art name="Heart" mobileName="LucideHeartPulse"/>Latest assessment</h2>
            <p className="assessment-badge">{latest ? 'Research result saved' : 'Not assessed yet'}</p>
            <p className="assessment-mobile-state">{latest ? 'Research result saved' : 'Information needed'}</p>
            <p>{latest ? (latest.disease_pattern ? 'Research result: disease-present pattern' : 'Research result: disease-absent pattern') : 'Add the clinical values needed for assessment.'}</p>
            {latest && <p>Informational assessment only. This is not a diagnosis.</p>}
            <div className="assessment-hero-actions">
              <a className="dashboard-cta motion-pass" href={appPath('/assessment')}>Continue assessment <Chevron/></a>
              {latest && <button className="dashboard-cta dashboard-cta-quiet" disabled={removing} type="button" onClick={removeAssessment}>Remove saved assessment</button>}
            </div>
          </div>
        </section>
      </div>
      {editor.dialogs}
      <p className="dashboard-feedback" role="status">{status}</p>
      <section className="dashboard-quick">
        <h2><span className="desktop">Quick Access</span><span className="mobile">Quick access</span></h2>
        <div className="dashboard-shortcuts">
          {cards.map(([label, value, target], index) => {
            const icons = shortcutIcons[label];
            return <AnimatedContent as="button" delay={index * 60} key={label} type="button" className={target === 2 ? 'blood-card' : ''} onClick={() => move(target)}>
              {icons && <Art name={icons[0]} mobileName={icons[1]}/>}
              <span>{label}{value !== '' && <strong data-text={String(value).length > 4 || undefined}>{value}</strong>}</span>
              <Art className="shortcut-arrow" name={target === 2 ? 'ChevronRight1' : 'ChevronRight'} mobileName="LucideChevronRight"/>
            </AnimatedContent>;
          })}
          {!cards.length && <p>No matching sections.</p>}
          {!normalized && <AnimatedContent as="button" delay={cards.length * 60} className="dashboard-completion" type="button" onClick={() => move(12)}>
            <Art name="Layers"/><span>Profile Completion <SloshGauge value={completeness} label="Profile completion"/><strong>Review medical profile</strong></span><Art name="ChevronRight2"/>
          </AnimatedContent>}
        </div>
        {!normalized && <div className="dashboard-utility"><button type="button" className="dashboard-folder" onClick={() => move(10)}><FolderGlyph/>Medical Reports</button></div>}
      </section>
      <section className="dashboard-emergency" aria-labelledby="home-emergency">
        <span className="emergency-shield" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M12 3 5 5.8v5.6c0 4.4 2.8 7.8 7 9.6 4.2-1.8 7-5.2 7-9.6V5.8Z"/><path d="m8.8 12.2 2.4 2.4 4.2-4.6"/></svg>
        </span>
        <div className="emergency-copy">
          <h2 id="home-emergency">Emergency Sharing</h2>
          {/* "Ready to share" only when consent, a token, a readable live published copy and up-to-date values are all confirmed (effect above). */}
          <p className="emergency-connection" data-state={link}>
            <motion.span key={link} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>{linkText}</motion.span></p>
          <p>Review what your NFC tag opens.</p>
          <p className="emergency-patient">{fullName}<small>{blood}</small></p>
        </div>
        <div className="emergency-actions">
          <button type="button" onClick={() => move(14)}><Art name="Nfc" mobileName="LucideEye"/>Preview Emergency Profile</button>
          <button type="button" onClick={() => move(15)}>Manage NFC Tag <Chevron/></button>
        </div>
      </section>
    </div>
  </main>;
}
