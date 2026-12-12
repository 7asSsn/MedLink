// Renders 48 evenly spaced transparent views (7.5° apart) of render.html with the installed Chrome.
// Usage: node render.mjs <playwright-core path> <out dir> [size] [count]
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const [pw, out, size = '720', count = '48'] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(pw).href);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(size), height: Number(size) } });
const html = path.join(path.dirname(fileURLToPath(import.meta.url)), 'render.html');
await page.goto(pathToFileURL(html).href + '?size=' + size);
await page.waitForFunction(() => window.ready);
const n = Number(count);
for (let i = 0; i < n; i++) {
  const data = await page.evaluate(a => window.renderFrame(a), (i / n) * Math.PI * 2);
  await writeFile(path.join(out, `frame-${String(i).padStart(3, '0')}.png`), Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
console.log(`rendered ${n} frames at ${size}px to ${out}`);
