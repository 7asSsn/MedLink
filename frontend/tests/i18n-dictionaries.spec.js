// Arabic dictionaries: one translation per English key across all area files, no empty values (no browser needed).
import { expect, test } from '@playwright/test';

const areas = ['common', 'auth-landing', 'profile-setup', 'home-pages', 'assessment-reports', 'emergency-public'];

test('every English key has exactly one Arabic translation across the area dictionaries', async () => {
  const seen = new Map();
  for (const area of areas) {
    const dictionary = (await import(`../src/i18n/ar/${area}.js`)).default;
    for (const [key, value] of Object.entries(dictionary)) {
      expect(typeof value, `${area}: ${key}`).toBe('string');
      expect(value.trim(), `${area}: ${key} is empty`).not.toBe('');
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push([area, value]);
    }
  }
  const conflicts = [...seen].filter(([, list]) => new Set(list.map(([, value]) => value)).size > 1)
    .map(([key, list]) => `${key} → ${list.map(([area, value]) => `${area}: ${value}`).join(' | ')}`);
  expect(conflicts).toEqual([]);
  expect(seen.size).toBeGreaterThan(800);
});
