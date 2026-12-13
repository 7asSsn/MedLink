import React, { useEffect, useId, useRef, useState } from 'react';
import { foldText, loadMedicationIndex, searchMedications } from './medication-search';
import { t, useT } from './i18n';
import './medication-field.css';

const NAME_LIMIT = 60;
export const CATALOG_KEYS = ['rxcui', 'catalogSource', 'catalogKind'];

/** Lazy catalog state shared by every medication row: nothing is requested until a field is focused. */
export function useMedicationCatalog() {
  const [state, setState] = useState({ status: 'idle', index: null });
  const started = useRef(false);
  function load() {
    if (started.current && state.status !== 'unavailable') return;
    started.current = true;
    setState(s => ({ ...s, status: 'loading' }));
    loadMedicationIndex().then(index => setState(index ? { status: 'ready', index } : { status: 'unavailable', index: null }));
  }
  return { ...state, load };
}

const UNITS = { MG: 'mg', MCG: 'mcg', ML: 'mL', MEQ: 'mEq', UNT: 'units', ACTUAT: 'actuation', HR: 'hr' };
/** RxNorm strengths use upper-case unit codes; show them the way a patient reads them. Index data is unchanged. */
export const formatStrength = strength => String(strength ?? '').replace(/\b(MG|MCG|ML|MEQ|UNT|ACTUAT|HR)\b/g, unit => UNITS[unit]);

/** The English name the patient sees first: the INN when one exists, otherwise the US name. */
export function primaryName(r) {
  if (r.kind === 'ingredient') return r.matchedOn === 'ar' ? (r.innNames?.[0] ?? r.usName) : (r.innNames?.[0] ?? r.display);
  const base = r.matchedOn === 'ar' ? r.usName : r.display;
  return r.innName && foldText(base) === foldText(r.usName) ? r.innName : base;
}

const usesInn = r => r.matchedOn === 'inn' || foldText(primaryName(r)) !== foldText(r.usName);
const sourceLabel = r => t(r.matchedOn === 'ar'
  ? (r.source.startsWith('Wikidata INN') ? 'Arabic INN via Wikidata' : 'Arabic name unverified')
  : usesInn(r) ? (r.kind === 'product' ? 'RxNorm · INN name via Wikidata' : 'WHO INN via Wikidata') : 'RxNorm');

// Longest prefix that fits, cut only at " / " ingredient boundaries, then at spaces. Never mid-word.
function shorten(parts, sep) {
  for (let n = parts.length - 1; n >= 1; n--) {
    const text = parts.slice(0, n).join(sep);
    if (text.length <= NAME_LIMIT) return { text, omitted: parts.slice(n) };
  }
  return null;
}

/** Ingredient names in the order of the RxNorm name, INN-preferred, with salt suffixes left out. */
function ingredientNames(r) {
  const known = [...(r.ingredients ?? [])].filter(i => i.name).sort((a, b) => b.name.length - a.name.length);
  return r.detail === undefined && !known.length ? [] : r.usName.split(' / ').map(segment => {
    const hit = known.find(i => segment === i.name || segment.startsWith(i.name + ' '));
    return hit ? (hit.inn || hit.name) : segment;
  });
}

/** Text placed in the (still editable) name field, at most 60 characters. `omitted` lists ingredients that did not fit. */
export function fillText(r) {
  const name = primaryName(r);
  const strength = formatStrength(r.strength);
  const attempts = r.kind === 'ingredient' ? [[name]] : [[name, strength, r.form], [name, strength], [name]];
  for (const parts of attempts) {
    const text = parts.filter(Boolean).join(' ');
    if (text.length <= NAME_LIMIT) return { text, shortened: false, omitted: [] };
  }
  const parts = r.kind === 'product' ? ingredientNames(r) : [];
  if (parts.length > 1) {
    const all = parts.join(' / ');
    if (all.length <= NAME_LIMIT) return { text: all, shortened: false, omitted: [] };
    const cut = shorten(parts, ' / ');
    if (cut) return { ...cut, shortened: true };
  }
  const words = shorten(name.split(' '), ' ');
  return { text: words?.text ?? '', shortened: true, omitted: [] };
}

// Translated sentence with {placeholders} filled by React nodes (drug names stay as catalogued).
function tRich(text, nodes) {
  return t(text).split(/(\{\w+\})/).map((part, index) => {
    const match = /^\{(\w+)\}$/.exec(part);
    return match ? <React.Fragment key={index}>{nodes[match[1]]}</React.Fragment> : part;
  });
}

export function MedicationName({ value = '', rxcui, catalog, onType, onPick, duplicateOf }) {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [found, setFound] = useState({ query: '', items: [] });
  const [picked, setPicked] = useState(null);
  const input = useRef(null);
  const typed = value.trim();
  const showList = open && typed.length >= 2;
  const results = found.items;
  const stale = found.query !== typed; // results still belong to an earlier keystroke
  const options = showList ? [...results, { typed: true }] : [];

  useEffect(() => {
    if (!open || catalog.status !== 'ready' || typed.length < 2) { setFound({ query: typed, items: [] }); return; }
    const timer = setTimeout(() => { setFound({ query: typed, items: searchMedications(catalog.index, typed) }); setActive(-1); }, 120);
    return () => clearTimeout(timer);
  }, [typed, open, catalog.status, catalog.index]);

  function choose(option) {
    setOpen(false);
    setActive(-1);
    if (option.typed) { setPicked(null); return; }
    const fill = fillText(option);
    setPicked({ ...option, shortened: fill.shortened, omitted: fill.omitted, filled: fill.text });
    onPick({ name: fill.text, rxcui: option.rxcui, catalogSource: 'RxNorm', catalogKind: option.kind });
  }
  function keydown(event) {
    const last = options.length - 1;
    if (stale && showList && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); return; }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!showList) { setOpen(true); return; }
      setActive(a => a >= last ? 0 : a + 1);
    } else if (event.key === 'ArrowUp' && showList) {
      event.preventDefault();
      setActive(a => a <= 0 ? last : a - 1);
    } else if (event.key === 'Home' && showList && active >= 0) { event.preventDefault(); setActive(0); }
    else if (event.key === 'End' && showList && active >= 0) { event.preventDefault(); setActive(last); }
    else if (event.key === 'Enter' && showList && active >= 0) { event.preventDefault(); choose(options[active]); }
    else if (event.key === 'Escape' && showList) { event.preventDefault(); setOpen(false); setActive(-1); }
  }
  const status = catalog.status === 'loading' ? t('Loading medication catalog…')
    : catalog.status === 'unavailable' ? t('Medication catalog unavailable — type the name.') : '';
  const announce = showList && catalog.status === 'ready'
    ? t(results.length === 1 ? '1 catalog suggestion, plus use as typed.' : '{count} catalog suggestions, plus use as typed.', { count: results.length }) : '';
  const listId = `${id}-list`;
  const optionId = i => `${id}-opt-${i}`;
  const linked = rxcui !== undefined && rxcui !== null && rxcui !== '';

  return <div className="workflow-field med-combo">
    <label htmlFor={`${id}-input`}>{t('Medication Name')}</label>
    <div className="med-combo-box">
      <input ref={input} id={`${id}-input`} role="combobox" aria-autocomplete="list" aria-expanded={showList}
        aria-controls={listId} aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        aria-describedby={`${id}-help`} autoComplete="off" spellCheck="false" required maxLength={NAME_LIMIT} value={value}
        onFocus={() => { catalog.load(); setOpen(true); }}
        onBlur={() => { setOpen(false); setActive(-1); }}
        onChange={e => { setPicked(null); setActive(-1); setOpen(true); onType(e.target.value); }}
        onKeyDown={keydown}/>
      {showList && <div className="med-pop"><ul id={listId} role="listbox" aria-label={t('Medication suggestions')} aria-busy={stale} className="med-list">
        {options.map((option, i) => <li key={option.typed ? 'typed' : option.kind + option.rxcui + option.matchedOn} id={optionId(i)} role="option"
          aria-selected={i === active} className={'med-option' + (option.typed ? ' med-option-typed' : '') + (i === active ? ' is-active' : '')}
          onPointerDown={e => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => choose(option)}>
          {option.typed ? <span>{tRich('Use “{name}” as typed', { name: <bdi dir="auto">{typed}</bdi> })}</span> : <Suggestion r={option}/>}
        </li>)}
      </ul>
        {catalog.status === 'loading' && <p className="med-note">{t('Loading medication catalog…')}</p>}
        {catalog.status === 'ready' && !stale && !results.length && <p className="med-note">{t('No catalog match. You can use what you typed.')}</p>}
      </div>}
    </div>
    <p id={`${id}-help`} className="workflow-hint">{t("Search by generic (active ingredient) name in English or Arabic. Brand names aren't in the catalog yet — type them as written.")}</p>
    {status && <p role="status" className="med-status">{status}</p>}
    <span className="med-sr" role="status" aria-live="polite">{announce}</span>
    {picked && <p className="med-selected">{tRich('Filled from the catalog: {name}{detail}. Edit the text if it is not right.', {
      name: <bdi dir="auto">{picked.filled}</bdi>,
      detail: picked.kind === 'product' ? <> (RxNorm: <bdi dir="auto">{picked.detail || `${picked.usName} ${formatStrength(picked.strength)} ${picked.form}`}</bdi>)</> : null,
    })}</p>}
    {picked?.shortened && <p className="med-warning" role="status">{picked.omitted?.length ? t('Shortened to fit 60 characters — also contains: {items}. Check it.', { items: picked.omitted.join(', ') }) : t('Shortened to fit 60 characters. Check it.')}</p>}
    {!picked && linked && <p className="med-selected">{t('Linked to a catalog entry. Editing the name removes the link.')}</p>}
    {duplicateOf && <p className="med-warning" role="status">{tRich('This looks the same as {item}. Keep both only if they are different medicines or doses.', { item: <bdi dir="auto">{duplicateOf}</bdi> })}</p>}
  </div>;
}

function Suggestion({ r }) {
  const t = useT();
  const arabic = r.matchedOn === 'ar';
  const english = primaryName(r);
  const usDiffers = foldText(english) !== foldText(r.usName);
  const strength = formatStrength(r.strength);
  return <>
    <span className="med-name">
      {arabic && <><bdi dir="auto" lang="ar" className="med-ar">{r.display}</bdi> · </>}
      <bdi>{english}</bdi>
      {usDiffers && <small> · {t('US:')} <bdi>{r.usName}</bdi></small>}
    </span>
    {r.kind === 'product' && (strength || r.form) && <span className="med-product">
      {[strength, r.form].filter(Boolean).map((part, i) => <span key={i}>{part}</span>)}
    </span>}
    <small className="med-source">{sourceLabel(r)}</small>
    {r.fuzzy && <small className="med-fuzzy">{t('Not an exact match — check spelling')}</small>}
  </>;
}

export function MedicationAttribution({ catalog }) {
  const t = useT();
  if (catalog.status !== 'ready') return null;
  const sources = catalog.index.meta?.sources ?? [];
  return <details className="med-attribution">
    <summary>{t('Medication names from RxNorm (U.S. NLM) and Wikidata')}</summary>
    {sources.map(s => s.attribution && <p key={s.name}>{s.attribution}</p>)}
  </details>;
}

export const normalizedName = name => foldText(name);
