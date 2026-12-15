// Light/dark theme for the patient app (auth + account screens). Loaded only by main.jsx, so the landing page and the public
// responder view (/e/) never receive data-theme and always stay light.
import { useSyncExternalStore } from 'react';

const storageKey = 'medlink-theme';
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
const listeners = new Set();

function saved() {
  try { const value = localStorage.getItem(storageKey); return value === 'dark' || value === 'light' ? value : null; }
  catch { return null; }
}
// An explicit choice wins; otherwise follow the system setting.
let theme = saved() ?? (media?.matches ? 'dark' : 'light');

function apply() {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  listeners.forEach(listener => listener());
}
apply();
media?.addEventListener?.('change', event => {
  if (saved()) return;
  theme = event.matches ? 'dark' : 'light';
  apply();
});

export function setTheme(next) {
  if (next !== 'dark' && next !== 'light') return;
  theme = next;
  try { localStorage.setItem(storageKey, theme); } catch { /* preference is optional */ }
  apply();
}

export function toggleTheme() {
  theme = theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(storageKey, theme); } catch { /* preference is optional */ }
  apply();
}

export function useTheme() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, () => theme);
}
