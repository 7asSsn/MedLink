#!/usr/bin/env node
// Builds frontend/public/catalog/medications.v1.json from a locally extracted RxNorm Current
// Prescribable Content release plus a cached Wikidata INN file.
//
//   node tools/catalog/build-medication-index.mjs --fetch-wikidata
//   node tools/catalog/build-medication-index.mjs --rrf <dir with RXNCONSO/RXNREL/RXNSAT.RRF> \
//        [--release 2026-12-07] [--md5 <zip md5>] [--out <file>]
//
// Raw RxNorm files are read only; nothing from them is committed. No dependencies.
import { createReadStream } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const WIKIDATA_FILE = join(here, 'wikidata-inn.json');
const DEFAULT_OUT = resolve(here, '../../frontend/public/catalog/medications.v1.json');
const ENDPOINT = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'MedLink-catalog-build/1.0';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };

// ---------------------------------------------------------------- Wikidata (build time only)
const QUERIES = {
  innEnAr: `SELECT ?item ?rxcui ?v (LANG(?v) AS ?lang) WHERE {
  ?item wdt:P3345 ?rxcui .
  ?item wdt:P2275 ?v .
  FILTER(LANG(?v) IN ("en","ar"))
}`,
  labelAr: `SELECT ?item ?rxcui ?v WHERE {
  ?item wdt:P3345 ?rxcui .
  ?item rdfs:label ?v .
  FILTER(LANG(?v) = "ar")
}`,
};

async function sparql(query) {
  const url = `${ENDPOINT}?query=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/sparql-results+json' } });
  if (!res.ok) throw new Error(`Wikidata HTTP ${res.status}`);
  return (await res.json()).results.bindings;
}

async function fetchWikidata() {
  const byCui = {};
  const slot = (b) => (byCui[b.rxcui.value] ||= { q: b.item.value.split('/').pop(), enInn: [], arInn: [], arLabel: [] });
  const add = (list, v) => { v = v.trim(); if (v && !list.includes(v)) list.push(v); };
  for (const b of await sparql(QUERIES.innEnAr)) add(b.lang.value === 'ar' ? slot(b).arInn : slot(b).enInn, b.v.value);
  for (const b of await sparql(QUERIES.labelAr)) add(slot(b).arLabel, b.v.value);
  const sorted = {};
  for (const k of Object.keys(byCui).sort((a, b) => Number(a) - Number(b))) {
    const e = byCui[k];
    for (const f of ['enInn', 'arInn', 'arLabel']) e[f].sort();
    sorted[k] = e;
  }
  const out = {
    source: 'Wikidata SPARQL endpoint',
    endpoint: ENDPOINT,
    retrievedAt: new Date().toISOString().slice(0, 10),
    license: 'CC0 1.0 (Wikidata structured data)',
    userAgent: USER_AGENT,
    note: 'arInn = P2275 values tagged ar (WHO INN, higher confidence). arLabel = Arabic item label (lower confidence, not INN-verified). Arabic aliases are deliberately not fetched: they mix spelling variants with brand names. Names are copied verbatim; nothing is transliterated or invented.',
    queries: QUERIES,
    items: sorted,
  };
  await writeFile(WIKIDATA_FILE, JSON.stringify(out, null, 1) + '\n');
  console.log(`Wrote ${WIKIDATA_FILE}: ${Object.keys(sorted).length} items`);
}

// ---------------------------------------------------------------- RRF helpers
async function eachRow(file, fn) {
  const rl = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity });
  for await (const line of rl) if (line) fn(line.split('|'));
}
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

// ---------------------------------------------------------------- build
async function build() {
  const dir = opt('--rrf');
  if (!dir) throw new Error('Missing --rrf <directory containing RXNCONSO.RRF, RXNREL.RRF, RXNSAT.RRF>');
  const release = opt('--release', '2026-12-07');
  const md5 = opt('--md5', '39d54c59bc981c02b063b8f053d0bcc4');
  // Optional --zip <RxNorm_full_prescribe_*.zip>: verify the release against the MD5 NLM publishes.
  const zip = opt('--zip');
  if (zip) {
    const { createHash } = await import('node:crypto');
    const actual = createHash('md5').update(await readFile(zip)).digest('hex');
    if (actual !== md5) throw new Error(`RxNorm zip MD5 ${actual} does not match expected ${md5}`);
    console.log(`Verified RxNorm zip MD5 ${actual}`);
  }
  const out = resolve(opt('--out', DEFAULT_OUT));
  const wd = JSON.parse(await readFile(WIKIDATA_FILE, 'utf8'));

  // RXNCONSO: LAT=1 SAB=11 TTY=12 STR=14 SUPPRESS=16. RXNORM source only, not suppressed.
  const tty = new Map();            // rxcui -> TTY (IN, SCD, SCDC, DF only)
  const inName = new Map(), scdName = new Map(), scdcName = new Map(), psnName = new Map(), dfName = new Map();
  const syn = new Map();            // rxcui -> Set(SY/TMSY strings)
  await eachRow(join(dir, 'RXNCONSO.RRF'), (r) => {
    if (r[11] !== 'RXNORM' || r[16] !== 'N' || r[1] !== 'ENG') return;
    const [cui, t, str] = [r[0], r[12], r[14]];
    if (t === 'IN') { tty.set(cui, 'IN'); inName.set(cui, str); }
    else if (t === 'SCD') { tty.set(cui, 'SCD'); scdName.set(cui, str); }
    else if (t === 'PSN') psnName.set(cui, str);
    else if (t === 'SCDC') { tty.set(cui, 'SCDC'); scdcName.set(cui, str); }
    else if (t === 'DF') { tty.set(cui, 'DF'); dfName.set(cui, str); }
    else if (t === 'SY' || t === 'TMSY') { if (!syn.has(cui)) syn.set(cui, new Set()); syn.get(cui).add(str); }
  });

  // RXNREL: RXCUI1=0 REL=3 RXCUI2=4 RELA=7 SAB=10 SUPPRESS=14. Relations are stored in both
  // directions, so match on the TTYs of the two ends rather than on direction.
  const wanted = new Set(['has_dose_form', 'dose_form_of', 'consists_of', 'constitutes', 'has_ingredient', 'ingredient_of']);
  const scdForm = new Map(), scdScdc = new Map(), scdcIn = new Map();
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  await eachRow(join(dir, 'RXNREL.RRF'), (r) => {
    if (r[10] !== 'RXNORM' || r[14] === 'Y' || !wanted.has(r[7])) return;
    const a = r[0], b = r[4], ta = tty.get(a), tb = tty.get(b);
    if (!ta || !tb) return;
    const pair = (x, y, tx, ty) => (ta === tx && tb === ty) ? [a, b] : (ta === ty && tb === tx) ? [b, a] : null;
    let p;
    if ((p = pair(a, b, 'SCD', 'DF'))) push(scdForm, p[0], p[1]);
    else if ((p = pair(a, b, 'SCD', 'SCDC'))) push(scdScdc, p[0], p[1]);
    else if ((p = pair(a, b, 'SCDC', 'IN'))) push(scdcIn, p[0], p[1]);
  });

  // RXNSAT: RXCUI=0 ATN=8 SAB=9 ATV=10 SUPPRESS=11
  const strength = new Map(), scdcStrength = new Map(), human = new Set(), vet = new Set();
  await eachRow(join(dir, 'RXNSAT.RRF'), (r) => {
    if (r[9] !== 'RXNORM' || r[11] === 'Y') return;
    const t = tty.get(r[0]);
    if (t === 'SCDC') { if (r[8] === 'RXN_STRENGTH') scdcStrength.set(r[0], r[10]); return; }
    if (t !== 'SCD') return;
    if (r[8] === 'RXN_AVAILABLE_STRENGTH') strength.set(r[0], r[10]);
    else if (r[8] === 'RXN_HUMAN_DRUG') human.add(r[0]);
    else if (r[8] === 'RXN_VET_DRUG') vet.add(r[0]);
  });

  // ---- ingredients (IN)
  const ingredients = [];
  let innMapped = 0, arInnCount = 0, arLabelCount = 0, innDifferent = 0, synCount = 0;
  const wdSeen = new Set();
  for (const cui of [...inName.keys()].sort((a, b) => Number(a) - Number(b))) {
    const n = inName.get(cui);
    const e = { r: Number(cui), n };
    const w = wd.items[cui];
    const seen = new Set([fold(n)]);
    if (w) {
      wdSeen.add(cui);
      const enInn = w.enInn.filter((s) => !seen.has(fold(s)));
      if (w.enInn.length) innMapped++;
      if (enInn.length) { e.e = enInn; enInn.forEach((s) => seen.add(fold(s))); innDifferent++; }
      if (w.arInn.length) { e.a = w.arInn; arInnCount++; }
      const low = w.arLabel.filter((s) => !w.arInn.includes(s));
      if (low.length) { e.l = low; arLabelCount++; }
    }
    const sy = [...(syn.get(cui) || [])].filter((s) => {
      const f = fold(s);
      if (!f || seen.has(f) || s.length > 60 || /\d/.test(s)) return false;
      seen.add(f); return true;
    }).sort();
    if (sy.length) { e.y = sy; synCount++; }
    ingredients.push(e);
  }

  // ---- products (SCD)
  const products = [];
  let fallbackName = 0, noIngredient = 0, noStrength = 0, noForm = 0, vetOnly = 0;
  for (const cui of [...scdName.keys()].sort((a, b) => Number(a) - Number(b))) {
    if (vet.has(cui) && !human.has(cui)) { vetOnly++; continue; }
    const ings = new Set();
    for (const c of scdScdc.get(cui) || []) for (const i of scdcIn.get(c) || []) ings.add(i);
    if (!ings.size) { noIngredient++; continue; }
    const forms = [...(scdForm.get(cui) || [])].map((d) => dfName.get(d)).sort();
    const f = forms[0];
    // Components: SCDC name minus its RXN_STRENGTH suffix = ingredient label; ordered as they appear in the SCD name.
    const sname = scdName.get(cui);
    const parts = [...(scdScdc.get(cui) || [])].map((c) => {
      const full = scdcName.get(c), st = scdcStrength.get(c);
      const label = st && full.endsWith(' ' + st) ? full.slice(0, -st.length - 1) : null;
      return { label, st, pos: label ? sname.indexOf(label) : -1, full };
    }).sort((x, y) => (x.pos - y.pos) || x.full.localeCompare(y.full));
    const complete = parts.length > 0 && parts.every((x) => x.label);
    let q;
    const pname = psnName.get(cui) || sname;
    if (f) { const k = pname.lastIndexOf(f); const rest = k >= 0 ? pname.slice(k + f.length) : ''; if (rest.startsWith(', ')) q = rest.slice(2); }
    const p = { r: Number(cui), i: [...ings].map(Number).sort((a, b) => a - b) };
    if (complete) { p.n = parts.map((x) => x.label).join(' / '); p.s = parts.map((x) => x.st).join(' / '); }
    else { // fallback: whole SCD name minus the dose form; strength from RXN_AVAILABLE_STRENGTH when present
      p.n = f && sname.includes(f) ? sname.slice(0, sname.lastIndexOf(f)).trim() : sname;
      if (strength.has(cui)) p.s = strength.get(cui);
      fallbackName++;
    }
    if (!p.s) noStrength++;
    if (f) p.f = f; else noForm++;
    if (q) p.q = q;
    p._d = pname; // full PSN, kept only when the display tuple collides (below)
    products.push(p);
  }

  // Disambiguate products whose (name, strength, form, qualifier) display would be identical (RxNorm keeps
  // variants such as "Emollient Base" or "Soft Gelatin" in the name only): keep the full PSN as d.
  const tuple = (p) => [p.n, p.s, p.f, p.q].join('|');
  const groups = new Map();
  for (const p of products) { const k = tuple(p); groups.set(k, (groups.get(k) || 0) + 1); }
  let disambiguated = 0;
  for (const p of products) { if (groups.get(tuple(p)) > 1) { p.d = p._d; disambiguated++; } delete p._d; }
  // Dose forms are stored once in `forms`; product.f is an index into it.
  const forms = [...new Set(products.map((p) => p.f).filter(Boolean))].sort();
  const formIx = new Map(forms.map((f, i) => [f, i]));
  for (const p of products) if (p.f) p.f = formIx.get(p.f);

  const wdUnmatched = Object.keys(wd.items).filter((c) => !wdSeen.has(c) && wd.items[c].enInn.length).length;
  const meta = {
    schema: 1,
    generatedAt: release, // deterministic: equals the source release date, so rebuilds diff cleanly
    sources: [
      {
        name: 'RxNorm Current Prescribable Content (US National Library of Medicine)',
        release, md5Zip: md5, file: `RxNorm_full_prescribe_${release.slice(5, 7)}${release.slice(8, 10)}${release.slice(0, 4)}.zip`,
        license: 'No licence required (NLM). NLM names and RXCUIs are public domain; acknowledgement requested.',
        attribution: 'This product uses publicly available data courtesy of the U.S. National Library of Medicine (NLM), National Institutes of Health, Department of Health and Human Services. NLM is not responsible for the product and does not endorse or recommend this or any other product.',
        scope: 'SAB=RXNORM, SUPPRESS=N, ENG. Ingredients (IN) and clinical drugs (SCD). Branded products (SBD, BN), packs and multi-ingredient MIN concepts are not included.',
      },
      {
        name: 'Wikidata', retrievedAt: wd.retrievedAt, endpoint: wd.endpoint, queries: wd.queries, license: wd.license,
        attribution: 'Wikidata contributors (CC0). INN = Wikidata P2275 (WHO International Nonproprietary Name) matched by RxNorm CUI (P3345).',
        arabicConfidence: 'a = P2275 Arabic INN (higher confidence). l = Arabic Wikidata label, not INN-verified (lower confidence).',
      },
    ],
    fields: {
      ingredients: 'r=RxNorm IN rxcui, n=US name, e=INN English where different, a=Arabic INN (Wikidata P2275), l=Arabic Wikidata label that is not a P2275 value (lower confidence), y=RxNorm SY/TMSY synonyms',
      products: 'r=SCD rxcui, n=ingredient label(s) US names joined by " / " (SCDC name minus its RXN_STRENGTH), s=strength per ingredient in the same order (SCDC RXN_STRENGTH), f=index into top-level forms[] (RxNorm DF via dose_form_of), d=full PSN, only where name/strength/form/qualifier would otherwise be identical, q=qualifier after the form in the PSN (e.g. "as calcium carbonate"), i=ingredient (IN) rxcuis',
    },
    counts: {
      ingredients: ingredients.length, products: products.length,
      innMapped, innDifferentFromUs: innDifferent, arabicInn: arInnCount, arabicLabelOnly: arLabelCount,
      ingredientsWithSynonyms: synCount, wikidataInnNotInRxNormIN: wdUnmatched,
      productsDropped: { noIngredient, vetOnly }, productsWithoutStrength: noStrength, productsNameFallback: fallbackName, productsWithoutForm: noForm, productsWithFullNameDisambiguator: disambiguated, doseForms: forms.length,
    },
  };
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify({ meta, forms, ingredients, products }) + '\n');
  console.log(JSON.stringify(meta.counts, null, 1));
}

(args.includes('--fetch-wikidata') ? fetchWikidata() : build()).catch((e) => { console.error(e.message); process.exit(1); });
