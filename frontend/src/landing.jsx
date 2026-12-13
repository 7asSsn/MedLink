import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { useT, useLanguage, setLanguage, formatNumber } from './i18n';
import { appPath } from './paths';
import { BackgroundBox } from './ui/background-box';
import { GlobalCursor } from './ui/global-cursor';
import { MaskedHeading } from './ui/masked-heading';
import { StrokeText, GradientText, ScrollFloat } from './ui/motion/text-effects';
import { ClickSpark, SwarmCursor } from './ui/motion/canvas-effects';
import { Carousel, CircularCarousel } from './ui/motion/carousels';
import { FerrofluidSpot, ScrollExpand } from './ui/motion/misc-effects';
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

const demoCards = [['Allergies', 'Penicillin · Severe'], ['Current medications', 'Metformin'], ['Emergency contact', 'Sample Contact · Mother']];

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

function NfcCard() {
  const translate = useT();
  return <div className="landing-nfc-art" aria-hidden="true">
    <div className="landing-nfc-card">
      <div className="landing-nfc-top">
        <Art name="MedLinkBrandMark1"/><strong>MedLink</strong><Art name="ContactlessWaves"/>
      </div>
      <div className="landing-nfc-chip"><span/></div>
      <div className="landing-nfc-bottom"><div><small>{translate('EMERGENCY ID')}</small><span>{translate('Tap to access profile')}</span></div><small>{translate('NFC CARD')}</small></div>
    </div>
  </div>;
}

function SampleProfile({ phone = false, expanded = false }) {
  const translate = useT();
  const records = phone ? [
    ['Blood Type', 'A+', 'LucideDroplet'],
    ['Allergies', 'Penicillin, Peanuts', 'LucideShieldAlert'],
    ['Chronic Conditions', 'Hypertension', 'LucideHeartPulse'],
    ['Current Medications', 'Amlodipine (5 mg)', 'LucidePill'],
    ['Emergency Contacts', 'Sample Contact · Brother', 'LucideUsersRound'],
    ['AI Heart Risk', 'Example result', 'LucideShieldCheck'],
  ] : [
    ['Allergies', 'Penicillin · Severe'],
    ['Current medications', 'Metformin'],
    ['Emergency contact', 'Sample Contact · Mother'],
  ];
  return <div className={`landing-sample ${phone ? 'landing-sample-phone' : ''} ${expanded ? 'landing-sample-expanded' : ''}`}>
    <div className="landing-sample-wrap">
      <div className="landing-sample-brand">
        <Art name={phone ? 'MedLinkBrandMark' : 'MedLinkBrandMark2'}/>MedLink
        {phone && <span>{translate('From NFC')}</span>}
      </div>
      <p className="landing-sample-title">{translate('Patient Medical ID')}</p>
      <p className="landing-sample-copy">{translate(phone ? 'Critical information for emergency care.' : 'Emergency information shared by the patient.')}</p>
      <div className="landing-sample-identity"><strong>{translate('Sample Patient')}</strong>{!phone && <small>{translate('Blood type')} · <bdi dir="ltr">A+</bdi></small>}</div>
      <dl className="landing-sample-records">
        {records.map(([label, value, icon]) => <div key={label}>
          {icon && <Art name={icon}/>}
          <dt>{translate(label)}</dt><dd><bdi dir="auto">{translate(value)}</bdi>{label === 'Emergency contact' && <span>{translate('Call · Prototype')}</span>}</dd>
        </div>)}
      </dl>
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

function Landing() {
  const translate = useT();
  const isArabic = useLanguage() === 'ar';
  useEffect(() => { document.title = translate('MedLink | Emergency medical profile'); }, [isArabic]);
  const sampleDialog = useRef(null);
  const showSample = () => sampleDialog.current.showModal();
  return <div className="landing" id="home">
    <a className="landing-skip" href="#landing-content">{translate('Skip to content')}</a>
    <header className="landing-header">
      <div className="landing-nav-shell">
        <Logo/>
        <nav className="landing-nav" aria-label={translate('Main navigation')}>
          <a href="#home">{translate('Home')}</a><a href="#features">{translate('Features')}</a>
          <a href="#how-it-works">{translate('How it works')}</a><a href="#privacy">{translate('Privacy')}</a>
        </nav>
        <div className="landing-nav-actions">
          <LanguageLink/>
          <a className="landing-cta landing-cta-nav star-border" href={paths.register}><Art name="Ellipse1"/>{translate('Create account')}</a>
        </div>
      </div>
    </header>
    <main id="landing-content">
      <section className="landing-hero landing-wrap" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <MaskedHeading id="landing-title" lines={[translate('Emergency info.'), translate('One NFC tap away.')]}/>
          <p>{translate('Share selected medical information via NFC. Responders need a compatible phone and internet access.')}</p>
          <div className="landing-actions">
            <a className="landing-cta landing-cta-hero star-border" href={paths.register}>{translate('Create account')} <Art name="Intersect"/></a>
            <a className="landing-secondary star-border" href="#how-it-works">{translate('See how it works')}</a>
          </div>
        </div>
        <div className="landing-hero-art"><FerrofluidSpot/><NfcCard/></div>
      </section>
      <section className="landing-features" id="features" aria-labelledby="features-title">
        <div className="landing-wrap">
          <header className="landing-section-header">
            <StrokeText id="features-title">{translate('What MedLink does')}</StrokeText>
            <p>{translate('Prepare essential medical information and make it accessible through a dedicated NFC-linked emergency profile.')}</p>
          </header>
          <Carousel label={translate('What MedLink does')} previous={translate('Previous')} next={translate('Next')} trackClassName="landing-feature-grid">
            {features.map(([icon, label, description]) => <BackgroundBox as="article" key={label} id={label === 'AI Risk Indicator' ? 'ai-risk' : undefined} className="landing-feature-box">
              <Art name={icon}/><h3>{translate(label)}</h3><p>{translate(description)}</p>
            </BackgroundBox>)}
          </Carousel>
        </div>
      </section>
      <section className="landing-responders" id="responders" aria-labelledby="responders-title">
        <div className="landing-wrap">
          <h2 id="responders-title"><span>{translate('What')}</span>{' '}<GradientText>{translate('responders can see')}</GradientText></h2>
          <div className="landing-responders-grid">
            <SampleProfile/>
            <div className="landing-disclosure">
              <div className="landing-disclosure-columns">
                <div><h3>{translate('Stays private')}</h3><ul>
                  {['Full private medical record', 'Clinical indicators used by the AI model', 'Surgical history', 'Unshared contacts', 'Account details'].map(item => <li key={item}>{translate(item)}</li>)}
                </ul></div>
                <div><h3>{translate('Can be shared')}</h3><ul>
                  {['Blood type', 'Allergies', 'Conditions & medications', 'Shared emergency contacts', 'AI risk indicator'].map(item => <li key={item}>{translate(item)}</li>)}
                </ul></div>
              </div>
              <ClickSpark className="landing-spark"><button type="button" className="landing-cta landing-cta-sample" onClick={showSample}>{translate('View sample')}</button></ClickSpark>
            </div>
          </div>
          <CircularCarousel className="landing-demo-ring" label={translate('Sample emergency profile')} previous={translate('Previous')} next={translate('Next')} items={demoCards.map(([label, value]) => <div className="landing-demo-card"><small>{translate(label)}</small><strong><bdi dir="auto">{translate(value)}</bdi></strong></div>)}/>
        </div>
      </section>
      <section className="landing-how" id="how-it-works" aria-labelledby="how-title">
        <div className="landing-wrap">
          <header className="landing-section-header"><ScrollFloat id="how-title">{translate('How MedLink works')}</ScrollFloat>
            <p>{translate('Create your profile, link your NFC tag, and check what responders can see.')}</p></header>
          <div className="landing-how-grid">
            <ol className="landing-steps">
              {steps.map(([label, description], index) => <li key={label}>
                <span className="landing-step-number" aria-hidden="true">{formatNumber(index + 1)}</span>
                {index < steps.length - 1 && <Art name="Line2" className="landing-step-line"/>}
                <div><h3>{translate(label)}</h3><p>{translate(description)}</p></div>
              </li>)}
            </ol>
            <ScrollExpand className="landing-phone-art">
              <Art name="Circales" className="landing-phone-wave"/>
              <SampleProfile phone/>
            </ScrollExpand>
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
            <h2 id="privacy-title">{translate('Your Medical Data Deserves Privacy.')}</h2>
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
      <section className="landing-ready" aria-labelledby="ready-title" data-native-cursor="true">
        <SwarmCursor/>
        <Art name="SvgConcentricNfcWaveArcsTopRight" className="landing-ready-wave landing-ready-wave-top"/>
        <Art name="SvgConcentricNfcWaveArcsBottomLeft" className="landing-ready-wave landing-ready-wave-bottom"/>
        <Art name="Svg" className="landing-ready-shield"/>
        <div className="landing-ready-content">
          <p className="landing-eyebrow"><Art name="Svg1"/>{translate('Emergency Readiness')}</p>
          <h2 id="ready-title">{translate('Be Ready Before It Matters.')}</h2>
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
          <p className="landing-credit">{translate('3D anatomy adapted from')} <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/" rel="noopener noreferrer"><bdi dir="ltr">BodyParts3D</bdi></a>{translate(', © The Database Center for Life Science, licensed under')} <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer"><bdi dir="ltr">CC Attribution 4.0 International</bdi></a></p>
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
