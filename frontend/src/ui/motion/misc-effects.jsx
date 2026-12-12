// SloshGauge, ScrollExpand, FerrofluidSpot and AnatomyTurntable.
import React, { useEffect, useRef, useState } from 'react';
import Ferrofluid from '../ferrofluid';
import { useFinePointer, useInView, useReducedMotionPref } from './use-motion';
import './motion.css';

/** Percentage gauge whose fill has a gently sloshing surface. The value is always real text inside the gauge. */
export function SloshGauge({ value, label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return <span className="motion-slosh" data-motion="slosh">
    <span className="motion-slosh-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct}%`}>
      <span className="motion-slosh-fill" style={{ width: `${pct}%` }}><i/><i/></span>
    </span>
    <strong className="motion-slosh-text">{pct}%</strong>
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

/** The Home character. Today it renders the flat PNG, still.
 *  HOOK for a real 360 degree turntable: drop a frame sequence into public/design/anatomy-turntable/ (frame-000.png ... frame-0NN.png,
 *  transparent background, same framing as home-AnatomyIllustration.png, 24-72 frames) and pass `frames`. There is deliberately no
 *  rotation by mirroring or flipping the flat image: without frames this component never animates. */
export function AnatomyTurntable({ src, frames, children }) {
  const reduced = useReducedMotionPref();
  const [frame, setFrame] = useState(0);
  const turntable = Boolean(frames && frames.length >= 24) && !reduced;
  return <div data-turntable={turntable ? 'frames' : 'static'} className="motion-turntable"
    onPointerMove={turntable ? e => { const r = e.currentTarget.getBoundingClientRect(); setFrame(Math.floor(((e.clientX - r.left) / r.width) * frames.length) % frames.length); } : undefined}>
    {children}
    <img src={turntable ? frames[frame] : src} alt=""/>
  </div>;
}
