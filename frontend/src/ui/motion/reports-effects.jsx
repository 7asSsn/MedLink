// Folder, FolderFloat, GooeyNav and CallChip: the My Reports entry, flourish, filter tabs and save status.
import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotionPref } from './use-motion';
import { useT } from '../../i18n';
import './motion.css';

/** Decorative folder glyph; its lid lifts a little on hover/focus of the surrounding control. aria-hidden: the label is the control's text. */
export function FolderGlyph({ className = '' }) {
  return <svg className={`motion-folder ${className}`.trim()} viewBox="0 0 32 28" width="30" height="26" aria-hidden="true" focusable="false">
    <path className="motion-folder-back" d="M2 6a2 2 0 0 1 2-2h8l3 3h13a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z"/>
    <path className="motion-folder-paper" d="M7 9h18v9H7Z"/>
    <path className="motion-folder-lid" d="M2 12a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2l-1.4 12.2A2 2 0 0 1 26.6 26H5.4a2 2 0 0 1-2-1.8Z"/>
  </svg>;
}

/** Brief flourish when the Reports folder opens: three generic document shapes rise and fade. Never shows report titles. */
export function FolderFloat() {
  const reduced = useReducedMotionPref();
  if (reduced) return null;
  return <span className="motion-folder-float" data-motion="folder-float" aria-hidden="true"><i/><i/><i/></span>;
}

/** Tab-like filter with a gooey active blob. Labels and click targets never move; only the aria-hidden blob layer is filtered. */
export function GooeyNav({ label, items, value, onChange }) {
  const t = useT();
  const id = useId().replace(/:/g, '');
  const root = useRef(null);
  const [blob, setBlob] = useState(null);
  useLayoutEffect(() => {
    const place = () => {
      const button = root.current?.querySelector('[aria-pressed="true"]');
      if (button) setBlob({ left: button.offsetLeft, width: button.offsetWidth, height: button.offsetHeight });
    };
    place();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (root.current) ro?.observe(root.current);
    return () => ro?.disconnect();
  }, [value, items]);
  return <div ref={root} className="motion-gooey" data-motion="gooey" role="group" aria-label={t(label)}>
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <filter id={`goo-${id}`}><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/>
        <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"/></filter>
    </svg>
    <span className="motion-gooey-layer" aria-hidden="true" style={{ filter: `url(#goo-${id})` }}>
      {blob && <i style={{ left: blob.left, width: blob.width, height: blob.height }}/>}
    </span>
    {items.map(([key, text]) => <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{t(text)}</button>)}
  </div>;
}

/** Real save status: pending while the upload is in flight, success only after it resolved, failure with the error text. */
export function CallChip({ state, pending = 'Saving…', success = 'Saved', failure = 'Not saved' }) {
  const t = useT();
  if (!state || state === 'idle') return null;
  const text = t({ pending, success, failed: failure }[state]);
  return <span className="motion-chip" data-motion="call-chip" data-state={state} aria-hidden="true">
    {state === 'pending' && <i className="motion-chip-spinner"/>}
    {state === 'success' && <svg viewBox="0 0 16 16" width="14" height="14" focusable="false"><path d="m3 8.5 3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
    {state === 'failed' && <svg viewBox="0 0 16 16" width="14" height="14" focusable="false"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>}
    {text}
  </span>;
}
