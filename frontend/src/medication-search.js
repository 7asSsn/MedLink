// Deterministic, dependency-free medication search over the local catalog index
// (frontend/public/catalog/medications.v1.json, built by tools/catalog/build-medication-index.mjs).
// Matches are suggestions only: this module never selects, merges or substitutes anything.
// Nothing leaves the device.

export const MAX_RESULTS = 8;

const SOURCE_RXNORM = 'RxNorm';
const SOURCE_INN = 'Wikidata INN (P2275)';
const SOURCE_AR_LABEL = 'Wikidata label (lower confidence)';

// Case/diacritic folding plus Arabic normalisation: strip harakat and tatweel, unify alef forms to
// bare alef, alef maksura to yeh, ta marbuta to heh; everything non letter/digit becomes one space.
export function foldText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Optimal-string-alignment distance (insert, delete, substitute, adjacent swap), bounded by `max`.
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

// 4-8 characters: 1 edit; 9 or more: 2 edits; shorter tokens must match as a prefix.
// The first letter must always agree, so brand names do not drift onto unrelated drugs.
const allowedEdits = (len) => (len >= 9 ? 2 : len >= 4 ? 1 : 0);

function tokenMatch(qt, ct) {
  // Arabic definite article: "الباراسيتامول" also matches "باراسيتامول".
  if (qt.startsWith('ال') && qt.length > 4) { const m = tokenMatch(qt.slice(2), ct); if (m >= 0) return m; }
  if (ct.startsWith(qt)) return 0;
  const k = allowedEdits(qt.length);
  if (!k || qt[0] !== ct[0]) return -1;
  // A typo anywhere in a word being typed: compare against the whole token and its same-length prefix.
  if (editDistance(qt, ct, k) <= k) return 1;
  if (ct.length > qt.length && editDistance(qt, ct.slice(0, qt.length), k) <= k) return 1;
  return -1;
}

// Returns the match tier for a query against one candidate, or -1: 0 prefix, 1 token prefix, 2 edit distance.
// `exact` marks a whole-string equality, ranked above plain prefixes.
function matchCandidate(qFull, qTokens, cand) {
  if (cand.text === qFull) return { tier: 0, exact: 0 };
  if (cand.text.startsWith(qFull)) return { tier: 0, exact: 1 };
  let usedEdit = false;
  for (const qt of qTokens) {
    let best = -1;
    for (const ct of cand.tokens) {
      const m = tokenMatch(qt, ct);
      if (m === 0) { best = 0; break; }
      if (m === 1) best = 1;
    }
    if (best < 0) return null;
    if (best === 1) usedEdit = true;
  }
  return { tier: usedEdit ? 2 : 1, exact: 1 };
}

const MATCH_PRIORITY = { us: 0, inn: 1, synonym: 2, ar: 3 };
const compareHits = (a, b) =>
  a.tier - b.tier || a.exact - b.exact || a.kind - b.kind || a.prio - b.prio || a.len - b.len ||
  (a.rxcui - b.rxcui) || 0;

function makeCandidate(text, matchedOn, source) {
  const folded = foldText(text);
  return folded ? { text: folded, tokens: folded.split(' '), raw: text, matchedOn, source } : null;
}

function prepare(index) {
  const forms = index.forms || [];
  const ingredients = (index.ingredients || []).map((ing) => {
    const cands = [makeCandidate(ing.n, 'us', SOURCE_RXNORM)];
    for (const s of ing.e || []) cands.push(makeCandidate(s, 'inn', SOURCE_INN));
    for (const s of ing.y || []) cands.push(makeCandidate(s, 'synonym', SOURCE_RXNORM));
    for (const s of ing.a || []) cands.push(makeCandidate(s, 'ar', SOURCE_INN));
    for (const s of ing.l || []) cands.push(makeCandidate(s, 'ar', SOURCE_AR_LABEL));
    return { ing, cands: cands.filter(Boolean) };
  });
  const byRxcui = new Map(ingredients.map((x) => [x.ing.r, x]));
  const products = (index.products || []).map((p) => {
    const strength = p.s || '';
    const form = p.f == null ? '' : forms[p.f] || '';
    const tail = [strength, form].filter(Boolean).join(' ');
    return {
      p, strength, form, tail,
      own: makeCandidate(`${p.n} ${tail}`, 'us', SOURCE_RXNORM),
    };
  });
  // Single-ingredient products also answer to the ingredient's INN, synonym and Arabic names.
  const altByProduct = [];
  for (const prod of products) {
    if (prod.p.i.length !== 1) continue;
    const owner = byRxcui.get(prod.p.i[0]);
    if (!owner) continue;
    const alts = owner.cands.filter((c) => c.matchedOn !== 'us').map((c) => ({
      ...makeCandidate(`${c.raw} ${prod.tail}`, c.matchedOn, c.source), name: c.raw,
    }));
    if (alts.length) altByProduct.push([prod, alts]);
  }
  return { ingredients, byRxcui, products, altByProduct };
}

const prepared = new WeakMap();

/** Search the loaded index. Returns at most 8 suggestions; an empty array for no or too-short input. */
export function searchMedications(index, query, { limit = MAX_RESULTS } = {}) {
  if (!index) return [];
  const qFull = foldText(query);
  if (qFull.length < 2) return [];
  const qTokens = qFull.split(' ');
  const cap = Math.max(1, Math.min(MAX_RESULTS, limit));
  let data = prepared.get(index);
  if (!data) { data = prepare(index); prepared.set(index, data); }

  const hits = [];
  const best = (cands) => {
    let top = null;
    for (const c of cands) {
      const m = matchCandidate(qFull, qTokens, c);
      if (!m) continue;
      const h = { ...m, prio: MATCH_PRIORITY[c.matchedOn], len: c.text.length, cand: c };
      if (!top || h.tier - top.tier < 0 || (h.tier === top.tier && (h.exact - top.exact < 0 || (h.exact === top.exact && h.prio < top.prio)))) top = h;
    }
    return top;
  };

  for (const { ing, cands } of data.ingredients) {
    const top = best(cands);
    if (top) hits.push({ ...top, kind: 0, rxcui: ing.r, ref: ing });
  }
  const ownHits = new Map();
  for (const prod of data.products) {
    const top = prod.own ? best([prod.own]) : null;
    if (top) { const h = { ...top, kind: 1, rxcui: prod.p.r, ref: prod }; hits.push(h); ownHits.set(prod.p.r, h); }
  }
  for (const [prod, alts] of data.altByProduct) {
    const top = best(alts);
    if (!top) continue;
    const cand = { ...top, kind: 1, rxcui: prod.p.r, ref: prod };
    const own = ownHits.get(prod.p.r);
    if (!own) hits.push(cand);
    else if (compareHits(own, cand) > 0) Object.assign(own, cand); // keep one hit per product: the better match
  }

  hits.sort(compareHits);
  return hits.slice(0, cap).map((h) => toResult(h, data, index));
}

function toResult(h, data, index) {
  const c = h.cand;
  if (h.kind === 0) {
    const ing = h.ref;
    return {
      kind: 'ingredient', rxcui: ing.r,
      display: c.matchedOn === 'us' ? ing.n : c.raw,
      usName: ing.n,
      matchedOn: c.matchedOn, strength: '', form: '', source: c.source, fuzzy: h.tier === 2,
      innNames: ing.e || [],
      arabicInn: ing.a || [],
    };
  }
  const { p, strength, form } = h.ref;
  return {
    kind: 'product', rxcui: p.r,
    display: c.matchedOn === 'us' ? p.n : c.name,
    usName: p.n,
    matchedOn: c.matchedOn, strength, form, source: c.source, fuzzy: h.tier === 2,
    // INN of a single-ingredient product whose RxNorm name is just the ingredient's US name.
    innName: p.i.length === 1 && data.byRxcui.get(p.i[0])?.ing.n === p.n ? (data.byRxcui.get(p.i[0]).ing.e?.[0] || '') : '',
    qualifier: p.q || '',
    detail: p.d || '',
    ingredients: p.i.map((r) => ({ rxcui: r, name: data.byRxcui.get(r)?.ing.n || '', inn: data.byRxcui.get(r)?.ing.e?.[0] || '' })),
  };
}

let loading = null;

/** Lazy, cached loader for the catalog index. Resolves to the index, or null on any failure (callers fall back to manual entry). */
export function loadMedicationIndex() {
  if (!loading) {
    const base = import.meta.env?.BASE_URL ?? '/';
    loading = fetch(`${base}catalog/medications.v1.json`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .catch(() => { loading = null; return null; });
  }
  return loading;
}
