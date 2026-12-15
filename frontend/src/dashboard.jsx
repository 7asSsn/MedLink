import { ScrollReveal } from './ui/scroll-reveal';
import { useScrollFade } from './ui/fade-content';
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { formatNumber, toggleLanguage, useLanguage, useT } from './i18n';
import { toggleTheme, useTheme } from './theme';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { readProfile } from './patient-data';
import { assessmentConfidence, CURRENT_MODEL } from './assessment-confidence';
import { readEmergencyProfile } from './emergency-data';
import { mapProfileToEmergency, sameValue } from './emergency-mapping';
import { Avatar, EditPhotoButton, usePhotoEditor } from './profile-photo';
import { AnimatedContent } from './ui/motion/animated-content';
import AnatomyPulse from './ui/anatomy-pulse';
import { AssessmentSummary } from './assessment-summary';
import { FolderGlyph } from './ui/motion/reports-effects';
import { SloshGauge } from './ui/motion/misc-effects';
import { GlassShape, searchPath, sidebarPath, useElementSize } from './ui/organic-shape';
import { GlassCard } from './ui/liquid-glass/glass-card';
import './dashboard.css';
import './assessment-summary.css';
import './app-shell.css';
import './home-layout.css';

// Display-only percentage (value is already 0-100, up to one decimal). Arabic gets Arabic-Indic digits and the Arabic percent sign.
export const percent = value => formatNumber(value / 100, { style: 'percent', maximumFractionDigits: 1 });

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
    // Re-place whenever the list's size changes (breakpoints, and the web font loading after first paint widens the pills).
    // The observer's first callback is skipped only if nothing changed since the initial placement.
    const size = () => { const box = list.getBoundingClientRect(); return `${box.width}x${box.height}`; };
    let placedAt = size();
    const observer = new ResizeObserver(() => {
      const now = size();
      if (now !== placedAt) { placedAt = now; place(false); }
    });
    observer.observe(list);
    let alive = true;
    document.fonts?.ready.then(() => { if (alive && size() !== placedAt) { placedAt = size(); place(false); } });
    return () => { alive = false; observer.disconnect(); runs.forEach(run => run.stop()); };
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

export function DashboardNav({ active, move }) {
  const t = useT();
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
  const arabic = useLanguage() === 'ar';
  const dark = useTheme() === 'dark';
  const themeLabel = t('Dark mode'); // static name; aria-pressed carries the state
  const [shape, size] = useElementSize();
  // Desktop items are icon-only: the label stays in the DOM (visually hidden) as the accessible name and shows as a tooltip.
  const renderItem = ([label, shortLabel, icon, phoneIcon, destination]) => {
    const content = <><Art name={icon} mobileName={phoneIcon} className="dashboard-nav-icon"/><span>{t(label)}</span><small>{t(shortLabel)}</small></>;
    const current = label === active ? 'page' : undefined;
    return typeof destination === 'string'
      ? <a key={label} href={appPath(destination)} data-nav-icon={icon} data-tooltip={t(label)} aria-current={current}>{content}</a>
      : <button key={label} type="button" data-nav-icon={icon} data-tooltip={t(label)} aria-current={current}
          onClick={() => move(destination)}>{content}</button>;
  };
  // WCAG 1.4.13: Escape dismisses the tooltip until the pointer leaves or focus moves on.
  const hideTips = event => { if (event.key === 'Escape') event.currentTarget.dataset.tooltipsHidden = 'true'; };
  const showTips = event => { delete event.currentTarget.dataset.tooltipsHidden; };
  return <aside ref={shape} className="dashboard-nav" data-native-cursor onKeyDown={hideTips} onMouseLeave={showTips} onFocus={showTips}>
    <GlassShape path={size.width > 0 && size.height > 0 ? sidebarPath(size.width, size.height) : ''}/>
    <div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/><span>MedLink</span></div>
    <div className="sidebar-middle">
      <nav className="dashboard-nav-desktop" aria-label="MedLink">
        <NavIndicator active={active} previous={selection.previous} className="dashboard-nav-indicator"/>
        {navItems.map(renderItem)}
      </nav>
      <button type="button" className="utility-button sidebar-language" onClick={toggleLanguage} lang={arabic ? 'en' : 'ar'} data-tooltip={arabic ? 'English' : 'العربية'}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/></svg>
        <span className="utility-label">{arabic ? 'English' : 'العربية'}</span>
      </button>
    </div>
    <div className="sidebar-bottom">
      <button type="button" className="theme-switch" onClick={toggleTheme} aria-pressed={dark} data-tooltip={themeLabel}>
        <span className="utility-label">{themeLabel}</span>
        <span className="theme-switch-track" aria-hidden="true"/>
        <span className="theme-switch-knob" aria-hidden="true">
          {dark ? <svg viewBox="0 0 24 24" focusable="false"><path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a6.6 6.6 0 0 0 10.6 10.6Z"/></svg>
            : <svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>}
        </span>
      </button>
    </div>
    <nav className="dashboard-nav-mobile" aria-label="MedLink">
      <NavIndicator active={active} previous={selection.previous} className="dashboard-nav-indicator-mobile"/>
      {mobileNavItems.map(renderItem)}
    </nav>
  </aside>;
}

// Stored measurements: the four numeric values saved with the latest assessment (owner-entered, synthetic in demos). Values only:
// no reference ranges, sparklines or status labels, because the app has no validated meaning for them.
const savedMeasurements = [['age', 'Age', 'years'], ['trestbps', 'Resting systolic blood pressure', 'mmHg'],
  ['chol', 'Total cholesterol', 'mg/dL'], ['thalach', 'Maximum heart rate achieved', 'bpm']];
function SavedMeasurements({ inputs }) {
  const t = useT();
  return <section className="home-card home-measurements" aria-labelledby="home-measurements">
    <h2 id="home-measurements"><ScrollReveal>{t('Clinical measurements')}</ScrollReveal></h2>
    {inputs ? <><p className="home-card-note"><ScrollReveal>{t('From your saved assessment')}</ScrollReveal></p>
      <dl>{savedMeasurements.map(([key, label, unit]) => {
        const value = inputs[key];
        const recorded = value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));
        return <div key={key}><dt>{t(label)}</dt><dd>{recorded ? <><bdi>{formatNumber(Number(value))}</bdi> <small>{t(unit)}</small></> : t('Not recorded')}</dd></div>;
      })}</dl></> : <p className="home-card-note"><ScrollReveal>{t('Saved after you run and save an assessment.')}</ScrollReveal></p>}
  </section>;
}

export function DashboardHeader({uid,photo,onPhotoChange,fullName,move,signOut,query,setQuery,title='Home'}) {
  const t = useT();
  const search = useRef(null);
  const [searchShape, searchSize] = useElementSize();
  const initials = fullName.split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join('');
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

  return <>
      <div className="dashboard-mobile-header"><div className="dashboard-brand"><Art name="MedLinkBrandMark" mobileName="MedLinkBrandMark"/>MedLink</div><span className="dashboard-mobile-title">{t(title)}
        <button ref={mobileAvatar} type="button" className="photo-avatar-button" aria-label={t('Edit photo')} onClick={() => editor.open(mobileAvatar)}>
          <Avatar uid={uid} photo={photo} initials={initials} className="dashboard-avatar" decorative/>
          <svg className="photo-avatar-badge" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="8"/><path d="M4.5 11.5l.5-2.2 4.6-4.6a.9.9 0 011.3 0l.4.4a.9.9 0 010 1.3L6.7 11 4.5 11.5z"/></svg></button></span></div>
      <header className="dashboard-toolbar">
        {/* Organic search (brief reference 01): one continuous capsule + neck + circular lobe; the lobe holds the search icon. */}
        <label ref={searchShape} className="dashboard-search" data-native-cursor>
          <GlassShape path={searchSize.width > 0 ? searchPath(searchSize.width, searchSize.height) : ''}/>
          <input ref={search} type="search" placeholder={t('Search MedLink…')} aria-label={t('Search')} value={query} onChange={event => setQuery(event.target.value)}/>
          <kbd dir="ltr">⌘ K</kbd>
          <span className="dashboard-search-lobe"><Art name="Search"/></span>
        </label>
        <div className="dashboard-account-actions">
          <details className="dashboard-notifications">
            <summary aria-label={t('Notifications')}><img src={appPath('/design/home-Bell.svg')} alt="" width="20" height="20"/></summary>
            <p>{t('No notifications.')}</p>
          </details>
          <EditPhotoButton editor={editor}>{t('Edit photo')}</EditPhotoButton>
        <details className="dashboard-account">
          <summary><Avatar uid={uid} photo={photo} initials={initials} className="dashboard-avatar"/><bdi>{fullName}</bdi><Art name="ChevronDown"/></summary>
          <div><button type="button" onClick={() => move(11)}>{t('Settings')}</button><button type="button" onClick={signOut}>{t('Log out')}</button></div>
        </details>
        </div>
      </header>
      {editor.dialogs}
  </>;
}

export function Dashboard({ uid, name, photo, onPhotoChange, shortcuts, latest, completeness, move, signOut, onRemoveAssessment }) {
  const language = useLanguage();
  const t = useT();
  const arabic = language === 'ar';
  // A result saved by an earlier model version is not shown as current (it used different inputs).
  const stale = Boolean(latest) && latest.model !== CURRENT_MODEL;
  const current = stale ? null : latest;
  const confidence = assessmentConfidence(current?.model_score);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [removing, setRemoving] = useState(false);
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
  const home = useRef(null);
  useScrollFade(home, '.home-glass', reduceMotion, Boolean(query.trim()));
  const linkText = { ready: 'Ready to share', on: 'Sharing on', off: 'Sharing off', checking: 'Checking sharing…',
    unknown: 'Sharing status unavailable', preview: 'Preview only' }[link];
  const normalized = query.trim().toLowerCase();
  const matches = shortcuts.filter(([label]) => (label.toLowerCase().includes(normalized) || t(label).toLowerCase().includes(normalized)));
  const cards = normalized ? matches : shortcuts.slice(0, 4);
  const display = value => typeof value === 'number' ? formatNumber(value) : typeof value === 'string' && /[a-z]{3}/i.test(value) ? t(value) : value;
  const fullName = name?.trim() || t('Patient');
  const firstName = fullName.split(/\s+/)[0];
  const blood = shortcuts[0][1];
  async function removeAssessment() {
    setRemoving(true);
    try { await onRemoveAssessment(); setStatus('Saved assessment removed.'); }
    catch { setStatus('Could not remove the assessment. Try again.'); }
    finally { setRemoving(false); }
  }

  return <main className="dashboard">
    <DashboardNav active="Home" move={move}/>
    <div className="dashboard-content">
      <DashboardHeader {...{uid,photo,onPhotoChange,fullName,move,signOut,query,setQuery}}/>
      <header className="dashboard-greeting">
        <h1>{t('Good morning,')} <bdi>{firstName}</bdi><Art name="MdiHandWave"/></h1>
        <p><span>{t('Your health, always connected.')}</span><span>{t('Your MedLink overview')}</span></p>
      </header>
      <p className="dashboard-feedback" role="status">{t(status)}</p>
      {/* Home layout: cards on both sides of the centred anatomy model. DOM order = reading order (start cards, model, end cards).
          Start: assessment + measurements; end: profile, quick access, emergency sharing (rebalanced, owner 2026-12-14). */}
      <div ref={home} className="dashboard-home">
        <div className="home-side home-side-start">
          <GlassCard>
          <div className="dashboard-hero">
            <section className="dashboard-assessment" aria-labelledby="home-assessment">
              <div className="assessment-hero-copy">
                <AssessmentSummary latest={current} confidence={confidence} percent={percent}/>
                {stale && <p className="home-card-note" role="status">{t('Your saved result came from an earlier model version. Run the assessment again to update it.')}</p>}
                <div className="assessment-hero-actions">
                  <a className="dashboard-cta motion-pass" href={appPath('/assessment')}>{t('Continue assessment')}</a>
                  {latest && <button className="dashboard-cta dashboard-cta-quiet" disabled={removing} type="button" onClick={removeAssessment}>{t('Remove saved assessment')}</button>}
                </div>
              </div>
            </section>
          </div>
          </GlassCard>
          <GlassCard><SavedMeasurements inputs={current?.inputs}/></GlassCard>
        </div>
        <div className="home-anatomy">
          <div className="assessment-figure" data-native-cursor>
            <AnatomyPulse/>
          </div>
        </div>
        <div className="home-side home-side-end">
          {!normalized && <GlassCard><AnimatedContent as="button" className="dashboard-completion home-card" data-native-cursor type="button" onClick={() => move(12)}>
                <Art name="Layers" className="shortcut-icon"/><span>{t('Profile Completion')} <SloshGauge value={completeness} label={t('Profile completion')}/><strong>{t('Review medical profile')}</strong></span>
          </AnimatedContent></GlassCard>}
          <GlassCard>
          <section className="dashboard-quick">
            <h2><span className="desktop">{t('Quick Access')}</span><span className="mobile">{t('Quick access')}</span></h2>
            <div className="dashboard-shortcuts">
              {cards.map(([label, value, target], index) => {
                const icons = shortcutIcons[label];
                return <AnimatedContent as="button" delay={index * 60} key={label} type="button" className={target === 2 ? 'blood-card' : ''} data-shortcut-icon={icons?.[0]} onClick={() => move(target)}>
                  {icons && <Art name={icons[0]} mobileName={icons[1]} className="shortcut-icon"/>}
                  <span>{t(label)}{value !== '' && <strong data-text={String(value).length > 4 || undefined}><bdi>{display(value)}</bdi></strong>}</span>
                </AnimatedContent>;
              })}
              {!cards.length && <p>{t('No matching sections.')}</p>}
            </div>
            {!normalized && <div className="dashboard-utility"><button type="button" className="dashboard-folder" onClick={() => move(10)}><FolderGlyph/>{t('Medical Reports')}</button></div>}
          </section>
          </GlassCard>
          <GlassCard>
          <section className="dashboard-emergency" aria-labelledby="home-emergency">
            <span className="emergency-shield" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M12 3 5 5.8v5.6c0 4.4 2.8 7.8 7 9.6 4.2-1.8 7-5.2 7-9.6V5.8Z"/><path d="m8.8 12.2 2.4 2.4 4.2-4.6"/></svg>
            </span>
            <div className="emergency-copy">
              <h2 id="home-emergency"><ScrollReveal>{t('Emergency Sharing')}</ScrollReveal></h2>
              {/* "Ready to share" only when consent, a token, a readable live published copy and up-to-date values are all confirmed (effect above). */}
              <p className="emergency-connection" data-state={link}>
                <motion.span key={link} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>{t(linkText)}</motion.span></p>
              <p><ScrollReveal>{t('Review what your NFC tag opens.')}</ScrollReveal></p>
              <p className="emergency-patient"><bdi>{fullName}</bdi><small><bdi>{display(blood)}</bdi></small></p>
            </div>
            <div className="emergency-actions">
              <button type="button" onClick={() => move(14)}><Art name="Nfc" mobileName="LucideEye"/>{t('Preview Emergency Profile')}</button>
              <button type="button" onClick={() => move(15)}>{t('Manage NFC Tag')}</button>
            </div>
          </section>
          </GlassCard>
        </div>
      </div>
    </div>
  </main>;
}
