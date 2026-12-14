import React, { useLayoutEffect, useRef, useState } from 'react';

// Organic "liquid glass" silhouettes from the owner's Liquid Glass brief (references 01 and 02). The paths are generated for the
// element's real pixel size so the round lobes keep their proportions and only the straight middle stretches.
// CSS paints the material (a clipped backdrop-blur layer), SVG draws a thin highlight, and the HTML controls sit above both.

// Sidebar (brief viewBox 0 0 100 440): logo lobe, neck, straight navigation section (y 164 to 305), neck, controls lobe.
export function sidebarPath(width, height) {
  const s = width / 100;
  const stretch = Math.max(0, height / s - 440); // extra length goes into the straight middle section only
  const y = v => (v > 200 ? v + stretch : v) * s;
  const x = v => v * s;
  const p = (a, b) => `${x(a).toFixed(2)} ${y(b).toFixed(2)}`;
  return `M${p(50, 5)} C${p(12, 5)} ${p(9, 38)} ${p(21, 60)} C${p(39, 89)} ${p(39, 91)} ${p(19, 118)} C${p(10, 132)} ${p(10, 147)} ${p(10, 164)}`
    + ` L${p(10, 305)} C${p(10, 325)} ${p(39, 339)} ${p(35, 356)} C${p(32, 371)} ${p(9, 382)} ${p(9, 402)} C${p(9, 425)} ${p(25, 436)} ${p(50, 436)}`
    + ` C${p(75, 436)} ${p(91, 425)} ${p(91, 402)} C${p(91, 382)} ${p(68, 371)} ${p(65, 356)} C${p(61, 339)} ${p(90, 325)} ${p(90, 305)}`
    + ` L${p(90, 164)} C${p(90, 147)} ${p(90, 132)} ${p(81, 118)} C${p(61, 91)} ${p(61, 89)} ${p(79, 60)} C${p(91, 38)} ${p(88, 5)} ${p(50, 5)} Z`;
}

// Search (brief viewBox 0 0 340 66): capsule, curved neck, circular button lobe. Only the capsule's straight run stretches.
export function searchPath(width, height) {
  const s = height / 66;
  const L = Math.max(60, width / s - 101); // x where the capsule's straight top edge meets the neck
  const p = (a, b) => `${(a * s).toFixed(2)} ${(b * s).toFixed(2)}`;
  const r = (25 * s).toFixed(2);
  return `M${p(32, 8)} H${(L * s).toFixed(2)} C${p(L + 22, 8)} ${p(L + 24, 25)} ${p(L + 39, 22)} C${p(L + 50, 20)} ${p(L + 52, 8)} ${p(L + 69, 8)}`
    + ` A${r} ${r} 0 0 1 ${p(L + 69, 58)} C${p(L + 52, 58)} ${p(L + 50, 46)} ${p(L + 39, 44)} C${p(L + 24, 41)} ${p(L + 22, 58)} ${p(L, 58)}`
    + ` H${(32 * s).toFixed(2)} A${r} ${r} 0 0 1 ${p(32, 8)} Z`;
}

export function useElementSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const read = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize(previous => (previous.width === width && previous.height === height ? previous : { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

// Decorative glass silhouette: a clipped blur layer plus a hairline highlight. Never receives pointer events or focus.
export function GlassShape({ path, className = '' }) {
  if (!path) return null;
  return <span className={`glass-shape ${className}`.trim()} aria-hidden="true">
    <svg className="glass-shape-shadow" focusable="false"><path d={path}/></svg>
    <span className="glass-shape-fill" style={{ clipPath: `path("${path}")` }}/>
    <svg className="glass-shape-line" focusable="false"><path d={path}/></svg>
  </span>;
}
