import { appPath, currentPath } from './paths';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { authenticate, watchAccount } from './auth';
import { AccountWorkflow } from './workflow';
import { Assessment } from './assessment';
import { GlobalCursor } from './ui/global-cursor';
import './styles.css';

const asset = name => appPath('/design/' + name + '.svg');
const icon = name => <img alt="" src={asset(name)} />;
const mode = ({ '/register': 'register', '/forgot-password': 'reset' })[currentPath] || 'login';
const register = mode === 'register';
const reset = mode === 'reset';
const emailDomains = ['gmail.com', 'outlook.com', 'icloud.com', 'yahoo.com'];

function Brand() {
  return <div className="brand">{icon('imgIcon')} MedLink</div>;
}

function BrandPanel() {
  const benefits = ['Create a medical profile', 'Link an NFC card', 'Responders see only what they need'];
  return <aside><Brand/><img className="shield" src={asset('imgIcon4')} alt=""/>
    <div className="brand-content"><h2>Your medical information, ready when it matters</h2>
      <ul>{benefits.map((item, i) => <li key={item}><span>{icon('imgIcon' + (i + 1))}</span>{item}</li>)}</ul>
    </div><div className="spacer"/></aside>;
}

function Field({ label, name, type = 'text', placeholder, autoComplete }) {
  const [shown, setShown] = useState(false);
  return <div className="field"><label htmlFor={name}>{label}</label><div className="input-wrap">
    <input id={name} name={name} required type={shown ? 'text' : type} placeholder={placeholder}
      autoComplete={autoComplete} minLength={register && type === 'password' ? 8 : undefined}/>
    {type === 'password' && <button type="button" className="eye" aria-label={(shown ? 'Hide ' : 'Show ') + label.toLowerCase()}
      aria-pressed={shown} onClick={() => setShown(!shown)}/>}
  </div>{register && name === 'password' && <small>At least 8 characters, a number and a symbol</small>}</div>;
}

function EmailField() {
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
    <label htmlFor="email">Email</label>
    <input ref={input} id="email" name="email" type="email" inputMode="email" autoComplete="email"
      autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="you@example.com" required
      onFocus={event => setAddress(event.currentTarget.value)}
      onChange={event => setAddress(event.currentTarget.value)}/>
    {suggestions.length > 0 && <div className="email-suggestions" role="group" aria-label="Email domain suggestions">
      {suggestions.map(domain => <button key={domain} type="button"
        onMouseDown={event => event.preventDefault()} onClick={() => choose(domain)}>
        @{domain}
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
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fields) {
    if (busy) return;
    if (register && (fields.password !== fields.confirm || !/\d/.test(fields.password) || !/[^\w\s]/.test(fields.password))) {
      setMessage('Check the password requirements and confirm both passwords match.'); return;
    }
    setBusy(true); setMessage('');
    try {
      const result = await authenticate(mode, fields);
      if (result) setMessage(result);
      else location.replace(appPath('/account'));
    }
    catch (error) {
      setMessage(authErrors[error.code] ?? 'Unable to complete this request. Please try again.');
    }
    finally { setBusy(false); }
  }
  const title = reset ? 'Reset your password' : register ? 'Create your account' : 'Welcome back';
  return <main className={mode}>{!reset && <BrandPanel/>}<section>
    {reset && <Brand/>}
    {!reset && <div className="mobile system-bar" aria-hidden="true">9:41 <span>{['imgCellularConnection','imgWifi','imgBattery'].map(x=><img key={x} alt="" src={asset(x)}/>)}</span></div>}
    <div className="card"><header><h1><span className="desktop">{title}</span><span className="mobile">{reset ? title : register ? 'Sign Up' : 'Sign In'}</span></h1>
    <p>{reset ? 'Enter your email and we will send you a reset link.' : register ? 'Start your emergency medical profile.' : 'Log in to manage your medical profile.'}</p></header>
    <form onSubmit={e=>{e.preventDefault();run(Object.fromEntries(new FormData(e.currentTarget)));}}>
    {register && <Field label="Full name" name="name" placeholder="Your full name" autoComplete="name"/>}
    <EmailField/>
    {!reset && <Field label="Password" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}/>}
    {register && <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password"/>}
    {mode==='login' && <a className="forgot desktop animated-link" href={appPath('/forgot-password')}>Forgot password?</a>}
    <button className="primary star-border" disabled={busy}><span className="desktop">{reset ? 'Send reset link' : register ? 'Create account' : 'Log in'}</span><span className="mobile">{reset ? 'Send reset link' : register ? 'Sign Up' : 'Sign In'}</span></button>
    </form>
    <div className="switch">{reset ? <a className="animated-link" href={appPath('/login')}>Back to log in</a> : register ? <>Already have an account? <a className="animated-link" href={appPath('/login')}>Log in</a></> : <><span className="desktop">New to MedLink? <a className="animated-link" href={appPath('/register')}>Create an account</a></span><span className="mobile">Dont have any account? <a className="animated-link" href={appPath('/register')}>Sign up</a></span></>}</div>
    <div role="status">{message}</div></div></section></main>;
}

function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => watchAccount(setUser), []);
  const onAccount = currentPath === '/account';
  useEffect(() => {
    if (onAccount && user === null) location.replace(appPath('/login'));
    if (!onAccount && user && !reset && mode === 'login') location.replace(appPath('/account'));
  }, [onAccount, user]);
  if (user === undefined || (onAccount && !user)) return null;
  return onAccount ? <AccountWorkflow key={user.uid} user={user}/> : <AuthScreen/>;
}

createRoot(document.getElementById('root')).render(<>
  {currentPath === '/assessment' ? <Assessment/> : <App/>}
  <GlobalCursor/>
</>);
