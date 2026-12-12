// Canvas effects: DitherVeil (one-time reveal), GradientAscii (quiet texture), SwarmCursor (decorative pointer swarm),
// ClickSpark (short click accent). All pause off screen, stop their rAF when finished and are static or absent under reduced motion.
import React, { useEffect, useRef, useState } from 'react';
import { createNoise2D } from 'simplex-noise';
import { useFinePointer, useInView, useReducedMotionPref } from './use-motion';
import './motion.css';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16);
let veilPlayed = false; // once per page visit
const VEIL_COLOR = [198, 224, 247];

/** Ordered-dither dissolve over its child (the artwork). The child is always underneath, the veil only thins away. */
export function DitherVeil({ children, color = VEIL_COLOR, duration = 1100, className = '' }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const reduced = useReducedMotionPref();
  const [done, setDone] = useState(() => veilPlayed);
  const seen = useInView(box, { threshold: 0.3 });
  useEffect(() => {
    if (done || reduced || !seen) return undefined;
    const el = canvas.current; const host = box.current;
    if (!el || !host) return undefined;
    const scale = 4;
    const w = Math.max(8, Math.ceil(host.clientWidth / scale)); const h = Math.max(8, Math.ceil(host.clientHeight / scale));
    el.width = w; el.height = h;
    const ctx = el.getContext('2d');
    const image = ctx.createImageData(w, h);
    let raf = 0; let start = 0;
    const frame = now => {
      start ||= now;
      const t = Math.min(1, (now - start) / duration);
      const level = t * t * (3 - 2 * t);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const covered = BAYER[(y % 4) * 4 + (x % 4)] > level;
        image.data[i] = color[0]; image.data[i + 1] = color[1]; image.data[i + 2] = color[2]; image.data[i + 3] = covered ? 255 : 0;
      }
      ctx.putImageData(image, 0, 0);
      if (t < 1) raf = requestAnimationFrame(frame); else { veilPlayed = true; setDone(true); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [done, reduced, seen, duration, color]);
  return <div ref={box} data-motion="dither" className={`motion-dither ${className}`.trim()}>
    {children}
    {!done && !reduced && <canvas ref={canvas} className="motion-dither-canvas" aria-hidden="true"/>}
  </div>;
}

const RAMP = ' .:-=+*#';

/** Low-opacity blue character texture, confined to its parent. One static frame under reduced motion; ~12 fps otherwise, only while visible. */
export function GradientAscii({ className = '' }) {
  const canvas = useRef(null);
  const reduced = useReducedMotionPref();
  useEffect(() => {
    const el = canvas.current; const parent = el?.parentElement;
    if (!el || !parent) return undefined;
    const ctx = el.getContext('2d');
    const noise = createNoise2D(() => 0.37);
    const cell = 11; let cols = 0; let rows = 0; let raf = 0; let visible = false; let last = 0; let began = 0;
    const size = () => {
      const r = parent.getBoundingClientRect();
      el.width = Math.max(1, Math.round(r.width)); el.height = Math.max(1, Math.round(r.height));
      cols = Math.ceil(el.width / cell); rows = Math.ceil(el.height / cell);
    };
    const draw = time => {
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.font = `${cell}px ui-monospace, monospace`; ctx.textBaseline = 'top';
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const v = (noise(x * 0.12 + time * 0.00008, y * 0.12 - time * 0.00005) + 1) / 2;
        const g = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
        if (g === ' ') continue;
        ctx.fillStyle = `hsl(${205 + v * 25} 85% ${38 + v * 22}%)`;
        ctx.fillText(g, x * cell, y * cell);
      }
    };
    const loop = now => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (!began) began = now;
      if (now - last > 80) { last = now; draw(now); }
      // Drift briefly on entry, then hold the last frame so Home settles (keeps ~2 effects at once).
      if (now - began < 4000) raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!reduced && !raf && visible && (!began || performance.now() - began < 4000)) raf = requestAnimationFrame(loop); };
    size(); draw(0);
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => { visible = entries.some(e => e.isIntersecting); if (visible) start(); });
    if (io) io.observe(parent); else visible = true;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { size(); draw(0); });
    ro?.observe(parent);
    document.addEventListener('visibilitychange', start);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); ro?.disconnect(); document.removeEventListener('visibilitychange', start); };
  }, [reduced]);
  return <canvas ref={canvas} data-motion="ascii" className={`motion-ascii ${className}`.trim()} aria-hidden="true"/>;
}

/** Soft particles that drift toward the pointer inside one decorative area. Fine pointers only; the native cursor stays visible. */
export function SwarmCursor({ count = 36, className = '' }) {
  const canvas = useRef(null);
  const reduced = useReducedMotionPref();
  const fine = useFinePointer();
  const enabled = fine && !reduced;
  useEffect(() => {
    const el = canvas.current; const area = el?.parentElement;
    if (!enabled || !el || !area) return undefined;
    const ctx = el.getContext('2d');
    const noise = createNoise2D(() => 0.61);
    const pts = Array.from({ length: count }, (_, i) => ({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, seed: i * 13.7 }));
    const target = { x: 0.5, y: 0.5, active: false };
    let w = 0; let h = 0; let raf = 0; let visible = false; let idle = 0;
    const size = () => { const r = area.getBoundingClientRect(); w = el.width = Math.max(1, r.width); h = el.height = Math.max(1, r.height); };
    const loop = now => {
      raf = 0;
      if (!visible || document.hidden) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        const px = p.x * w; const py = p.y * h;
        const tx = target.active ? target.x * w : px + noise(p.seed, now * 0.0002) * 40;
        const ty = target.active ? target.y * h : py + noise(now * 0.0002, p.seed) * 40;
        p.vx = (p.vx + (tx - px) * 0.0008 + noise(p.seed, now * 0.0006) * 0.05) * 0.94;
        p.vy = (p.vy + (ty - py) * 0.0008 + noise(now * 0.0006, p.seed) * 0.05) * 0.94;
        p.x += p.vx / w; p.y += p.vy / h;
        ctx.fillStyle = 'rgba(160, 210, 255, 0.55)'; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, 2.2, 0, 6.283); ctx.fill();
      }
      idle = target.active ? 0 : idle + 1;
      if (idle < 240) raf = requestAnimationFrame(loop); // settles and stops a few seconds after the pointer leaves
    };
    const wake = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };
    const move = e => { const r = area.getBoundingClientRect(); target.x = (e.clientX - r.left) / r.width; target.y = (e.clientY - r.top) / r.height; target.active = true; wake(); };
    const leave = () => { target.active = false; wake(); };
    size();
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => { visible = entries.some(e => e.isIntersecting); if (visible) wake(); });
    io?.observe(area);
    area.addEventListener('pointermove', move); area.addEventListener('pointerleave', leave); window.addEventListener('resize', size);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', leave); window.removeEventListener('resize', size); };
  }, [enabled, count]);
  if (!enabled) return null;
  return <canvas ref={canvas} data-motion="swarm" className={`motion-swarm ${className}`.trim()} aria-hidden="true"/>;
}

/** Short accent when the wrapped control is clicked. The click itself is never delayed or blocked. */
export function ClickSpark({ children, className = '' }) {
  const host = useRef(null);
  const canvas = useRef(null);
  const reduced = useReducedMotionPref();
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  function spark(event) {
    const el = canvas.current; const area = host.current;
    if (reduced || !el || !area) return;
    const r = area.getBoundingClientRect();
    const pad = 28; el.width = r.width + pad * 2; el.height = r.height + pad * 2;
    const cx = event.clientX - r.left + pad; const cy = event.clientY - r.top + pad;
    const ctx = el.getContext('2d'); const born = performance.now();
    const rays = Array.from({ length: 8 }, (_, i) => i * (Math.PI / 4) + Math.random() * 0.3);
    cancelAnimationFrame(raf.current);
    const frame = now => {
      const t = (now - born) / 420;
      ctx.clearRect(0, 0, el.width, el.height);
      if (t >= 1) return;
      ctx.strokeStyle = `rgba(88, 165, 255, ${1 - t})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const a of rays) {
        const d0 = 6 + t * 12; const d1 = d0 + 8 * (1 - t);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0); ctx.lineTo(cx + Math.cos(a) * d1, cy + Math.sin(a) * d1); ctx.stroke();
      }
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  }
  return <span ref={host} data-motion="spark" className={`motion-spark ${className}`.trim()} onPointerDownCapture={spark}>
    {children}
    <canvas ref={canvas} className="motion-spark-canvas" aria-hidden="true"/>
  </span>;
}
