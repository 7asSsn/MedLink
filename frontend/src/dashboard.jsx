import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { homeText } from './dashboard-ar';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { readProfile } from './patient-data';
import { assessmentConfidence } from './assessment-confidence';
import { readEmergencyProfile } from './emergency-data';
import { mapProfileToEmergency, sameValue } from './emergency-mapping';
import { Avatar, EditPhotoButton, usePhotoEditor } from './profile-photo';
import { AnimatedContent } from './ui/motion/animated-content';
import AnatomyFerrofluid from './ui/anatomy-ferrofluid';
import { FolderGlyph } from './ui/motion/reports-effects';
import { SloshGauge } from './ui/motion/misc-effects';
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

// Each screen mounts its own DashboardNav, so the previous indicator position lives at module level
// and the pill glides from it on the next screen (decorative only; aria-current stays on the item).
const navSelectionKey = 'medlink-patient-nav';
let lastNavSelection = null;
const mobileNavItems = [navItems[0], navItems[2], navItems[1], navItems[3], navItems[4]];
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
function NavIndicator({ active, previous, className }) {
  const reduced = useReducedMotion();
  const indicator = useRef(null);
  const goo = useId().replace(/:/g, '');
  useLayoutEffect(() => {
    const pill = indicator.current;
    const list = pill.parentElement;
    const glyphs = [...pill.querySelectorAll('i')];
    let runs = [];
    const place = transition => {
      runs.forEach(run => run.stop());
      const items = [...list.querySelectorAll(':scope > [data-nav-icon]')];
      const current = items.find(item => item.getAttribute('aria-current') === 'page');
      if (!current?.offsetHeight) {
        list.classList.remove('has-pill');
        return;
      }
      const getBox = item => {
        const bounds = item.getBoundingClientRect();
        const parent = list.getBoundingClientRect();
        return { x: bounds.left - parent.left, y: bounds.top - parent.top, width: bounds.width, height: bounds.height };
      };
      const to = getBox(current);
      const prior = transition && !reduced && items.find(item => item.dataset.navIcon === previous);
      const from = prior ? getBox(prior) : to;
      const moving = from.x !== to.x || from.y !== to.y;
      list.classList.add('has-pill');
      runs = [animate(pill, {
        x: moving ? [from.x, to.x] : to.x,
        y: moving ? [from.y, to.y] : to.y,
        width: to.width,
        height: to.height,
      }, { duration: moving ? .42 : 0, ease: [.22, 1, .36, 1] })];
      glyphs.forEach((dot, index) => {
        const side = index % 2 ? 1 : -1;
        const distance = index < 2 ? 13 : 8;
        runs.push(animate(dot, moving ? {
          x: [-(to.x - from.x) * .09, side * distance, 0],
          y: [-(to.y - from.y) * .09, -side * distance, 0],
          opacity: [0, .95, 0],
          scale: [.6, 1, .4],
        } : { opacity: 0 }, { duration: moving ? .43 : 0, delay: moving ? index * .025 : 0 }));
      });
    };
    place(true);
    let observed = false;
    const observer = new ResizeObserver(() => {
      if (observed) place(false);
      observed = true;
    });
    observer.observe(list);
    return () => { observer.disconnect(); runs.forEach(run => run.stop()); };
  }, [active, previous, reduced]);
  return <>
    <svg className="dashboard-nav-filter" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id={goo} x="-35%" y="-80%" width="170%" height="260%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur"/>
        <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -8"/>
      </filter>
    </svg>
    <span className={className} ref={indicator} aria-hidden="true" style={{ '--nav-goo': `url(#${goo})` }}>
      <b/><i/><i/><i/><i/>
    </span>
  </>;
}

export function DashboardNav({ active, move, language = 'en' }) {
  const activeIcon = navItems.find(([label]) => label === active)?.[2];
  const [selection, setSelection] = useState(() => {
    try { return { current: activeIcon, previous: sessionStorage.getItem(navSelectionKey) || lastNavSelection }; }
    catch { return { current: activeIcon, previous: lastNavSelection }; }
  });
  if (selection.current !== activeIcon) {
    setSelection({ current: activeIcon, previous: selection.current });
  }
  useEffect(() => {
    if (!activeIcon) return;
    lastNavSelection = activeIcon;
    try { sessionStorage.setItem(navSelectionKey, activeIcon); } catch { /* storage unavailable */ }
  }, [activeIcon]);
  const renderItem = ([label, shortLabel, icon, phoneIcon, destination]) => {
    const content = <><Art name={icon} mobileName={phoneIcon} className="dashboard-nav-icon"/><span>{homeText(label, language)}</span><small>{homeText(shortLabel, language)}</small></>;
    const current = label === active ? 'page' : undefined;
    return typeof destination === 'string'
      ? <a key={label} href={appPath(destination)} data-nav-icon={icon} aria-current={current}>{content}</a>
      : <button key={label} type="button" data-nav-icon={icon} aria-current={current}
          onClick={() => move(destination)}>{content}</button>;
  };
  return <aside className="dashboard-nav" data-native-cursor>
    <SidebarWaves/>
    <div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div>
    <nav className="dashboard-nav-desktop" aria-label="MedLink">
      <NavIndicator active={active} previous={selection.previous} className="dashboard-nav-indicator"/>
      {navItems.map(renderItem)}
    </nav>
    <nav className="dashboard-nav-mobile" aria-label="MedLink">
      <NavIndicator active={active} previous={selection.previous} className="dashboard-nav-indicator-mobile"/>
      {mobileNavItems.map(renderItem)}
    </nav>
  </aside>;
}

export function Dashboard({ uid, name, photo, onPhotoChange, shortcuts, latest, completeness, move, signOut, onRemoveAssessment }) {
  const [language, setLanguage] = useState(() => {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested === 'ar' || requested === 'en') return requested;
    try { return localStorage.getItem('medlink-home-language') === 'ar' ? 'ar' : 'en'; }
    catch { return 'en'; }
  });
  const t = value => homeText(value, language);
  const arabic = language === 'ar';
  function toggleLanguage() {
    const next = arabic ? 'en' : 'ar';
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    history.replaceState(history.state, '', url);
    try { localStorage.setItem('medlink-home-language', next); } catch { /* optional preference */ }
    setLanguage(next);
  }
  const confidence = assessmentConfidence(latest?.model_score);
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
  const matches = shortcuts.filter(([label]) => (label.toLowerCase().includes(normalized) || t(label).toLowerCase().includes(normalized)));
  const cards = normalized ? matches : shortcuts.slice(0, 4);
  const fullName = name?.trim() || t('Patient');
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

  return <main className="dashboard" lang={language} dir={arabic ? 'rtl' : 'ltr'}>
    <DashboardNav active="Home" move={move} language={language}/>
    <div className="dashboard-content">
      <div className="dashboard-mobile-header"><div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div><span className="dashboard-mobile-title">{t('Home')}
        <button ref={mobileAvatar} type="button" className="photo-avatar-button" aria-label={t('Edit photo')} onClick={() => editor.open(mobileAvatar)}>
          <Avatar uid={uid} photo={photo} initials={initials} className="dashboard-avatar" decorative/>
          <svg className="photo-avatar-badge" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="8"/><path d="M4.5 11.5l.5-2.2 4.6-4.6a.9.9 0 011.3 0l.4.4a.9.9 0 010 1.3L6.7 11 4.5 11.5z"/></svg></button></span></div>
      <header className="dashboard-toolbar">
        <label className="dashboard-search" data-native-cursor><Art name="Search"/>
          <input ref={search} type="search" placeholder={t('Search MedLink…')} aria-label={t('Search')} value={query} onChange={event => setQuery(event.target.value)}/>
          <kbd>⌘ K</kbd>
        </label>
        <div className="dashboard-account-actions">
          <details className="dashboard-notifications">
            <summary aria-label={t('Notifications')}><Art name="PrototypeHomeNotifications"/></summary>
            <p>{t('No notifications.')}</p>
          </details>
          <EditPhotoButton editor={editor}/>
        <details className="dashboard-account">
          <summary><Avatar uid={uid} photo={photo} initials={initials} className="dashboard-avatar"/>{fullName}<Art name="ChevronDown"/></summary>
          <div><button type="button" onClick={() => move(11)}>{t('Settings')}</button><button type="button" onClick={signOut}>{t('Log out')}</button></div>
        </details>
        </div>
      </header>
      <header className="dashboard-greeting">
        <button className="dashboard-language" type="button" onClick={toggleLanguage} lang={arabic ? 'en' : 'ar'}>{arabic ? 'English' : 'العربية'}</button>
        <h1>{t('Good morning,')} <bdi>{firstName}</bdi><Art name="MdiHandWave"/></h1>
        <p><span>{t('Your health, always connected.')}</span><span>{t('Your MedLink overview')}</span></p>
      </header>
      <div className="dashboard-hero">
        <section className="dashboard-assessment" aria-labelledby="home-assessment">
          <div className="assessment-summary-emblem" aria-hidden="true">
            <svg viewBox="0 0 48 48" width="42" height="42" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M24 40 8 25C-1 16 11 5 19 11l5 4 5-4c8-6 20 5 11 14Z"/>
              <path d="M10 23h8l3-7 4 14 3-7h7"/>
            </svg>
          </div>
          <div className="assessment-figure" data-native-cursor>
            <AnatomyFerrofluid/>
          </div>
          <div className="assessment-hero-copy">
            <div className="assessment-summary-copy">
              <h2 id="home-assessment">{t('AI Assessment')}</h2>
              <p>{t('Heart disease pattern (Random Forest)')}</p>
              <span className="assessment-summary-badge">{t('Experimental')}</span>
            </div>
            <div className="assessment-summary-result">
              <div className="assessment-summary-ring" aria-hidden="true">
                <svg viewBox="0 0 64 64" focusable="false">
                  <circle cx="32" cy="32" r="26" fill="none" stroke="#ccdaea" strokeWidth="6"/>
                  {confidence && <circle cx="32" cy="32" r="26" fill="none" stroke="#1686db" strokeWidth="6" strokeLinecap="round"
                    pathLength="100" strokeDasharray={`${confidence.percent} 100`} transform="rotate(-90 32 32)"/>}
                </svg>
                <strong>{confidence ? `${confidence.percent}%` : latest ? '—' : '0%'}</strong>
              </div>
              <div>
                <strong className="assessment-badge">{confidence ? t(`${confidence.label} model confidence`) : latest ? t('Research result saved') : t('Not assessed yet')}</strong>
                <p>{confidence ? <span className="assessment-score-announcement">{`${t('Model score')} ${confidence.percent}%`}</span> : latest ? t('Model score unavailable') : t('0% assessment progress')}</p>
              </div>
            </div>
            {latest && <p className="assessment-summary-pattern">{latest.disease_pattern ? t('Disease-present pattern') : t('Disease-absent pattern')} · {t('Research result')}</p>}
            {latest && <p className="assessment-summary-notice">{t('Informational assessment only. This is not a diagnosis.')}</p>}
            <div className="assessment-hero-actions">
              <a className="dashboard-cta motion-pass" href={appPath('/assessment')}>{t('Continue assessment')}</a>
              {latest && <button className="dashboard-cta dashboard-cta-quiet" disabled={removing} type="button" onClick={removeAssessment}>{t('Remove saved assessment')}</button>}
            </div>
          </div>
        </section>
      </div>
      {editor.dialogs}
      <p className="dashboard-feedback" role="status">{t(status)}</p>
      <section className="dashboard-quick">
        <h2><span className="desktop">{t('Quick Access')}</span><span className="mobile">{t('Quick access')}</span></h2>
        <div className="dashboard-shortcuts">
          {cards.map(([label, value, target], index) => {
            const icons = shortcutIcons[label];
            return <AnimatedContent as="button" delay={index * 60} key={label} type="button" className={target === 2 ? 'blood-card' : ''} data-shortcut-icon={icons?.[0]} onClick={() => move(target)}>
              {icons && <Art name={icons[0]} mobileName={icons[1]} className="shortcut-icon"/>}
              <span>{t(label)}{value !== '' && <strong data-text={String(value).length > 4 || undefined}><bdi>{t(value)}</bdi></strong>}</span>
            </AnimatedContent>;
          })}
          {!cards.length && <p>{t('No matching sections.')}</p>}
          {!normalized && <AnimatedContent as="button" delay={cards.length * 60} className="dashboard-completion" data-native-cursor type="button" onClick={() => move(12)}>
            <Art name="Layers" className="shortcut-icon"/><span>{t('Profile Completion')} <SloshGauge value={completeness} label={t('Profile completion')}/><strong>{t('Review medical profile')}</strong></span>
          </AnimatedContent>}
        </div>
        {!normalized && <div className="dashboard-utility"><button type="button" className="dashboard-folder" onClick={() => move(10)}><FolderGlyph/>{t('Medical Reports')}</button></div>}
      </section>
      <section className="dashboard-emergency" aria-labelledby="home-emergency">
        <span className="emergency-shield" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M12 3 5 5.8v5.6c0 4.4 2.8 7.8 7 9.6 4.2-1.8 7-5.2 7-9.6V5.8Z"/><path d="m8.8 12.2 2.4 2.4 4.2-4.6"/></svg>
        </span>
        <div className="emergency-copy">
          <h2 id="home-emergency">{t('Emergency Sharing')}</h2>
          {/* "Ready to share" only when consent, a token, a readable live published copy and up-to-date values are all confirmed (effect above). */}
          <p className="emergency-connection" data-state={link}>
            <motion.span key={link} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>{t(linkText)}</motion.span></p>
          <p>{t('Review what your NFC tag opens.')}</p>
          <p className="emergency-patient">{fullName}<small>{blood}</small></p>
        </div>
        <div className="emergency-actions">
          <button type="button" onClick={() => move(14)}><Art name="Nfc" mobileName="LucideEye"/>{t('Preview Emergency Profile')}</button>
          <button type="button" onClick={() => move(15)}>{t('Manage NFC Tag')}</button>
        </div>
      </section>
    </div>
  </main>;
}
