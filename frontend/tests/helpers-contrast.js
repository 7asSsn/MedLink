// WCAG contrast scan for visible text (used by liquid-glass.spec.js). The background behind each text node is composited
// from its ancestors' background colours and gradient stops (translucent glass included); with gradients every stop is a
// candidate and the WORST contrast is reported. Text over raster images is skipped (it cannot be judged from styles).
export const lowContrastText = page => page.evaluate(() => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [r, g, b, a]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const blend = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const key = c => c.map(v => Math.round(v)).join();
  const backgrounds = el => {
    const layers = []; // inner first
    for (let node = el; node; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (/url\(/.test(s.backgroundImage)) return null; // photo / raster art: cannot judge
      // Each comma-separated background image is its own layer (first listed = top); split at top-level commas.
      const images = []; let depth = 0, start = 0; const value = s.backgroundImage === 'none' ? '' : s.backgroundImage;
      for (let i = 0; i < value.length; i++) {
        if (value[i] === '(') depth++; else if (value[i] === ')') depth--;
        else if (value[i] === ',' && depth === 0) { images.push(value.slice(start, i)); start = i + 1; }
      }
      if (value) images.push(value.slice(start));
      for (const image of images) { const stops = (image.match(/rgba?\([^)]+\)/g) ?? []).map(parse); if (stops.length) layers.push(stops); }
      const bg = parse(s.backgroundColor);
      if (bg && bg[3] > 0) layers.push([bg]);
      const opaque = layer => layer.every(c => c[3] >= .99);
      if (layers.some(opaque)) break; // an opaque layer on this element hides everything behind it
    }
    let unders = [[255, 255, 255, 1]];
    for (const layer of layers.reverse()) {
      const next = new Map();
      for (const u of unders) for (const c of layer) { const b = blend(c, u); next.set(key(b), b); }
      unders = [...next.values()].slice(0, 48);
    }
    return unders;
  };
  const out = [];
  const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || !el || !el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
    if (el.closest('[aria-hidden="true"], .utility-label, :disabled, [aria-disabled="true"]')) continue;
    const s = getComputedStyle(el);
    if (/rgba?\(0, 0, 0, 0\)/.test(s.webkitTextFillColor)) continue; // gradient-clipped text is checked visually
    const fg = parse(s.color), bgs = backgrounds(el);
    if (!fg || !bgs) continue;
    const ratio = Math.min(...bgs.map(bg => { const L1 = lum(blend(fg, bg)), L2 = lum(bg); return (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); }));
    const size = parseFloat(s.fontSize), large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) out.push(`${node.textContent.trim().slice(0, 40)} — ${ratio.toFixed(2)}`);
  }
  return [...new Set(out)];
});
