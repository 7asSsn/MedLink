// Medication catalog search: pure-module tests against the committed index. No browser, no network.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { foldText, searchMedications, MAX_RESULTS } from '../src/medication-search.js';

const index = JSON.parse(readFileSync(fileURLToPath(new URL('../public/catalog/medications.v1.json', import.meta.url)), 'utf8'));
const top = (q, kind = 'ingredient') => searchMedications(index, q).find((r) => r.kind === kind);

test('index carries provenance and plausible counts', () => {
  expect(index.meta.sources.map((s) => s.name.split(' ')[0])).toEqual(['RxNorm', 'Wikidata']);
  expect(index.meta.sources[0].md5Zip).toMatch(/^[0-9a-f]{32}$/);
  expect(index.ingredients.length).toBeGreaterThan(3000);
  expect(index.products.length).toBeGreaterThan(8000);
});

test('paracetamol and acetaminophen find the same ingredient', () => {
  const a = top('paracetamol');
  const b = top('acetaminophen');
  expect(a.rxcui).toBe(161);
  expect(b.rxcui).toBe(a.rxcui);
  expect(a.matchedOn).toBe('inn');
  expect(a.display).toBe('paracetamol');
  expect(a.usName).toBe('acetaminophen');
  expect(b.matchedOn).toBe('us');
});

test('other INN mappings resolve to the US ingredient', () => {
  expect(top('salbutamol').rxcui).toBe(top('albuterol').rxcui);
  expect(top('glibenclamide').rxcui).toBe(top('glyburide').rxcui);
  // adrenaline is not a WHO INN and Wikidata has no P2275 mapping for epinephrine: not asserted.
});

test('typo tolerance', () => {
  const r = top('amoxicilin');
  expect(r.usName).toBe('amoxicillin');
  expect(top('metformn').usName).toBe('metformin');
  expect(top('omeprazle').usName).toBe('omeprazole');
  expect(searchMedications(index, 'amx')).toEqual([]); // tokens under 4 letters match as prefixes only
  expect(top('amoxicilin').fuzzy).toBe(true);
  expect(top('amoxicillin').fuzzy).toBe(false);
});

test('Arabic normalisation folds harakat, tatweel and letter variants', () => {
  expect(foldText('أَمُوكْسِيسِيلِّين')).toBe(foldText('اموكسيسيلين'));
  expect(foldText('إيبوبروفين')).toBe(foldText('ايبوبروفين'));
  expect(foldText('باراســيتامول')).toBe(foldText('باراسيتامول'));
  expect(foldText('ة')).toBe(foldText('ه'));
  expect(foldText('ى')).toBe(foldText('ي'));
  expect(foldText('Café')).toBe('cafe');
});

test('Arabic names find ingredients, tagged with their source confidence', () => {
  const plain = top('باراسيتامول');
  const variant = top('الباراسيتامول');
  expect(plain.rxcui).toBe(161);
  expect(plain.matchedOn).toBe('ar');
  expect(plain.source).toContain('lower confidence'); // label, not a P2275 INN
  expect(variant.rxcui).toBe(161);
  const inn = top('كلاريثروميسين'); // P2275 Arabic INN
  expect(inn.usName).toBe('clarithromycin');
  expect(inn.source).toContain('P2275');
  expect(top('كلاريثروميسين'.replace('ي', 'ى')).rxcui).toBe(inn.rxcui);
});

test('results are capped and nonsense returns nothing', () => {
  expect(searchMedications(index, 'tablet').length).toBeLessThanOrEqual(MAX_RESULTS);
  expect(searchMedications(index, 'mg', { limit: 50 }).length).toBeLessThanOrEqual(MAX_RESULTS);
  expect(searchMedications(index, 'zzqxkjw')).toEqual([]);
  expect(searchMedications(index, '')).toEqual([]);
  expect(searchMedications(index, 'a')).toEqual([]);
  expect(searchMedications(null, 'metformin')).toEqual([]);
});

test('products expose strength and form separately, and are reachable by INN name', () => {
  const r = searchMedications(index, 'metformin 500').find((x) => x.kind === 'product');
  expect(r.strength).toContain('500 MG');
  expect(r.form).toMatch(/Tablet/);
  expect(r.display).not.toMatch(/\bTablet\b/);
  expect(r.display).not.toMatch(/\d+ MG/);
  const viaInn = searchMedications(index, 'paracetamol 500').find((x) => x.kind === 'product');
  expect(viaInn.matchedOn).toBe('inn');
  expect(viaInn.usName).toBe('acetaminophen');
  expect(viaInn.strength).toContain('500 MG');
});

test('ten common generics are found by English name', () => {
  for (const name of ['paracetamol', 'amoxicillin', 'metformin', 'omeprazole', 'salbutamol', 'diclofenac', 'ibuprofen', 'atorvastatin', 'amlodipine', 'glibenclamide']) {
    const r = top(name);
    expect(r, name).toBeTruthy();
    expect(foldText(r.display), name).toBe(name);
  }
});

test('brand queries never drift onto unrelated drugs: no hit, or only rows flagged as fuzzy', () => {
  for (const brand of ['panadol', 'nexium', 'xanax', 'valium']) {
    const hits = searchMedications(index, brand);
    for (const h of hits) {
      expect(h.fuzzy, `${brand} -> ${h.display}`).toBe(true);
      expect(foldText(h.display)[0], `${brand} -> ${h.display}`).toBe(brand[0]); // first letter must agree
    }
  }
  expect(searchMedications(index, 'panadol')).toEqual([]);
  expect(searchMedications(index, 'xanax')).toEqual([]);
  expect(searchMedications(index, 'valium')).toEqual([]);
});

test('single-ingredient products carry the INN so they can be shown as "paracetamol 500 mg"', () => {
  const p = searchMedications(index, 'acetaminophen 500').find((x) => x.kind === 'product' && x.strength === '500 MG');
  expect(p.innName).toBe('paracetamol');
  const salt = searchMedications(index, 'metformin hydrochloride').find((x) => x.kind === 'product');
  expect(salt.innName).toBe('');
});
