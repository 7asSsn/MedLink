// Phase 4: patient "NFC & Emergency" management screen (owner-only account screen).
// The NFC card and QR code both carry the same bearer URL (https://<host>/e/#<token>). The token is
// held in memory only: never logged, stored, or sent anywhere except the clipboard (explicit Copy),
// the QR image, the Web NFC write call and the owner's own "open" link.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { appPath } from './paths';
import { pagesPreview } from './auth';
import { DashboardNav } from './dashboard';
import { readProfile } from './patient-data';
import { EmergencyDataError, readEmergencyProfile, rotateEmergencyToken, withdrawEmergencyConsent } from './emergency-data';
import { ConfirmDialog } from './emergency-visibility';
import { cardSize, emergencyUrl, isCardWritableUrl, nfcSupport, platformHint, readTagUrl, writeTag } from './nfc';
import './patient-pages.css';
import './emergency-visibility.css';
import './nfc-screen.css';

const REQUEST_TIMEOUT_MS = 15_000;
const SLOW_WRITE_MS = 8_000;
const MASK = '••••••••••••••••';
const Icon = ({ asset }) => <img src={appPath('/design/' + asset + '.svg')} alt=""/>;

function withTimeout(request) {
  let timer;
  return Promise.race([request, new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'nfc/timeout' })), REQUEST_TIMEOUT_MS);
  })]).finally(() => clearTimeout(timer));
}

function loadError(error) {
  if (error?.code === 'permission-denied') return 'Access to your sharing settings was denied. Sign in again, then retry.';
  if (/timeout/.test(error?.code ?? '')) return 'The sharing service did not answer in time. Check your connection, then retry.';
  return 'Could not load your emergency link. Check your connection, then retry.';
}
const changeError = error => error instanceof EmergencyDataError ? error.message
  : 'Could not complete the change. Check your connection, then try again.';

async function loadState(uid) {
  const data = await withTimeout(readProfile(uid));
  const sharing = data?.sharing?.consent && data.sharing.token ? data.sharing : null;
  let live = null;
  if (sharing) {
    try { live = Boolean((await withTimeout(readEmergencyProfile(sharing.token)))?.profile); } catch { live = null; }
  }
  return { token: sharing?.token ?? null, fields: sharing?.enabledFields?.length ?? 0, live };
}

/** QR model of the URL: dark-on-white, ECC M, quiet zone 4. */
function qrModel(url) {
  const code = qrcode(0, 'M');
  code.addData(url);
  code.make();
  return { count: code.getModuleCount(), dark: (r, c) => code.isDark(r, c) };
}
function QrCode({ url, label }) {
  const { path, size } = useMemo(() => {
    const model = qrModel(url);
    const runs = [];
    for (let r = 0; r < model.count; r++) {
      for (let c = 0; c < model.count; c++) {
        if (!model.dark(r, c)) continue;
        let end = c;
        while (end + 1 < model.count && model.dark(r, end + 1)) end++;
        runs.push(`M${c + 4} ${r + 4}h${end - c + 1}v1h-${end - c + 1}z`);
        c = end;
      }
    }
    return { path: runs.join(''), size: model.count + 8 };
  }, [url]);
  return <svg className="nfc-qr" viewBox={`0 0 ${size} ${size}`} role={label ? 'img' : undefined} aria-label={label}
    aria-hidden={label ? undefined : true} shapeRendering="crispEdges">
    <rect width={size} height={size} fill="#fff"/><path d={path} fill="#000"/>
  </svg>;
}
function downloadQrPng(url) {
  const model = qrModel(url);
  const scale = 10;
  const size = (model.count + 8) * scale;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#000';
  for (let r = 0; r < model.count; r++) for (let c = 0; c < model.count; c++) {
    if (model.dark(r, c)) ctx.fillRect((c + 4) * scale, (r + 4) * scale, scale, scale);
  }
  canvas.toBlob(blob => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'medlink-emergency-qr.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }, 'image/png');
}

const writeMessages = {
  'not-allowed': 'NFC permission was denied or NFC is turned off. Turn on NFC in your phone settings, allow the prompt, then try again.',
  'not-supported': 'This browser cannot write NFC cards. Use the NFC Tools steps below instead.',
  timeout: 'No card was detected in time. Hold the card flat against the back of your phone and try again.',
  aborted: 'Writing was cancelled.',
  io: 'The card could not be written. It may be locked, read-only or too small. Try another card, or hold it flat against the back of your phone.',
};
const testMessages = {
  'not-allowed': 'NFC permission was denied or NFC is turned off. Turn on NFC, allow the prompt, then try again.',
  'not-supported': 'This browser cannot read NFC cards. Tap the card with your phone camera or NFC reader instead.',
  timeout: 'No card was detected in time. Hold the card flat against the back of your phone and try again.',
  aborted: 'Scan cancelled.',
  io: 'The card could not be read. Try again, holding it flat and still.',
};

function ManualSteps({ platform, dev }) {
  const where = platform === 'ios' ? 'Hold the card near the top of your iPhone.' : 'Hold the card to the back of your phone, near the NFC antenna.';
  const steps = <div className="nfc-manual">
    <ol>
      <li>Open the <strong>NFC Tools</strong> app on your phone.</li>
      <li>Copy your emergency link with the <strong>Copy link</strong> button above, or open this page on the phone.</li>
      <li>Choose <strong>Write</strong>, then <strong>Add a record</strong>, then <strong>URL / URI</strong>.</li>
      <li>Paste the link, then tap <strong>Write</strong>.</li>
      <li>{where} Wait for the “written” confirmation.</li>
    </ol>
    <p className="nfc-warn"><strong>Do not lock or password-protect the card</strong> unless you accept that it can never be rewritten.
      Skip locking while you are testing, so you can replace the link later.</p>
    <p>Recommended cards: NTAG215 or NTAG216.</p>
  </div>;
  return dev ? <>
    <p className="nfc-dev" role="note"><strong>Do not write this development link to a card.</strong> Open MedLink from your real https address to get a link you can write.</p>
    <details className="nfc-details"><summary>NFC Tools steps for a real https link</summary>{steps}</details>
  </> : steps;
}

export function NfcEmergency({ user, move }) {
  const [state, setState] = useState({ status: pagesPreview ? 'preview' : 'loading' });
  const [failure, setFailure] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [copy, setCopy] = useState('idle');
  const [write, setWrite] = useState({ phase: 'idle' });
  const [scan, setScan] = useState({ phase: 'idle' });
  const [busy, setBusy] = useState(null);
  const [slow, setSlow] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const [revoked, setRevoked] = useState(false);
  const writeAbort = useRef(null);
  const scanAbort = useRef(null);
  const [qrShown, setQrShown] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const urlBox = useRef(null);
  const noticeRef = useRef(null);
  const replaceButton = useRef(null);
  const revokeButton = useRef(null);
  const focusNotice = useRef(false);
  const inFlight = useRef(false);
  const ids = useId();

  async function load() {
    if (pagesPreview) return false;
    setState(previous => ({ ...previous, status: previous.token !== undefined ? 'refreshing' : 'loading' }));
    setFailure('');
    try {
      const next = await loadState(user.uid);
      setState({ status: 'ready', ...next });
      setUnconfirmed(false);
      return next;
    } catch (error) {
      setState(previous => ({ ...previous, status: previous.token !== undefined ? 'ready' : 'error' }));
      setFailure(loadError(error));
      return false;
    }
  }
  useEffect(() => { load(); return () => { writeAbort.current?.abort(); scanAbort.current?.abort(); }; }, [user.uid]);

  const url = useMemo(() => state.token ? emergencyUrl(state.token) : null, [state.token]);
  // A new link invalidates earlier write and test results, and hides the previous reveal.
  useEffect(() => { setWrite({ phase: 'idle' }); setScan({ phase: 'idle' }); setRevealed(false); setCopy('idle'); setQrShown(false); }, [url]);
  useEffect(() => {
    if (copy === 'failed' && revealed && urlBox.current) {
      const range = document.createRange();
      range.selectNodeContents(urlBox.current);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
  }, [copy, revealed]);
  useEffect(() => {
    if (!busy && !dialog && focusNotice.current) { focusNotice.current = false; noticeRef.current?.focus(); }
  }, [busy, dialog, notice]);

  const support = nfcSupport();
  const platform = platformHint();
  const writable = url ? isCardWritableUrl(url) : false;
  const devLink = Boolean(url) && !writable;
  const canWrite = writable || (devLink && import.meta.env.DEV);
  const size = url ? cardSize(url) : null;
  const published = state.token !== undefined && state.token !== null;
  const liveMissing = published && state.live === false;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy('copied');
      setTimeout(() => setCopy(current => current === 'copied' ? 'idle' : current), 4000);
    } catch {
      setCopy('failed');
      setRevealed(true);
    }
  }

  async function startWrite() {
    if (!canWrite || write.phase === 'waiting' || scan.phase === 'waiting') return;
    const controller = writeAbort.current = new AbortController();
    setWrite({ phase: 'waiting' });
    try {
      await writeTag(url, { signal: controller.signal });
      setWrite({ phase: 'done' });
    } catch (error) { setWrite({ phase: 'error', code: error.code ?? 'io' }); }
  }
  async function startScan() {
    if (!canWrite || scan.phase === 'waiting' || write.phase === 'waiting') return;
    const controller = scanAbort.current = new AbortController();
    setScan({ phase: 'waiting' });
    try {
      const found = await readTagUrl({ signal: controller.signal });
      setScan({ phase: found === null ? 'empty' : found === url ? 'match' : 'mismatch' });
    } catch (error) { setScan({ phase: 'error', code: error.code ?? 'io' }); }
  }
  const cancelWrite = () => writeAbort.current?.abort();
  const cancelScan = () => scanAbort.current?.abort();

  async function change(kind) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    setSlow(false);
    setDialogError('');
    const slowTimer = setTimeout(() => setSlow(true), SLOW_WRITE_MS);
    const previousToken = state.token;
    try {
      if (kind === 'replace') await rotateEmergencyToken(user.uid);
      else await withdrawEmergencyConsent(user.uid);
    } catch (error) {
      clearTimeout(slowTimer);
      // The write was rejected: re-read to show what is really stored before saying anything about it.
      const current = await load();
      const unchanged = current && current.token === previousToken;
      setDialogError(changeError(error) + (unchanged ? ' Nothing was changed: your current card and QR code still work.' : ''));
      inFlight.current = false; setBusy(null); setSlow(false);
      return;
    }
    clearTimeout(slowTimer);
    const next = await load();
    inFlight.current = false; setBusy(null); setSlow(false);
    setDialog(null);
    focusNotice.current = true;
    if (kind === 'replace') {
      if (!next) setUnconfirmed(true);
      setNotice(next ? { tone: 'success', title: 'New link created',
        text: 'Your old card and old QR codes stopped working. Write the new link to your card now, then test it.' }
        : { tone: 'warning', title: 'Link replaced, result not confirmed', text: 'Your change was sent but the new link could not be loaded. Retry to check the current state.' });
    } else {
      setRevoked(true);
      if (!next) {
        setUnconfirmed(true);
        setNotice({ tone: 'warning', title: 'Sharing stop sent, result not confirmed', text: 'Link, card and QR controls are hidden until the current state is confirmed. Retry to check.' });
      } else setNotice(null);
    }
  }

  // At-a-glance state. "Link on" is only claimed when the public read succeeded.
  let summary = null;
  if (state.status === 'ready' || state.status === 'refreshing') {
    summary = busy ? { tone: 'info', title: busy === 'replace' ? 'Replacing your link…' : 'Stopping sharing…', text: 'Keep this page open. Controls unlock when the change is confirmed.' }
      : !published && revoked ? { tone: 'neutral', title: 'Sharing stopped', text: 'Every card and QR code now shows the generic “unavailable” page.' }
      : !published ? { tone: 'neutral', title: 'Sharing is off', text: 'Your NFC card and QR code can’t open anything. A card only works after you choose what to share.' }
      : liveMissing ? { tone: 'danger', title: 'Link unavailable', text: 'Your emergency link may show nothing right now. Open Manage Visibility and save to publish again.' }
      : { tone: 'success', title: 'Emergency link on', text: `${state.fields} ${state.fields === 1 ? 'field is' : 'fields are'} shared. Anyone with your link, card or QR code can open them without signing in.` };
  }
  const summaryCard = summary && <div className={'ev-summary ev-summary--' + summary.tone} role="group" aria-labelledby={ids + 's'}>
    <span className="ev-tile ev-summary-icon"><Icon asset={published ? 'home-mobile-LucideNfc1' : 'settings-mobile-LucideLockKeyhole'}/></span>
    <div className="ev-summary-text"><p className="ev-summary-title" id={ids + 's'}>{summary.title}</p><p>{summary.text}</p></div>
  </div>;
  const noticeCard = notice && <div ref={noticeRef} tabIndex={-1} role="status" className={'nfc-notice nfc-notice--' + notice.tone}>
    <strong>{notice.title}</strong><span>{notice.text}</span>
    <button type="button" className="nfc-dismiss" aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button>
  </div>;

  const linkCard = url && <div role="region" className="ev-card nfc-card" aria-labelledby={ids + 'link'}>
    <h2 id={ids + 'link'}>Your emergency link</h2>
    <p className="ev-card-note">The link stored on your NFC card and in your QR code.</p>
    {devLink && <p className="nfc-dev" role="note"><strong>Development link.</strong> It only works on this computer or your local test network. Do not write it to a physical card.</p>}
    <div className="nfc-url-row">
      <span className="nfc-sr" id={ids + 'urllabel'}>{revealed ? 'Emergency link' : 'Emergency link, hidden'}</span>
      <code className="nfc-url" ref={urlBox} tabIndex={revealed ? 0 : undefined} aria-labelledby={ids + 'urllabel'}>
        {revealed ? url : url.slice(0, url.indexOf('#') + 1) + MASK}</code>
    </div>
    <div className="ev-actions nfc-actions">
      <button type="button" className="ev-secondary" aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>{revealed ? 'Hide link' : 'Show link'}</button>
      <button type="button" className="ev-primary" onClick={copyLink}>{copy === 'copied' ? 'Copied' : 'Copy link'}</button>
    </div>
    <p className="nfc-live" role="status">{copy === 'copied' ? 'Link copied to the clipboard.'
      : copy === 'failed' ? 'Could not copy automatically. The link is shown above and selected: copy it manually.' : ''}</p>
    <p className="nfc-bearer">Treat this link like a key: anyone who has it can open the information you share, without signing in.</p>
  </div>;

  const writeCard = url && <div role="region" className="ev-card nfc-card" aria-labelledby={ids + 'write'}>
    <h2 id={ids + 'write'}>Write to your card</h2>
    {support === 'web-nfc' ? <>
      <p className="ev-card-note">Hold a blank NFC card to the back of your phone. This writes only your link, never medical data.</p>
      <p className="nfc-pending" role="note"><strong>Pending hardware verification.</strong> Writing to a physical card has not been verified on a real device yet.</p>
      {write.phase === 'waiting' ? <div className="nfc-wait" role="status"><span className="nfc-pulse" aria-hidden="true"/>
        <p><strong>Hold the card to the back of your phone</strong><br/>Keep it still until the write finishes.</p>
        <button type="button" className="ev-secondary" onClick={cancelWrite}>Cancel</button></div>
        : <div className="ev-actions nfc-actions">
          <button type="button" className="ev-primary" disabled={!canWrite || scan.phase === 'waiting'} onClick={startWrite}>{write.phase === 'error' ? 'Try writing again' : write.phase === 'done' ? 'Write again' : 'Write to card'}</button>
        </div>}
      <div role="status" aria-live="polite">
        {write.phase === 'done' && <p className="nfc-result nfc-result--ok"><strong>The card accepted the link.</strong> This is not a test: scan the card below to check it. Physical card writing is pending hardware verification.</p>}
      </div>
      {write.phase === 'error' && <p className="nfc-result nfc-result--bad" role="alert">{writeMessages[write.code]}</p>}
      <details className="nfc-details"><summary>Write with NFC Tools instead</summary><ManualSteps platform={platform} dev={devLink}/></details>
    </> : platform === 'desktop' ? <>
      <p className="ev-card-note">This computer can’t write NFC cards.</p>
      <p>Open this page on your phone to write the card, or copy the link (or save the QR code) and move it to your phone. Then use NFC Tools to write it.</p>
      <ManualSteps platform="android" dev={devLink}/>
    </> : <>
      <p className="ev-card-note">{platform === 'ios' ? 'iPhone can’t write a card from the browser. Use the free NFC Tools app.' : 'This browser can’t write NFC cards directly. Use the NFC Tools app, or open this page in Chrome on Android.'}</p>
      <ManualSteps platform={platform} dev={devLink}/>
    </>}
    {devLink && !import.meta.env.DEV && <p className="nfc-dev">Writing is disabled for development links.</p>}
    <details className="nfc-details"><summary>Card details</summary>
      <dl className="nfc-meta"><dt>Data size</dt><dd>{size.bytes} bytes</dd>
        <dt>Fits</dt><dd>{size.fits.length ? size.fits.join(', ') : 'No common card'}</dd>
        <dt>Recommended</dt><dd>NTAG215 or NTAG216</dd></dl>
    </details>
  </div>;

  const testCard = url && <div role="region" className="ev-card nfc-card" aria-labelledby={ids + 'test'}>
    <h2 id={ids + 'test'}>Test your card</h2>
    {support === 'web-nfc' ? <>
      <p className="ev-card-note">Scan the card to check it holds your current link. Scanning never changes the card.</p>
      <p className="nfc-pending" role="note"><strong>Pending hardware verification.</strong> No physical card has been tested yet.</p>
      {scan.phase === 'waiting' ? <div className="nfc-wait" role="status"><span className="nfc-pulse" aria-hidden="true"/>
        <p><strong>Hold the card to the back of your phone</strong></p>
        <button type="button" className="ev-secondary" onClick={cancelScan}>Cancel</button></div>
        : <div className="ev-actions nfc-actions"><button type="button" className="ev-secondary" disabled={!canWrite || write.phase === 'waiting'} onClick={startScan}>{scan.phase === 'idle' ? 'Scan to verify' : 'Scan again'}</button></div>}
      <div role="status" aria-live="polite">
        {scan.phase === 'match' && <p className="nfc-result nfc-result--ok"><strong>Link matches.</strong> The scanned card holds your current link. Physical card scanning is pending hardware verification.</p>}
        {scan.phase === 'mismatch' && <p className="nfc-result nfc-result--bad"><strong>Old or different link.</strong> This card does not hold your current link. Write the link again, then re-test.</p>}
        {scan.phase === 'empty' && <p className="nfc-result nfc-result--bad"><strong>Could not read a link.</strong> The card looks empty or doesn’t hold a web link. Write your link to it, then re-test.</p>}
      </div>
      {scan.phase === 'error' && <p className="nfc-result nfc-result--bad" role="alert">{testMessages[scan.code]}</p>}
    </> : <>
      <p className="ev-card-note">MedLink can’t read the card from this device, so it can’t verify it for you.</p>
      <ol className="nfc-steps">
        <li>{platform === 'ios' ? 'On iPhone XS or later, unlock your phone and hold the card near the top of the phone. A notification should appear.' : 'Turn on NFC, unlock your phone and hold the card to its back.'}</li>
        <li>Open the notification or link. Your Emergency Medical ID should open.</li>
        <li>Check that it shows the information you chose to share.</li>
      </ol>
      <a className="ev-secondary nfc-open" href={url} target="_blank" rel="noopener noreferrer">Open my Emergency Medical ID</a>
      <p className="nfc-bearer">Use it to compare with what the card opens. Your own check is not recorded as verified.</p>
    </>}
  </div>;

  const qrCard = url && <div role="region" className="ev-card nfc-card nfc-qr-card" aria-labelledby={ids + 'qr'}>
    <h2 id={ids + 'qr'}>QR code</h2>
    <p className="ev-card-note">A fallback for phones that can’t tap a card. It opens the same link.</p>
    {qrShown && <div className="nfc-qr-frame"><QrCode url={url} label="QR code for your emergency link"/></div>}
    <div className="ev-actions nfc-actions">
      <button type="button" className="ev-secondary" aria-pressed={qrShown} onClick={() => setQrShown(!qrShown)}>{qrShown ? 'Hide QR code' : 'Show QR code'}</button>
      {qrShown && <>
        <button type="button" className="ev-secondary" onClick={() => downloadQrPng(url)}>Download QR (PNG)</button>
        <button type="button" className="ev-secondary" onClick={() => window.print()}>Print</button>
      </>}
    </div>
    <p className="nfc-warn"><strong>Anyone who can see or scan this QR code can open your shared information.</strong> Don’t post it publicly.
      Replacing or stopping the link makes this code stop working.</p>
  </div>;

  const manageCard = <div role="region" className="ev-card nfc-card" aria-labelledby={ids + 'manage'}>
    <h2 id={ids + 'manage'}>Access and privacy</h2>
    <p className="ev-card-note">Choose what the link shows, or turn it off.</p>
    <div className="ev-actions nfc-stack">
      <button type="button" className="ev-primary" onClick={() => move(13)}>Manage visibility</button>
      <button type="button" className="ev-secondary" onClick={() => move(14)}><Icon asset="home-mobile-LucideEye"/>Preview emergency profile</button>
      {published && <>
        <button type="button" ref={replaceButton} className="ev-secondary" disabled={Boolean(busy)} onClick={() => { setDialogError(''); setDialog('replace'); }}>Replace lost card</button>
        <button type="button" ref={revokeButton} className="ev-danger" disabled={Boolean(busy)} onClick={() => { setDialogError(''); setDialog('revoke'); }}>Stop sharing</button>
      </>}
    </div>
  </div>;

  let body;
  if (state.status === 'preview') {
    body = <>
      <p className="ev-notice nfc-preview-note" role="status"><strong>Preview only.</strong> This public preview has no emergency link, card writing or QR code. Below is a non-functional sample of the screen.</p>
      <div className="nfc-layout"><div className="nfc-col">
        <div className="ev-card nfc-card"><h2>Your emergency link</h2>
          <code className="nfc-url">https://example.invalid/e/#{MASK}</code>
          <p className="nfc-bearer">Sample only. In the real app this is your private link; anyone holding it can open the information you share.</p>
          <div className="ev-actions nfc-actions"><button type="button" className="ev-secondary" disabled>Show link</button><button type="button" className="ev-primary" disabled>Copy link</button></div></div>
        <div className="ev-card nfc-card"><h2>Write to your card</h2><p>Writing is available in the full app, on Android Chrome, or with NFC Tools on iPhone.</p></div>
      </div></div></>;
  } else if (state.status === 'loading') {
    body = <div className="ev-notice ev-loading" role="status" aria-label="Loading your emergency link"><span/><span/><span/><p>Loading your emergency link…</p></div>;
  } else if (state.status === 'error') {
    body = <div className="ev-notice ev-notice--error"><p role="alert">{failure}</p>
      <button type="button" className="ev-secondary" onClick={() => load()}>Retry</button></div>;
  } else if (!published) {
    body = <>{summaryCard}{noticeCard}<div className="ev-card nfc-off">
      <h2>{revoked ? 'Turning sharing on again creates a new link' : 'Turn on sharing to use a card'}</h2>
      <p>{revoked ? 'Cards and QR codes you made before stay dead, so you will need to write a new card.'
        : 'Your NFC card and QR code open the information you choose to share. Until you turn sharing on and save, there is no link to write to a card.'}</p>
      <div className="ev-actions"><button type="button" className="ev-primary" onClick={() => move(13)}>Open Manage Visibility</button></div>
    </div>{failure && <p className="ev-error" role="alert">{failure}</p>}</>;
  } else if (unconfirmed) {
    body = <>{noticeCard}<div className="ev-notice ev-notice--error"><p role="alert">{failure || 'The current sharing state could not be confirmed.'}</p>
      <button type="button" className="ev-secondary" onClick={() => load()}>Retry</button></div></>;
  } else {
    body = <>{summaryCard}{noticeCard}
      {failure && <div className="ev-error"><p role="alert">{failure}</p><button type="button" className="ev-secondary" onClick={() => load()}>Retry</button></div>}
      <div className="nfc-layout">
        <div className="nfc-col">{linkCard}{writeCard}{testCard}</div>
        <div className="nfc-col">{qrCard}{manageCard}</div>
      </div></>;
  }

  return <main className="dashboard patient-pages ev-page nfc-page">
    <DashboardNav active="NFC & Emergency" move={move}/>
    <div className="ev-content">
      <div className="nfc-screen">
        <div className="ev-topnav">
          <button type="button" className="ev-back" onClick={() => move(9)}><Icon asset="settings-mobile-LucideArrowLeft"/>Back</button>
          <span className="desktop ev-crumb">NFC &amp; Emergency</span><span className="mobile ev-crumb">NFC</span>
        </div>
        <header className="ev-heading"><h1>NFC &amp; Emergency</h1><p>Manage the card, link and QR code that open your Emergency Medical ID.</p></header>
        {body}
      </div>
      {url && qrShown && !unconfirmed && <div className="nfc-print-sheet" aria-hidden="true">
        <QrCode url={url}/>
        <p><strong>Emergency Medical ID</strong></p>
        <p>In an emergency, scan this code or tap the NFC card to open the card holder’s Emergency Medical ID.</p>
      </div>}
      <ConfirmDialog open={dialog === 'replace'} title="Replace lost card?" returnFocus={replaceButton} locked={Boolean(busy)}
        onCancel={() => { if (!busy) setDialog(null); }}
        actions={<>
          <button type="button" className="ev-secondary" data-autofocus disabled={busy === 'replace'} onClick={() => setDialog(null)}>Cancel</button>
          <button type="button" className="ev-primary" disabled={busy === 'replace'} onClick={() => change('replace')}>{busy === 'replace' ? 'Replacing…' : 'Replace link'}</button>
        </>}>
        <p>Your current card and QR code stop working immediately, for everyone who has them. You’ll get a new link to write to a new card. What you share stays the same.</p>
        {busy === 'replace' && <p role="status">{slow ? 'Still replacing… we’ll confirm when it finishes.' : 'Replacing…'}</p>}
        {dialogError && <p className="nfc-result nfc-result--bad" role="alert">{dialogError}</p>}
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'revoke'} title="Stop sharing?" returnFocus={revokeButton} locked={Boolean(busy)}
        onCancel={() => { if (!busy) setDialog(null); }}
        actions={<>
          <button type="button" className="ev-secondary" data-autofocus disabled={busy === 'revoke'} onClick={() => setDialog(null)}>Cancel</button>
          <button type="button" className="ev-danger ev-danger--solid" disabled={busy === 'revoke'} onClick={() => change('revoke')}>{busy === 'revoke' ? 'Stopping…' : 'Stop sharing'}</button>
        </>}>
        <p>Your NFC card and QR code stop opening your information immediately and show a generic “unavailable” page. If you turn sharing on again, MedLink makes a new link: old cards and QR codes stay dead.</p>
        {busy === 'revoke' && <p role="status">{slow ? 'Still stopping sharing… we’ll confirm when it finishes.' : 'Stopping…'}</p>}
        {dialogError && <p className="nfc-result nfc-result--bad" role="alert">{dialogError}</p>}
      </ConfirmDialog>
    </div>
  </main>;
}
