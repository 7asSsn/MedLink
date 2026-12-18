import { useTheme, toggleTheme } from './theme';
import { appPath, currentPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { authenticate, localVerification, useEmulators, watchAccount } from './auth';
import { AccountWorkflow } from './workflow';
import { Assessment } from './assessment';
import { GlobalCursor } from './ui/global-cursor';
import { useT, useLanguage, toggleLanguage } from './i18n';
import './styles.css';
import './theme-dark.css';

const asset = name => appPath('/design/' + name + '.svg');
const icon = name => <img alt="" src={asset(name)} />;
const mode = ({ '/register': 'register', '/forgot-password': 'reset' })[currentPath] || 'login';
const register = mode === 'register';
const reset = mode === 'reset';
// Loopback emulator demo only: reset sets the new password directly (no email). Never in builds or LAN mode.
const demoResetMode = reset && localVerification;
const emailDomains = ['gmail.com', 'outlook.com', 'icloud.com', 'yahoo.com'];

// Same visual language as the landing `.landing-language` link; out of flow so the English layout does not move.
function AuthPreferences() {
  const dark = useTheme() === "dark";
  const t = useT();
  const next = useLanguage() === 'ar' ? 'en' : 'ar';
  return <div className="auth-preferences">
    <button type="button" aria-pressed={dark} aria-label={t("Dark mode")} onClick={toggleTheme}><span aria-hidden="true">{dark ? "☀" : "☾"}</span> {t(dark ? "Light" : "Dark")}</button>
    <button type="button" className="auth-language animated-link" lang={next} onClick={toggleLanguage}>
    {next === 'ar' ? 'العربية' : 'English'}
  </button></div>;
}

// The brand and a visible "Back to home" link both return to the landing page from every auth screen.
function Brand() {
  const t = useT();
  return <a className="brand" href={appPath('/')} aria-label={t('MedLink home')}>{icon('imgIcon')} MedLink</a>;
}

function HomeLink() {
  const t = useT();
  return <a className="auth-home animated-link" href={appPath('/')}>
    <span className="auth-home-arrow" aria-hidden="true">←</span>{t('Back to home')}</a>;
}

function BrandPanel() {
  const t = useT();
  const benefits = ['Create a medical profile', 'Link an NFC card', 'Responders see only what they need'];
  return <aside><Brand/><img className="shield" src={asset('imgIcon4')} alt=""/>
    <div className="brand-content"><h2>{t('Your medical information, ready when it matters')}</h2>
      <ul>{benefits.map((item, i) => <li key={item}><span>{icon('imgIcon' + (i + 1))}</span>{t(item)}</li>)}</ul>
    </div><div className="spacer"/></aside>;
}

function Field({ label, name, type = 'text', placeholder, autoComplete }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  return <div className="field"><label htmlFor={name}>{t(label)}</label><div className="input-wrap">
    <input id={name} name={name} required type={shown ? 'text' : type} placeholder={placeholder && t(placeholder)}
      dir={type === 'password' ? 'ltr' : 'auto'} autoComplete={autoComplete} minLength={(register || demoResetMode) && type === 'password' ? 8 : undefined}/>
    {type === 'password' && <button type="button" className="eye" aria-label={t((shown ? 'Hide ' : 'Show ') + label.toLowerCase())}
      aria-pressed={shown} onClick={() => setShown(!shown)}/>}
  </div>{register && name === 'password' && <small>{t('At least 8 characters, a number and a symbol')}</small>}</div>;
}

function EmailField() {
  const t = useT();
  const input = useRef(null);
  const [address, setAddress] = useState('');
  const match = /^([^@\s]+)@([^@\s]*)$/.exec(address);
  const typedDomain = match?.[2].toLowerCase();
  const suggestions = match
    ? emailDomains.filter(domain => domain.startsWith(typedDomain) && domain !== typedDomain)
    : [];

  function choose(domain) {
    input.current.value = `${match[1]}@${domain}`;
    input.current.focus();
    setAddress('');
  }

  return <div className="field" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setAddress('');
  }}>
    <label htmlFor="email">{t('Email')}</label>
    <input ref={input} id="email" name="email" type="email" dir="ltr" inputMode="email" autoComplete="email"
      autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="you@example.com" required
      onFocus={event => setAddress(event.currentTarget.value)}
      onChange={event => setAddress(event.currentTarget.value)}/>
    {suggestions.length > 0 && <div className="email-suggestions" role="group" aria-label={t('Email domain suggestions')}>
      {suggestions.map(domain => <button key={domain} type="button"
        onMouseDown={event => event.preventDefault()} onClick={() => choose(domain)}>
        <bdi dir="ltr">@{domain}</bdi>
      </button>)}
    </div>}
  </div>;
}

const authErrors = {
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/wrong-password': 'Email or password is incorrect.',
  'auth/user-not-found': 'Email or password is incorrect.',
  'auth/invalid-login-credentials': 'Email or password is incorrect.',
  'auth/email-already-in-use': 'This email already has an account. Use Log in or reset your password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a stronger password and try again.',
  'auth/password-does-not-meet-requirements': 'Use a password that meets the requirements shown above.',
  'auth/network-request-failed': 'Could not reach Firebase. Check your connection and try again.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/operation-not-allowed': 'This sign-in method is disabled in Firebase.',
};

function AuthScreen() {
  const demoReset = demoResetMode;
  const phoneDemoReset = reset && useEmulators && !localVerification;
  const t = useT();
  const isArabic = useLanguage() === 'ar';
  useEffect(() => { document.title = t('MedLink | Patient access'); }, [isArabic]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fields) {
    if (busy) return;
    if ((register || demoReset) && (fields.password.length < 8 || fields.password !== fields.confirm || !/\d/.test(fields.password) || !/[^\w\s]/.test(fields.password))) {
      setMessage('Check the password requirements and confirm both passwords match.'); return;
    }
    setBusy(true); setMessage('');
    try {
      const result = await authenticate(mode, fields);
      if (result) setMessage(result);
      else if (mode !== 'login') location.replace(appPath('/account'));
    }
    catch (error) {
      if (error.code === 'demo/reset-unavailable') {
        setMessage('Local reset unavailable. Check the email or create a demo account.');
        return;
      }
      setMessage(authErrors[error.code] ?? 'Unable to complete this request. Please try again.');
    }
    finally { setBusy(false); }
  }
  const title = reset ? 'Reset your password' : register ? 'Create your account' : 'Welcome back';
  return <main className={mode}>{!reset && <BrandPanel/>}<section>
    <HomeLink/>
    {reset && <Brand/>}
    <div className="card"><header><h1><span className="desktop">{t(title)}</span><span className="mobile">{t(reset ? title : register ? 'Sign Up' : 'Sign In')}</span></h1>
    <p>{phoneDemoReset ? t('Local demo only. No email is sent. On the Mac running MedLink, open the reset page below. Then sign in here with the new demo password.') : demoReset ? t('Local demo only. Enter your email and a new password with at least 8 characters, a number and a symbol. No email will be sent.') : t(reset ? 'Enter your email and we will send you a reset link.' : register ? 'Start your emergency medical profile.' : 'Log in to manage your medical profile.')}</p></header>
    {phoneDemoReset ? <p dir="ltr" style={{overflowWrap:"anywhere"}}>http://127.0.0.1:5186/forgot-password</p> : <form onSubmit={e=>{e.preventDefault();run(Object.fromEntries(new FormData(e.currentTarget)));}}>
    {register && <Field label="Full name" name="name" placeholder="Your full name" autoComplete="name"/>}
    <EmailField/>
    {(!reset || demoReset) && <Field label={demoReset ? 'New password' : 'Password'} name="password" type="password" autoComplete={register || demoReset ? 'new-password' : 'current-password'}/>}
    {(register || demoReset) && <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password"/>}
    {mode==='login' && <a className="forgot animated-link" href={appPath('/forgot-password')}>{t('Forgot password?')}</a>}
    <button className="primary star-border" disabled={busy}>{demoReset ? t('Reset password and log in') : <><span className="desktop">{t(reset ? 'Send reset link' : register ? 'Create account' : 'Log in')}</span><span className="mobile">{t(reset ? 'Send reset link' : register ? 'Sign Up' : 'Sign In')}</span></>}</button>
    </form>}
    <div className="switch">{reset ? <a className="animated-link" href={appPath('/login')}>{t('Back to log in')}</a> : register ? <>{t('Already have an account?')} <a className="animated-link" href={appPath('/login')}>{t('Log in')}</a></> : <><span className="desktop">{t('New to MedLink?')} <a className="animated-link" href={appPath('/register')}>{t('Create an account')}</a></span><span className="mobile">{t('Don’t have an account?')} <a className="animated-link" href={appPath('/register')}>{t('Sign up')}</a></span></>}</div>
    <div role="status">{t(message)}</div></div>
    {/* Last in tab order so Email stays the first stop; absolutely positioned, so it still shows in the top corner. */}
    <AuthPreferences/></section></main>;
}

function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => watchAccount(setUser), []);
  const onAccount = currentPath === '/account' || (mode === 'login' && !!user);
  useEffect(() => {
    if (onAccount && user === null) location.replace(appPath('/login'));
    // Keep Firebase's in-memory session when mobile browsers block persistent storage.
    if (onAccount && user && location.pathname !== appPath('/account')) {
      history.replaceState(null, '', appPath('/account') + location.search);
    }
    if (!user && currentPath !== '/account' && location.pathname === appPath('/account')) {
      history.replaceState(null, '', appPath('/login'));
    }
  }, [onAccount, user]);
  if (user === undefined || (onAccount && !user)) return null;
  return onAccount ? <AccountWorkflow key={user.uid} user={user}/> : <><AuthScreen/><GlobalCursor/></>;
}

createRoot(document.getElementById('root')).render(<>
  {currentPath === '/assessment' ? <Assessment/> : <App/>}

</>);
