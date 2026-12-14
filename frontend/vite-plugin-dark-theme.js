// Derives MedLink's dark theme from the light stylesheets at build time, so the two can never drift apart.
// For every declaration in the patient-app CSS that contains a colour, a `:where([data-theme="dark"])` copy of the rule is appended
// with each colour mapped to its dark counterpart (hue kept, lightness remapped by what the property paints).
// Hand-tuned exceptions live in src/theme-dark.css. Landing (landing.css) and the public responder view (medical-id.css) are
// excluded: they never receive data-theme and always stay light. No dependencies: a small block parser is enough for this CSS.
const EXCLUDE = /(?:landing|medical-id)\.css$/;
// :where() adds no specificity: each dark rule wins exactly where its light rule wins (it follows it in the same file).
const ATTR = ':where([data-theme="dark"])';

// ---------- colour maths ----------
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1] };
function parseColor(token) {
  const lower = token.toLowerCase();
  if (NAMED[lower]) return NAMED[lower];
  if (lower[0] === '#') {
    let hex = lower.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map(c => c + c).join('');
    const n = i => parseInt(hex.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), hex.length === 8 ? n(6) / 255 : 1];
  }
  const m = lower.match(/^rgba?\(([^)]+)\)$/);
  if (!m) return null;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  const value = (p, i) => (p.endsWith('%') ? parseFloat(p) * (i < 3 ? 2.55 : .01) : parseFloat(p));
  const [r, g, b, a = 1] = parts.map(value);
  return [r, g, b, a];
}
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const round = v => Math.round(v * 1000) / 1000;
const hsl = (h, s, l, a) => `hsl(${Math.round(h)} ${round(clamp(s) * 100)}% ${round(clamp(l) * 100)}%${a < 1 ? ` / ${round(a)}` : ''})`;

const maps = {
  // Page and card surfaces: light tints become deep blue-grey surfaces; accents stay; dark fills lift so they stay visible.
  surface([h, s, l], a) {
    if (s < .2 && l >= .7) { h = 214; s = .3; } // neutral whites/greys take MedLink's navy tint
    if (l >= .995) return hsl(h, s * .75, .165, a); // pure white = raised card surface, lighter than the page
    if (l >= .7) return hsl(h, Math.min(s, .5) * .75, .09 + (1 - l) * .8, a);
    if (l < .3) return hsl(h, s * .8, .26 + l * .6, a);
    return hsl(h, s, l * .96, a);
  },
  border([h, s, l], a) {
    if (s < .2 && l >= .7) { h = 214; s = .3; }
    if (l >= .7) return hsl(h, Math.min(s, .5) * .7, .22 + (1 - l) * .6, a);
    if (l < .3) return hsl(h, s * .6, .45 + l * .5, a);
    return hsl(h, s, Math.max(l, .45), a);
  },
  // Text: dark ink becomes light ink; white/light text (on coloured fills) is left alone.
  text([h, s, l], a) {
    if (l >= .6) return hsl(h, s, l, a);
    return hsl(h, s * .85, .95 - l * .6, a);
  },
  shadow([h, s, l], a) {
    if (l >= .85) return hsl(h, s * .3, .4, a * .25); // inset highlights become faint
    return hsl(h, s * .4, .02, Math.min(1, a * 1.8));
  },
  graphic(hslValue, a) { // SVG fill/stroke via CSS
    const l = hslValue[2];
    return l >= .7 ? maps.surface(hslValue, a) : l < .35 ? maps.text(hslValue, a) : hsl(...hslValue, a);
  },
};
function category(property) {
  const p = property.toLowerCase();
  if (p.startsWith('--')) {
    if (/text|heading|ink|fg|label/.test(p)) return 'text';
    if (/border|line|rule|outline/.test(p)) return 'border';
    if (/shadow/.test(p)) return 'shadow';
    return 'surface';
  }
  if (/^(color|-webkit-text-fill-color|caret-color|text-decoration-color|text-emphasis-color)$/.test(p)) return 'text';
  if (/shadow|^filter$/.test(p)) return 'shadow';
  if (/^(border|outline|column-rule)/.test(p)) return 'border';
  if (/^(fill|stroke|stop-color|flood-color|lighting-color)$/.test(p)) return 'graphic';
  if (/^(background|accent-color|scrollbar-color)/.test(p)) return 'surface';
  return null;
}
const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/g;
function mapValue(property, value, textClip = false) {
  // A background painted through the glyphs (background-clip: text) is ink, not a surface.
  const kind = textClip && /^background/i.test(property) ? 'text' : category(property);
  if (!kind || !COLOR.test(value)) return null;
  COLOR.lastIndex = 0;
  if (/url\(/i.test(value) && !/gradient/i.test(value)) return null;
  let changed = false;
  const out = value.replace(COLOR, token => {
    const rgba = parseColor(token);
    if (!rgba || [3, 4, 6, 8].indexOf(token.length - 1) < 0 && token[0] === '#') return token;
    changed = true;
    return maps[kind](toHsl(rgba), rgba[3]);
  });
  return changed ? out : null;
}

// ---------- tiny CSS block parser ----------
function splitTop(text, separator) {
  const parts = []; let depth = 0, quote = null, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === quote && text[i - 1] !== '\\') quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === separator && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts;
}
function parseBlocks(css) {
  const nodes = []; let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    const semi = css.indexOf(';', i);
    if (open < 0) break;
    if (semi >= 0 && semi < open && css.slice(i, semi).trim().startsWith('@')) { i = semi + 1; continue; } // @import etc.
    let depth = 1, j = open + 1, quote = null;
    for (; j < css.length && depth; j++) {
      const c = css[j];
      if (quote) { if (c === quote && css[j - 1] !== '\\') quote = null; continue; }
      if (c === '"' || c === "'") quote = c; else if (c === '{') depth++; else if (c === '}') depth--;
    }
    nodes.push({ prelude: css.slice(i, open).trim(), body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return nodes;
}
function prefix(selector) {
  return splitTop(selector, ',').map(part => {
    const s = part.trim();
    if (!s) return s;
    if (/^(:root|html)\b/.test(s)) return s.replace(/^(:root|html)/, `$1${ATTR}`);
    if (/^\[dir=/.test(s)) return ATTR + s;
    return `${ATTR} ${s}`;
  }).join(', ');
}
function darken(css) {
  let out = '';
  for (const { prelude, body } of parseBlocks(css)) {
    if (prelude.startsWith('@')) {
      if (/^@(media|supports|container|layer)\b/.test(prelude)) {
        const inner = darken(body);
        if (inner) out += `${prelude} {\n${inner}}\n`;
      }
      continue; // @keyframes, @font-face, @property: left as they are
    }
    const textClip = /background-clip\s*:\s*text/i.test(body);
    const declarations = splitTop(body, ';').map(d => {
      const colon = d.indexOf(':');
      if (colon < 0) return null;
      const property = d.slice(0, colon).trim(), value = d.slice(colon + 1).trim();
      const mapped = mapValue(property, value, textClip);
      return mapped && `${property}: ${mapped}`;
    }).filter(Boolean);
    if (declarations.length) out += `${prefix(prelude)} { ${declarations.join('; ')}; }\n`;
  }
  return out;
}

export default function darkTheme() {
  return {
    name: 'medlink-dark-theme',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0];
      if (!file.endsWith('.css') || !file.includes('/src/') || EXCLUDE.test(file) || file.includes('node_modules')) return null;
      const source = code.replace(/\/\*[\s\S]*?\*\//g, '');
      const dark = darken(source);
      return dark ? { code: `${code}\n/* --- dark theme (generated by vite-plugin-dark-theme.js) --- */\n${dark}`, map: null } : null;
    },
  };
}
export { darken, mapValue };
