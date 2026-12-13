// SloshGauge, ScrollExpand, FerrofluidSpot and AnatomyTurntable.
import React, { useEffect, useRef, useState } from 'react';
import Ferrofluid from '../ferrofluid';
import { useFinePointer, useInView, useReducedMotionPref } from './use-motion';
import { formatNumber, useT } from '../../i18n';
import './motion.css';

/** Percentage gauge whose fill has a gently sloshing surface. The value is always real text inside the gauge. */
export function SloshGauge({ value, label }) {
  useT(); // re-render on language change
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return <span className="motion-slosh" data-motion="slosh">
    <span className="motion-slosh-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={formatNumber(pct / 100, { style: 'percent' })}>
      <span className="motion-slosh-fill" style={{ width: `${pct}%` }}><i/></span>
    </span>
    <strong className="motion-slosh-text">{formatNumber(pct / 100, { style: 'percent' })}</strong>
  </span>;
}

/** Panel that grows from 92% to 100% (and squares its corners) as it scrolls into view. Normal page scroll: no pinning, no hijack. */
export function ScrollExpand({ children, className = '', ...props }) {
  const ref = useRef(null);
  const reduced = useReducedMotionPref();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return undefined;
    let frame = 0; let near = false;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (window.innerHeight - r.top) / (window.innerHeight * 0.55)));
      el.style.setProperty('--expand', String(p));
    };
    const onScroll = () => { if (!frame && near) frame = requestAnimationFrame(update); };
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => { near = entries.some(e => e.isIntersecting); if (near) onScroll(); }, { rootMargin: '200px 0px' });
    io?.observe(el); if (!io) near = true;
    window.addEventListener('scroll', onScroll, { passive: true }); update();
    return () => { cancelAnimationFrame(frame); io?.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, [reduced]);
  return <div ref={ref} data-motion="expand" className={`motion-expand ${className}`.trim()} {...props}>{children}</div>;
}

const webgl2 = () => { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; } };

/** MedLink-blue Ferrofluid for a decorative spot. Live only on a fine pointer, with WebGL2, without reduced motion and while on screen;
 *  otherwise a static CSS version of the same blue field is shown. Decorative, aria-hidden. */
export function FerrofluidSpot({ className = '' }) {
  const ref = useRef(null);
  const reduced = useReducedMotionPref();
  const fine = useFinePointer();
  const seen = useInView(ref, { once: true, threshold: 0.1 });
  const [gl] = useState(webgl2);
  const live = fine && gl && !reduced && seen;
  return <div ref={ref} data-motion="ferrofluid" data-live={live ? 'true' : 'false'} className={`motion-ferro ${className}`.trim()} aria-hidden="true">
    {live && <Ferrofluid colors={['#58a5ff', '#49c5e8', '#0a63df']} speed={0.2} scale={2.4} spikeHeight={0.55} sharpness={3} turbulence={0.6}
      fluidity={0.35} tilt={38} magnetism={0.7} brightness={0.5} mouseInteraction mouseStrength={0.5} mouseRadius={0.22} mouseDampening={0.2}
      clickPulse={false} transparent opacity={0.9} dpr={0.75}/>}
  </div>;
}

/** The Home character: a 360 degree turntable of 48 pre-rendered transparent WebP frames adapted from BodyParts3D
 *  (© DBCLS, CC BY 4.0; see frontend/THIRD-PARTY-NOTICES.md). frame i = i * (360 / frames.length) degrees around the
 *  vertical axis; frame 0 is the three-quarter default view and the still.
 *  - Home entry: one full turn (SPIN_MS, ease-out) once all frames are decoded, then it rests on frame 0. Until then the static `src` shows.
 *  - Drag (mouse, touch, pen) rotates, wrapping both ways. touch-action is pan-y, and the gesture is claimed only after a horizontal move
 *    beyond DRAG_SLOP, so vertical page scrolling on mobile still works. Arrow keys rotate when focused (Home returns to the front).
 *  - prefers-reduced-motion: no automatic spin, the front still is shown. Drag and keys stay available because they are user initiated.
 *  There is deliberately no rotation by mirroring or flipping a flat image. Without `frames` the component renders `src` still. */
const SPIN_MS = 2400;
const DRAG_SLOP = 6;
const easeOut = t => 1 - (1 - t) ** 3;

export function AnatomyTurntable({ src, frames, children }) {
  const t = useT();
  const reduced = useReducedMotionPref();
  const count = frames ? frames.length : 0;
  const enabled = count >= 24;
  const [ready, setReady] = useState(false);
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  const raf = useRef(0);
  const drag = useRef(null);
  const box = useRef(null);
  const keep = useRef([]);
  const move = next => { posRef.current = next; setPos(next); };
  const stopSpin = () => { cancelAnimationFrame(raf.current); raf.current = 0; };

  // Decode every frame first so swapping the src never flickers. With Save-Data on, nothing is fetched until the
  // user interacts (the still shows meanwhile). On narrow screens the decoded copies are released after the
  // preload (the figure is small there), so only the HTTP cache keeps the ~2 MB of WebP bytes.
  const saveData = typeof navigator !== 'undefined' && Boolean(navigator.connection?.saveData);
  const [wanted, setWanted] = useState(!saveData);
  useEffect(() => {
    if (!enabled || !wanted) return undefined;
    let live = true;
    keep.current = frames.map(url => { const img = new Image(); img.src = url; return img; });
    Promise.all(keep.current.map(img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()))).then(() => {
      if (!live) return;
      if (window.matchMedia?.('(max-width: 720px)').matches) keep.current = [];
      setReady(true);
    });
    return () => { live = false; keep.current = []; };
  }, [enabled, wanted, frames]);

  // One full turn on entry.
  useEffect(() => {
    if (!ready || reduced || saveData) return undefined;
    let start = 0;
    const tick = now => {
      start ||= now;
      const t = Math.min(1, (now - start) / SPIN_MS);
      if (t < 1) { move(easeOut(t) * count); raf.current = requestAnimationFrame(tick); } else { move(0); raf.current = 0; }
    };
    raf.current = requestAnimationFrame(tick);
    return stopSpin;
  }, [ready, reduced, count]);

  if (!enabled) return <div data-turntable="static" className="motion-turntable">{children}<img src={src} alt=""/></div>;

  const wrap = value => ((value % count) + count) % count;
  const index = wrap(Math.round(pos));
  const onPointerDown = e => {
    if (!wanted) setWanted(true);
    if (!ready || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { id: e.pointerId, x: e.clientX, from: posRef.current, claimed: false };
  };
  const onPointerMove = e => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // Mouse released outside before the drag was claimed: forget it so hovering back does not rotate.
    if (e.pointerType === 'mouse' && e.buttons === 0) { drag.current = null; return; }
    const dx = e.clientX - d.x;
    if (!d.claimed) {
      if (Math.abs(dx) < DRAG_SLOP) return;
      d.claimed = true; d.x = e.clientX; d.from = posRef.current; stopSpin();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      return;
    }
    const width = Math.max(240, box.current?.getBoundingClientRect().width || 240);
    move(wrap(d.from - ((e.clientX - d.x) / width) * count));
  };
  const endDrag = e => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    move(wrap(Math.round(posRef.current)));
  };
  const onKeyDown = e => {
    const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    if (step === undefined && e.key !== 'Home') return;
    if (!wanted) setWanted(true);
    if (!ready) { e.preventDefault(); return; } // frames still loading: the still stays and nothing is announced as rotated
    e.preventDefault(); stopSpin();
    move(e.key === 'Home' ? 0 : wrap(Math.round(posRef.current) + step));
  };
  return <div ref={box} data-turntable="frames" data-ready={ready ? 'true' : 'false'} data-frame={ready ? index : 0} className="motion-turntable"
    role="slider" tabIndex={0} aria-label={t('3D anatomy model. Drag or use the arrow keys to rotate')} aria-roledescription={t('rotation control')} aria-orientation="horizontal"
    aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(index * 360 / count)} aria-valuetext={t('{n} degrees', { n: Math.round(index * 360 / count) })}
    onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onKeyDown={onKeyDown}>
    {children}
    <img src={ready ? frames[index] : frames[0] || src} alt="" draggable={false}/>
  </div>;
}
