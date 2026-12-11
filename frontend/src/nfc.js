// Phase 4 NFC helpers. Pure functions plus thin Web NFC wrappers: no Firebase, no storage, no logging.
// The emergency URL is a bearer link (https://<host>/e/#<token>): never log, persist or send it.
// Same pattern as emergency-data.js (kept separate so this module stays Firebase-free).
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const isToken = token => typeof token === 'string' && TOKEN_PATTERN.test(token);

export function emergencyUrl(token, { origin = location.origin, base = import.meta.env.BASE_URL } = {}) {
  if (!isToken(token)) throw new TypeError('Invalid emergency token.');
  return `${origin}${base}e/#${token}`;
}

const PRIVATE_HOST = /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/;
/** True only for https on a public-looking host. localhost, IPs on private ranges and *.local never are. */
export function isCardWritableUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return false; }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.test')) return false;
  if (host.includes(':') || PRIVATE_HOST.test(host)) return false;
  return host.includes('.');
}

const PREFIXES = [[0x04, 'https://'], [0x03, 'http://']];

/** One short NDEF URI record (MB, ME, SR, TNF=well-known, type "U"). */
export function encodeNdefUri(url) {
  const match = PREFIXES.find(([, prefix]) => url.startsWith(prefix));
  const code = match ? match[0] : 0x00;
  const rest = new TextEncoder().encode(match ? url.slice(match[1].length) : url);
  const payloadLength = rest.length + 1;
  if (payloadLength > 255) throw new RangeError('The link is too long for a short NDEF record.');
  const message = new Uint8Array(4 + payloadLength);
  message.set([0xd1, 0x01, payloadLength, 0x55, code]);
  message.set(rest, 5);
  return message;
}

/** Type 2 tag TLV wrapper: NDEF message TLV (0x03) then terminator (0xFE). */
export function ndefTlv(message) {
  const header = message.length >= 255 ? [0x03, 0xff, message.length >> 8, message.length & 0xff] : [0x03, message.length];
  const out = new Uint8Array(header.length + message.length + 1);
  out.set(header);
  out.set(message, header.length);
  out[out.length - 1] = 0xfe;
  return out;
}

export const TAG_TYPES = [['NTAG213', 144], ['NTAG215', 504], ['NTAG216', 888]];
/** Which common tag types can hold this many bytes of TLV data. */
export const tagCapacity = bytes => TAG_TYPES.filter(([, size]) => bytes <= size).map(([name]) => name);

export function cardSize(url) {
  const bytes = ndefTlv(encodeNdefUri(url)).length;
  return { bytes, fits: tagCapacity(bytes) };
}

export function nfcSupport() {
  return typeof window !== 'undefined' && 'NDEFReader' in window && window.isSecureContext ? 'web-nfc' : 'manual';
}

/** Only used to tailor instructions. */
export function platformHint() {
  const ua = navigator.userAgent ?? '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export class NfcError extends Error {
  constructor(code) { super(code); this.name = 'NfcError'; this.code = code; }
}

function mapError(error, timedOut) {
  if (error instanceof NfcError) return error;
  if (timedOut) return new NfcError('timeout');
  const name = error?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return new NfcError('not-allowed');
  if (name === 'NotSupportedError') return new NfcError('not-supported');
  if (name === 'AbortError') return new NfcError('aborted');
  return new NfcError('io');
}

/** Runs `operation(signal)` with a deadline and an optional external abort signal. */
async function withDeadline(operation, { signal, timeoutMs }) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', onAbort, { once: true });
  try {
    return await operation(controller.signal);
  } catch (error) {
    throw mapError(error, timedOut);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    controller.abort(); // always stop a still-running scan or write once the operation has settled
  }
}

export function writeTag(url, { signal, timeoutMs = 30000 } = {}) {
  return withDeadline(async inner => {
    if (nfcSupport() !== 'web-nfc') throw new NfcError('not-supported');
    const reader = new NDEFReader();
    await reader.write({ records: [{ recordType: 'url', data: url }] }, { signal: inner });
  }, { signal, timeoutMs });
}

const decode = data => {
  const view = data instanceof DataView ? data : new DataView(data.buffer ?? data);
  return new TextDecoder().decode(view);
};

/** Reads the first URL record from the next tag. Resolves null for an empty or non-URL tag. */
export function readTagUrl({ signal, timeoutMs = 30000 } = {}) {
  return withDeadline(inner => new Promise((resolve, reject) => {
    if (nfcSupport() !== 'web-nfc') { reject(new NfcError('not-supported')); return; }
    const reader = new NDEFReader();
    const done = (fn, value) => { inner.removeEventListener('abort', onAbort); fn(value); };
    const onAbort = () => done(reject, Object.assign(new Error('aborted'), { name: 'AbortError' }));
    inner.addEventListener('abort', onAbort, { once: true });
    reader.addEventListener('reading', event => {
      const record = [...(event.message?.records ?? [])].find(r => r.recordType === 'url' || r.recordType === 'absolute-url');
      done(resolve, record ? decode(record.data) : null);
    }, { once: true });
    reader.addEventListener('readingerror', () => done(reject, new NfcError('io')), { once: true });
    reader.scan({ signal: inner }).catch(error => done(reject, error));
  }), { signal, timeoutMs });
}
