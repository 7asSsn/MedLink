// newId() must work where crypto.randomUUID is unavailable (plain-HTTP LAN staging).
import { expect, test } from '@playwright/test';
import { newId } from '../src/ids.js';

test('newId falls back to getRandomValues and still yields a v4 UUID that fits the photo-id pattern', () => {
  const real = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: array => real.getRandomValues(array) } });
  try {
    expect(globalThis.crypto.randomUUID).toBeUndefined();
    const ids = Array.from({ length: 50 }, () => newId());
    for (const id of ids) {
      expect(id).toHaveLength(36);
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(`photo-${id}`).toMatch(/^photo-[A-Za-z0-9-]{8,64}$/);
    }
    expect(new Set(ids).size).toBe(50);
  } finally {
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: real });
  }
});

test('newId uses randomUUID when it exists', () => {
  expect(newId()).toMatch(/^[0-9a-f-]{36}$/);
});
