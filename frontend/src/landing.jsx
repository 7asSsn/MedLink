import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useT, useLanguage, setLanguage, formatNumber } from './i18n';
import { appPath } from './paths';
import { text as publicText } from './medical-id-text';
import { BackgroundBox } from './ui/background-box';
import { GlobalCursor } from './ui/global-cursor';
import { MaskedHeading } from './ui/masked-heading';
import { ScrollReveal } from './ui/landing-scroll-reveal';
import './landing.css';

const features = [
  ['Frame5', 'Private by Design', 'Keep private clinical information separate from the limited information shown on the public emergency profile.'],
  ['Frame6', 'AI Risk Indicator', 'A supportive heart-disease risk indicator, not a diagnosis or emergency triage assessment.'],
  ['Frame7', 'Medical Profile', 'Organize essential medical information, including blood type, allergies, conditions, and medications.'],
  ['Frame8', 'Emergency Access', 'Open a dedicated emergency profile through a unique NFC-linked URL.'],
];

const steps = [
  ['Create Your Medical Profile', 'Create your account, verify your email, and add your essential medical information.'],
  ['Link Your NFC Card', 'Write your unique emergency profile URL to an NFC card using a compatible NFC-writing tool.'],
  ['Access the Emergency Profile', 'Scan the NFC card with a compatible smartphone to open the emergency profile without installing an app or signing in.'],
];

const privacyCards = [
  ['SvgLucideLinkIcon', 'Unique Emergency Link', 'Each emergency profile uses a unique, non-predictable token in its URL.', ['token: /p/8f92…a4']],
  ['SvgLucideShieldCheckIcon', 'Limited Emergency Information', 'The public emergency profile displays only designated emergency information.', ['Blood Group', 'Severe Allergies', 'Contacts']],
  ['SvgLucideLockKeyholeIcon', 'Private Clinical Data', 'Clinical indicators used by the AI model remain private and are not displayed on the public emergency page.', ['Medical Records', 'AI Risk Parameters']],
];

const paths = { register: appPath('/register'), login: appPath('/login'), account: appPath('/account') };
const footerLinks = [
  ['Quick Links', [['Home', '#home'], ['How It Works', '#how-it-works'], ['Privacy & Security', '#privacy'], ['Create account', paths.register]]],
  ['MedLink Features', [['Medical Profile', '#features'], ['NFC Card Setup', '#how-it-works'], ['Emergency Profile Access', '#responders'], ['AI Risk Indicator', '#ai-risk']]],
  ['Account', [['Create Account', paths.register], ['Log In', paths.login], ['Verify Email', paths.account], ['Forgot Password', appPath('/forgot-password')]]],
];

function graphic(name) {
  return appPath('/design/landing/' + name + '.svg');
}

function Art({ name, className }) {
  return <img className={className} src={graphic(name)} alt=""/>;
}

function Logo({ footer = false }) {
  const translate = useT();
  return <a className="landing-logo" href="#home" aria-label={translate('MedLink home')}>
    <Art name={footer ? 'Icon' : 'MedLinkBrandMark3'}/><span>MedLink</span>
  </a>;
}

function NfcFace({ light = false }) {
  const translate = useT();
  return <div className={`landing-nfc-card landing-card-face${light ? ' landing-card-face-light' : ''}`}>
      <div className="landing-nfc-top">
        <Art name="MedLinkBrandMark1"/><strong>MedLink</strong><Art name="ContactlessWaves"/>
      </div>
      <div className="landing-nfc-chip"><span/></div>
      <div className="landing-nfc-bottom"><div><small>{translate('EMERGENCY ID')}</small><span>{translate('Tap to access profile')}</span></div><small>{translate('NFC CARD')}</small></div>
  </div>;
}

function NfcCard() {
  const translate = useT();
  const drag = useRef(null);
  const [angle, setAngle] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dragging, setDragging] = useState(false);
  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, angle };
    setDragging(true);
  }
  function endDrag() {
    drag.current = null;
    setDragging(false);
  }
  return <div className="landing-card-stage">
    <div className="landing-card-light" aria-hidden="true"/>
    <div className="landing-card-stand" aria-hidden="true"/>
    <div className="landing-card-camera" aria-hidden="true"
      onPointerDown={startDrag} onPointerUp={endDrag} onLostPointerCapture={endDrag}
      onPointerMove={event => {
        if (drag.current) setAngle(drag.current.angle + (event.clientX - drag.current.x) * .65);
      }}>
      <div className="landing-card-turn">
        <div className="landing-card-spin" data-dragging={dragging}
          style={{ transform: `rotateY(${angle + (flipped ? 180 : 0)}deg)` }}>
          <NfcFace/>
          <NfcFace light/>
        </div>
      </div>
    </div>
    <button className="landing-card-flip" type="button" aria-pressed={flipped}
      onClick={() => {
        setAngle(0);
        setFlipped(value => !value);
      }}>{translate('Flip card')}</button>
  </div>;
}

const sampleAllergies = [['Penicillin', 'Medication', 'Severe'], ['Peanuts', 'Food', 'Moderate']];
const sampleIcons = {
  blood: <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>,
  allergy: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4M12 16h.01"/></>,
  condition: <><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/></>,
  pill: <><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>,
  info: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></>,
};
const SampleIcon = ({ name }) => <svg className="landing-sample-icon" viewBox="0 0 24 24" width="24" height="24" fill="none"
  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{sampleIcons[name]}</svg>;

function SampleProfile({ phone = false, expanded = false }) {
  const translate = useT();
  const t = publicText[useLanguage() === 'ar' ? 'ar' : 'en'];
  const title = (icon, label) => <p className="landing-sample-title"><SampleIcon name={icon}/>{label}</p>;
  return <div className={`landing-sample ${phone ? 'landing-sample-phone' : ''} ${expanded ? 'landing-sample-expanded' : ''}`}>
    <div className="landing-sample-wrap">
      <div className="landing-sample-card landing-sample-header">
        <div className="landing-sample-brand"><Art name={phone ? 'MedLinkBrandMark' : 'MedLinkBrandMark2'}/>
          <span><strong>{t.brand}</strong><small>{t.tagline}</small></span></div>
        <p className="landing-sample-pill"><SampleIcon name="allergy"/>{t.pill}</p>
      </div>
      <div className="landing-sample-card landing-sample-identity">
        <strong>{translate('Sample Patient')}</strong><small>{t.provided}</small>
      </div>
      <div className="landing-sample-card landing-sample-blood">
        {title('blood', t.bloodType)}<p className="landing-sample-blood-value"><bdi dir="ltr">A+</bdi></p>
      </div>
      <div className="landing-sample-card landing-sample-danger">
        {title('allergy', t.allergies)}
        <ul className="landing-sample-list">{sampleAllergies.map(([name, type, severity]) => <li key={name}>
          <span><strong>{translate(name)}</strong><small>{t.allergyType[type]}</small></span>
          <span className={`landing-sample-severity is-${severity.toLowerCase()}`}>{t.severity[severity]}</span>
        </li>)}</ul>
      </div>
      <div className="landing-sample-card">
        {title('condition', t.conditions)}<p className="landing-sample-strong">{t.condition['High Blood Pressure']}</p>
      </div>
      <div className="landing-sample-card">
        {title('pill', t.medications)}
        <p className="landing-sample-strong">{translate('Amlodipine')}</p><p className="landing-sample-sub">{translate('5 mg · Once daily')}</p>
      </div>
      <div className="landing-sample-card">
        {title('phone', t.contacts)}
        <p className="landing-sample-relation">{t.relation.Sibling}</p>
        <p className="landing-sample-call"><SampleIcon name="phone"/>
          <span><strong>{t.call}{' '}<bdi>{translate('Sample Contact')}</bdi></strong><bdi dir="ltr">+1 202 555 0100</bdi></span></p>
      </div>
      <div className="landing-sample-card landing-sample-notice">
        {title('info', t.noticeTitle)}<p>{t.notice}</p>
      </div>
      <p className="landing-sample-note">{translate('Patient-provided information · Demo profile')}</p>
    </div>
  </div>;
}

// Landing keeps a shareable ?lang= URL, but the choice lives in the shared language core so every route follows it.
function LanguageLink() {
  const isArabic = useLanguage() === 'ar';
  const next = isArabic ? 'en' : 'ar';
  const href = appPath('/') + '?lang=' + next;
  return <a className="landing-language animated-link" href={href} lang={next} hrefLang={next}
    onClick={event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      history.replaceState(history.state, '', url);
      setLanguage(next);
    }}>{isArabic ? 'English' : 'العربية'}</a>;
}

function NavLabel({ children }) {
  return <span className="landing-nav-label">
    <span>{children}</span>
    <span aria-hidden="true">{children}</span>
  </span>;
}

function Landing() {
  const translate = useT();
  const isArabic = useLanguage() === 'ar';
  useEffect(() => { document.title = translate('MedLink | Emergency medical profile'); }, [isArabic]);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef(null);
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = event => {
      if (!menuButton.current?.closest('header')?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [menuOpen]);
  const sampleDialog = useRef(null);
  const showSample = () => sampleDialog.current.showModal();
  return <div className="landing" id="home">
    <a className="landing-skip" href="#landing-content">{translate('Skip to content')}</a>
    <header className="landing-header" onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
    }} onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        menuButton.current.focus();
      }
    }}>
      <div className="landing-nav-shell">
        <Logo/>
        <button className="landing-menu-toggle" type="button" ref={menuButton}
          aria-label={translate('Main navigation')} aria-expanded={menuOpen} aria-controls="landing-links"
          onClick={() => setMenuOpen(open => !open)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d={menuOpen ? 'M5 5L19 19M5 19L19 5' : 'M3 6H21M3 12H21M3 18H21'} stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>
        <nav id="landing-links" onClick={() => setMenuOpen(false)} className="landing-nav" aria-label={translate('Main navigation')}>
          <a href="#home"><NavLabel>{translate('Home')}</NavLabel></a>
          <a href="#features"><NavLabel>{translate('Features')}</NavLabel></a>
          <a href="#how-it-works"><NavLabel>{translate('How it works')}</NavLabel></a>
          <a href="#privacy"><NavLabel>{translate('Privacy')}</NavLabel></a>
        </nav>
        <div className="landing-nav-actions">
          <LanguageLink/>
          <a className="landing-cta landing-cta-nav" href={paths.register}><NavLabel>{translate('Create account')}</NavLabel></a>
        </div>
      </div>
    </header>
    <main id="landing-content">
      <section className="landing-hero landing-wrap" aria-labelledby="landing-title">
        <NfcCard/>
        <div className="landing-hero-copy">
          <MaskedHeading id="landing-title" lines={[translate('Emergency info.'), translate('One NFC tap away.')]}/>
          <p>{translate('Share selected medical information via NFC. Responders need a compatible phone and internet access.')}</p>
          <div className="landing-actions">
            <a className="landing-secondary star-border" href="#how-it-works">{translate('See how it works')}</a>
          </div>
        </div>
      </section>
      <section className="landing-features" id="features" aria-labelledby="features-title">
        <div className="landing-wrap">
          <header className="landing-section-header">
            <ScrollReveal id="features-title">{translate('What MedLink does')}</ScrollReveal>
            <p>{translate('Prepare essential medical information and make it accessible through a dedicated NFC-linked emergency profile.')}</p>
          </header>
          <div className="landing-feature-grid">
            {features.map(([icon, label, description]) => <BackgroundBox as="article" key={label} id={label === 'AI Risk Indicator' ? 'ai-risk' : undefined} className="landing-feature-box">
              <Art name={icon}/><h3>{translate(label)}</h3><p>{translate(description)}</p>
            </BackgroundBox>)}
          </div>
        </div>
      </section>
      <section className="landing-responders" id="responders" aria-labelledby="responders-title">
        <div className="landing-wrap">
          <h2 id="responders-title"><span>{translate('What')}</span>{' '}{translate('responders can see')}</h2>
          <div className="landing-responders-grid">
            <SampleProfile/>
            <div className="landing-disclosure">
              <div className="landing-disclosure-columns">
                <div><h3>{translate('Stays private')}</h3><ul>
                  {['Full private medical record', 'AI assessment results', 'Clinical indicators used by the AI model', 'Surgical history', 'Unshared contacts', 'Account details'].map(item => <li key={item}>{translate(item)}</li>)}
                </ul></div>
                <div><h3>{translate('Can be shared')}</h3><ul>
                  {['Blood type', 'Allergies', 'Conditions & medications', 'Shared emergency contacts', 'Note for responders'].map(item => <li key={item}>{translate(item)}</li>)}
                </ul></div>
              </div>
              <button type="button" className="landing-cta landing-cta-sample" onClick={showSample}>{translate('View sample')}</button>
            </div>
          </div>
        </div>
      </section>
      <section className="landing-how" id="how-it-works" aria-labelledby="how-title">
        <div className="landing-wrap">
          <header className="landing-section-header"><ScrollReveal id="how-title">{translate('How MedLink works')}</ScrollReveal>
            <p>{translate('Create your profile, link your NFC tag, and check what responders can see.')}</p></header>
          <div className="landing-how-grid">
            <ol className="landing-steps">
              {steps.map(([label, description], index) => <li key={label}>
                <span className="landing-step-number" aria-hidden="true">{formatNumber(index + 1)}</span>
                {index < steps.length - 1 && <Art name="Line2" className="landing-step-line"/>}
                <div><h3>{translate(label)}</h3><p>{translate(description)}</p></div>
              </li>)}
            </ol>
            <div className="landing-phone-art">
              <Art name="Circales" className="landing-phone-wave"/>
              <SampleProfile phone/>
            </div>
          </div>
          <Art name="Vector" className="landing-dots landing-dots-start"/>
          <Art name="Vector" className="landing-dots landing-dots-end"/>
        </div>
      </section>
      <section className="landing-privacy" id="privacy" aria-labelledby="privacy-title">
        <Art name="Vector1" className="landing-privacy-wave"/>
        <div className="landing-wrap">
          <header className="landing-section-header">
            <p className="landing-eyebrow">{translate('Data Privacy & Architecture')}</p>
            <ScrollReveal id="privacy-title">{translate('Your Medical Data Deserves Privacy.')}</ScrollReveal>
            <p>{translate('MedLink separates private clinical information from the essential information displayed on the public emergency profile.')}</p>
          </header>
          <div className="landing-privacy-grid">
            {privacyCards.map(([icon, label, description, tags]) => <BackgroundBox as="article" key={label} className="landing-privacy-box">
              <span className="landing-privacy-icon"><Art name={icon}/></span><h3>{translate(label)}</h3><p>{translate(description)}</p>
              <ul>{tags.map(tag => <li key={tag}><bdi>{translate(tag)}</bdi></li>)}</ul>
            </BackgroundBox>)}
          </div>
        </div>
      </section>
      <section className="landing-ready" aria-labelledby="ready-title">
        <Art name="SvgConcentricNfcWaveArcsTopRight" className="landing-ready-wave landing-ready-wave-top"/>
        <Art name="SvgConcentricNfcWaveArcsBottomLeft" className="landing-ready-wave landing-ready-wave-bottom"/>
        <Art name="Svg" className="landing-ready-shield"/>
        <div className="landing-ready-content">
          <p className="landing-eyebrow"><Art name="Svg1"/>{translate('Emergency Readiness')}</p>
          <ScrollReveal id="ready-title">{translate('Be Ready Before It Matters.')}</ScrollReveal>
          <p>{translate('Create your MedLink account and set up your medical profile for emergency access.')}</p>
          <a className="landing-cta landing-cta-white star-border" href={paths.register}>{translate('Create account')}</a>
          <p>{translate('Already have an account?')} <a className="animated-link" href={paths.login}>{translate('Log In')}</a></p>
        </div>
      </section>
    </main>
    <footer className="landing-footer">
      <div className="landing-wrap">
        <div className="landing-footer-grid">
          <div className="landing-footer-about">
            <Logo footer/>
            <p>{translate('MedLink connects essential medical information to an NFC-linked emergency profile, helping make important details accessible when they matter most.')}</p>
            <p className="landing-demo-note">{translate('In this demo, NFC and AI results are shown as examples.')}</p>
          </div>
          {footerLinks.map(([title, links]) => <nav key={title} aria-label={translate(title)}>
            <h2>{translate(title)}</h2>
            {links.map(([label, href]) => <a className="animated-link" key={label} href={href}>{translate(label)}</a>)}
          </nav>)}
        </div>
        <Art name="Line1" className="landing-footer-divider"/>
        <div className="landing-footer-bottom">
          <div className="landing-social" aria-hidden="true"><Art name="IcBaselineFacebook"/><Art name="MdiLinkedin"/><Art name="MdiYoutube"/></div>
          <p>{translate('MedLink 2026 © All Rights Reserved')}</p>
        </div>
      </div>
    </footer>
    <dialog ref={sampleDialog} className="landing-dialog" aria-labelledby="sample-title">
      <div className="landing-dialog-header"><h2 id="sample-title">{translate('Sample emergency profile')}</h2>
        <form method="dialog"><button className="landing-secondary">{translate('Close')}</button></form>
      </div>
      <SampleProfile expanded/>
    </dialog>
  </div>;
}

createRoot(document.getElementById('root')).render(<>
  <Landing/>
  <GlobalCursor/>
</>);
