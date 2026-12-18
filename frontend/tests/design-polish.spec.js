// Design polish: CTA colour in every state, one search focus indicator, one shared sidebar on all five screens.
// Local emulators and synthetic data only.
import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { AUTH, FIRESTORE } from './emulators.js';

const accounts = AUTH + '/identitytoolkit.googleapis.com/v1/accounts';
const documents = FIRESTORE + '/v1/projects/demo-medlink/databases/(default)/documents';
const password = 'SyntheticDesign8!';
const str = stringValue => ({ stringValue });

async function signIn(page, request) {
  const email = `design-${randomUUID()}@example.test`;
  const { localId: uid } = await (await request.post(`${accounts}:signUp?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  await request.post(`${accounts}:update?key=demo-key`, { headers: { Authorization: 'Bearer owner' }, data: { localId: uid, emailVerified: true } });
  const { idToken } = await (await request.post(`${accounts}:signInWithPassword?key=demo-key`, { data: { email, password, returnSecureToken: true } })).json();
  const seeded = await request.patch(`${documents}/patients/${uid}`, { headers: { Authorization: `Bearer ${idToken}` }, data: { fields: {
    position: { integerValue: '9' }, values: { mapValue: { fields: { name: str('Synthetic Patient'), allergiesAnswer: str('No'), medicationsAnswer: str('No') } } } } } });
  expect(seeded.ok()).toBeTruthy();
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^(Log in|Sign In)$/ }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
}

const channel = value => { const v = value / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const luminance = ([r, g, b]) => .2126 * channel(r) + .7152 * channel(g) + .0722 * channel(b);
const rgb = css => css.match(/[\d.]+/g).slice(0, 3).map(Number);
const ratio = (a, b) => { const [x, y] = [luminance(rgb(a)), luminance(rgb(b))].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const paint = el => el.evaluate(node => { const s = getComputedStyle(node); return { color: s.color, background: s.backgroundColor }; });

async function expectReadableInEveryState(page, cta, { solid = true } = {}) {
  await cta.scrollIntoViewIfNeeded();
  const states = {};
  states.rest = await paint(cta);
  await cta.hover();
  states.hover = await paint(cta);
  const box = await cta.boundingBox();
  await page.mouse.down();
  states.active = await paint(cta);
  await page.mouse.move(box.x - 40, box.y - 40); // release elsewhere: no click
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await page.keyboard.press('Shift');
  await cta.focus();
  states.focus = await paint(cta);
  for (const [state, { color, background }] of Object.entries(states)) {
    expect(color, `${state} label stays white`).toBe('rgb(255, 255, 255)');
    if (solid) expect(ratio(color, background), `${state} contrast`).toBeGreaterThanOrEqual(4.5);
  }
}

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`approved CTAs keep a white readable label on hover, focus and press at ${width}x${height}`, async ({ page, request }) => {
    await page.setViewportSize({ width, height });
    await signIn(page, request);
    await expectReadableInEveryState(page, page.getByRole('link', { name: 'Continue assessment' }));
    if (width > 720) {
      const box = await page.getByRole('link', { name: 'Continue assessment' }).boundingBox();
      expect(box.width, 'sized to its label, not full width').toBeLessThan(320);
    }
    await page.getByRole('link', { name: 'Continue assessment' }).click();
    await expect(page.getByRole('heading', { name: 'Clinical Information' })).toBeVisible();
    const review = page.getByRole('button', { name: 'Review values' });
    await expectReadableInEveryState(page, review);
    if (width > 720) expect((await review.boundingBox()).width, 'Review values is not full width').toBeLessThan(260);
    expect(await review.evaluate(el => getComputedStyle(el).borderRadius)).toMatch(/^(999|[1-9]\d{3,})/);
    for (const input of await page.locator('.assessment-field input').all()) {
      expect(await input.evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThanOrEqual(24);
    }
  });
}

test('landing and login CTAs keep a white label on hover and press', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  // The approved landing (2026-12-17) has no hero CTA; View sample is its white-on-gradient button.
  await expectReadableInEveryState(page, page.locator('.landing-cta-sample'), { solid: false });
  await page.goto('/login');
  await expectReadableInEveryState(page, page.getByRole('button', { name: 'Log in', exact: true }));
});

test('Home search shows exactly one keyboard focus indicator on the organic search shape', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  const search = page.getByRole('searchbox');
  // The shortcut listener attaches after the first render: retry until it takes effect.
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(search).toBeFocused({ timeout: 500 });
  }).toPass({ timeout: 10000 });
  const state = await page.evaluate(() => {
    const input = document.querySelector('.dashboard-search input');
    const pill = document.querySelector('.dashboard-search');
    const draws = el => { const s = getComputedStyle(el); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0; };
    const ring = el => getComputedStyle(el).boxShadow !== 'none';
    const chain = []; for (let el = input; el && el !== document.body; el = el.parentElement) chain.push(el);
    const edge = getComputedStyle(pill.querySelector('.glass-shape-line path'));
    return { indicators: chain.filter(el => draws(el) || (el !== input && ring(el) && el.matches(':focus-within'))).map(el => el.className || el.tagName),
      edgeWidth: parseFloat(edge.strokeWidth), edgeColour: edge.stroke };
  });
  // Liquid Glass brief: the one indicator is the organic silhouette's own edge (capsule + neck + lobe), not a box outline.
  expect(state.indicators).toEqual([]);
  expect(state.edgeWidth).toBeGreaterThanOrEqual(2);
  expect(state.edgeColour).toBe('rgb(49, 122, 196)');
  await page.screenshot({ path: test.info().outputPath('search-focus.png'), clip: { x: 300, y: 30, width: 640, height: 90 } });
});

const screens = [
  ['Home', null], ['AI Assessment', 'Clinical Information'], ['Medical Profile', null], ['NFC & Emergency', null], ['Settings', null],
];
const sidebar = async page => {
  // Measure only once every sidebar icon has loaded: an unloaded <img> reports a different size.
  await page.waitForFunction(() => { const imgs = [...document.querySelectorAll('nav.dashboard-nav-desktop img')]; return imgs.length === 5 && imgs.every(i => i.complete && i.naturalWidth > 0); });
  return page.evaluate(() => {
  const nav = document.querySelector('nav.dashboard-nav-desktop');
  const rect = el => { const r = el.getBoundingClientRect(); return [r.x, r.width, r.height].map(n => Math.round(n * 10) / 10); };
  const items = [...nav.querySelectorAll(':scope > a, :scope > button')];
  const pill = document.querySelector('.dashboard-nav-indicator');
  const active = nav.querySelector('[aria-current]');
  return {
    aside: rect(document.querySelector('.dashboard-nav')),
    brand: rect(document.querySelector('.dashboard-nav > .dashboard-brand')),
    brandTop: Math.round(document.querySelector('.dashboard-nav > .dashboard-brand').getBoundingClientRect().top),
    tools: [...document.querySelectorAll('.dashboard-nav :is(.sidebar-language, .theme-switch)')].map(rect),
    labels: items.map(i => i.querySelector('span').textContent.trim()),
    icons: items.map(i => i.querySelector('img').getAttribute('src')),
    iconSizes: items.map(i => { const img = i.querySelector('img'); return [img.offsetWidth, img.offsetHeight]; }),
    itemBoxes: items.map(rect),
    itemTops: items.map(i => Math.round(i.getBoundingClientRect().top)),
    active: active?.querySelector('span').textContent.trim(),
    pillOffset: Math.round((pill.getBoundingClientRect().top - active.getBoundingClientRect().top) * 10) / 10,
    pillBox: rect(pill),
    pillBar: getComputedStyle(pill.querySelector('b')).backgroundColor,
  };
});
};

test('all five screens share one organic sidebar: same icons, sizes, tools and active indicator', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  const nav = page.locator('nav.dashboard-nav-desktop');
  const seen = {};
  for (const [name] of screens) {
    if (name !== 'Home' || page.url().includes('assessment')) await nav.getByRole(name === 'AI Assessment' ? 'link' : 'button', { name }).click();
    await expect(nav.locator('[aria-current="page"] > span')).toHaveText(name);
    // Sub-pixel tolerance: the sidebar's item column starts at calc(var(--s) * 164px + 4px), a fractional offset.
    await expect.poll(async () => Math.abs((await sidebar(page)).pillOffset), { message: `pill on ${name}` }).toBeLessThanOrEqual(1);
    // The pill glides between items; compare its settled state (two identical readings 150 ms apart), not a frame
    // of the glide. A pill that settles at a different size still fails the equality check below.
    await expect.poll(async () => {
      const before = JSON.stringify(await sidebar(page));
      await page.waitForTimeout(150);
      return before === JSON.stringify(await sidebar(page));
    }, { message: `sidebar settled on ${name}` }).toBe(true);
    seen[name] = await sidebar(page);
    await page.screenshot({ path: `${test.info().outputPath(name.replace(/\W+/g, '-'))}.png` });
  }
  const reference = seen.Home;
  expect(reference.labels).toEqual(['Home', 'AI Assessment', 'Medical Profile', 'NFC & Emergency', 'Settings']);
  for (const [name, got] of Object.entries(seen)) {
    const { active, pillOffset, ...stable } = got; const { active: _a, pillOffset: _p, ...ref } = reference;
    expect(stable, `${name} navigation matches Home`).toEqual(ref);
    expect(active).toBe(name);
    expect(Math.abs(pillOffset)).toBeLessThanOrEqual(1);
  }
  expect(reference.icons).toHaveLength(5);
  expect(new Set(reference.iconSizes.map(String)).size).toBe(1);
  expect(reference.pillBar).toBe('rgba(10, 99, 223, 0.13)'); // subtle tinted active state (Liquid Glass brief)
});

test('the organic sidebar stays put through scroll, page changes and resizing', async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, request);
  const sample = () => page.evaluate(() => {
    const aside = document.querySelector('.dashboard-nav').getBoundingClientRect();
    return [aside.x, aside.y, aside.width, aside.height].map(Math.round);
  });
  const home = await sample();
  expect(home[2]).toBeGreaterThanOrEqual(72); // brief: about 72-88px wide, floating inset 16-24px
  expect(home[2]).toBeLessThanOrEqual(88);
  expect(home[0]).toBeGreaterThanOrEqual(16);
  expect(home[0]).toBeLessThanOrEqual(24);
  await page.evaluate(() => scrollTo(0, 99999));
  expect(await sample()).toEqual(home);
  await page.locator('nav.dashboard-nav-desktop').getByRole('link', { name: 'AI Assessment' }).click();
  await expect(page.getByRole('heading', { name: 'Clinical Information' })).toBeVisible();
  expect(await sample()).toEqual(home);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await sample()).toEqual(home);
});
