// Shared MedLink localisation core: one language preference for every route (landing, auth, account, assessment and /e/).
// English source text is the key, so the English UI renders exactly as before. Arabic dictionaries live in ./ar/*.js.
import { useSyncExternalStore } from 'react';
import arabic from './ar';

const storageKey = 'medlink-language';
const legacyKey = 'medlink-home-language';
const listeners = new Set();

function readStored() {
  try { return localStorage.getItem(storageKey) ?? localStorage.getItem(legacyKey); }
  catch { return null; }
}

function resolveInitial() {
  const requested = new URLSearchParams(window.location.search).get('lang');
  if (requested === 'ar' || requested === 'en') {
    try { localStorage.setItem(storageKey, requested); } catch { /* preference is optional */ }
    return requested;
  }
  return readStored() === 'ar' ? 'ar' : 'en';
}

let language = resolveInitial();

function applyDocument() {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
}
applyDocument();

export const getLanguage = () => language;
export const isArabic = () => language === 'ar';

export function setLanguage(next) {
  if (next !== 'ar' && next !== 'en') return;
  language = next;
  try { localStorage.setItem(storageKey, next); localStorage.removeItem(legacyKey); } catch { /* preference is optional */ }
  const url = new URL(window.location.href);
  if (url.searchParams.has('lang')) { url.searchParams.set('lang', next); history.replaceState(history.state, '', url); }
  applyDocument();
  listeners.forEach(listener => listener());
}

export const toggleLanguage = () => setLanguage(language === 'ar' ? 'en' : 'ar');

const missing = new Set();
if (typeof window !== 'undefined') window.__medlinkMissingArabic = missing;

// t('Save changes') or t('Hello, {name}', { name }). Unknown keys fall back to the English text and are recorded for QA.
export function t(text, values) {
  if (text == null || text === '') return text;
  let out = text;
  if (language === 'ar') {
    const hit = arabic[text];
    if (hit === undefined) missing.add(text);
    else out = hit;
  }
  return values ? out.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match)) : out;
}

function subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }

// Re-renders the calling component when the language changes; returns the current language.
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}

// Convenience hook: const t = useT(); re-renders on change.
export function useT() {
  useLanguage();
  return t;
}

// Locale-aware number/date formatting for display only (never for stored values or medical inputs).
export const formatNumber = (value, options) => new Intl.NumberFormat(language === 'ar' ? 'ar-EG' : 'en', options).format(value);
export const formatDate = (value, options) => new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en', options).format(value);
