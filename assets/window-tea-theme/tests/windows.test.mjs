import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { chromium } from 'playwright';
import { browserChannel } from './browser.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const sizes = [
  [1366, 768, 1], [1920, 1080, 1], [1920, 1080, 1.25], [1920, 1080, 1.5],
  [2560, 1440, 1.75], [3840, 2160, 2], [3840, 2160, 1], [3440, 1440, 1],
  [1080, 1920, 1.25], [590, 480, 1], [450, 370, 1],
  [1920, 1080, 1.1], [1920, 1080, 1.35], [2560, 1440, 1.6],
  [960, 1080, 1.25], [960, 540, 1.25], [1280, 720, 1.5], [1920, 1080, 1],
];

// One renderer throughout, to also cover returning from another simulated display.
test('Windows layout matrix on the offline preview', async t => {
  const browser = await chromium.launch({ channel: browserChannel(chromium) });
  const rows = [];
  t.after(async () => {
    await browser.close();
    const report = { version, platform: process.platform, browser: browser.version(),
      environment: 'Playwright offline preview, simulated viewport and device scale factor', rows };
    if (process.env.WARM_NOTE_REPORT) writeFileSync(process.env.WARM_NOTE_REPORT, JSON.stringify(report, null, 2));
  });
  const page = await browser.newPage({ offline: true, reducedMotion: 'no-preference' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('../../../docs/preview.html', import.meta.url).href);
  await page.locator('.window-tea-table').waitFor();
  const session = await page.context().newCDPSession(page);
  for (const [physicalWidth, physicalHeight, dpr] of sizes) {
    const width = Math.round(physicalWidth / dpr);
    const height = Math.round(physicalHeight / dpr);
    await session.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
    for (const mode of ['hero', 'active', 'inspector']) {
      await page.locator(mode === 'hero' ? '#new' : mode === 'active' ? '#active' : '#inspect').click();
      await page.locator('.window-tea-trigger').click();
      const sample = await page.evaluate(async () => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const rect = s => document.querySelector(s)?.getBoundingClientRect();
        const conflict = (a,b) => a && b && a.width && b.width &&
          a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const errors = [];
        const art = {};
        for (const node of document.querySelectorAll('.window-tea-prop:not([hidden])')) {
          const r = node.getBoundingClientRect();
          const name = node.classList[1].slice(11);
          if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ||
              conflict(r, rect('[data-composer-card]')) || conflict(r, rect('[data-chat-flow]')) ||
              conflict(r, rect('[data-rightbar-col]'))) errors.push(name);
          art[name] = Math.round(r.width);
        }
        const menu = rect('#window-tea-options');
        if (!menu.width || menu.left < 0 || menu.top < 0 || menu.right > innerWidth + 1 ||
            menu.bottom > innerHeight + 1 || conflict(rect('.window-tea-trigger'), rect('#inspect'))) errors.push('menu');
        return { art, errors, actualDpr: devicePixelRatio };
      });
      if (mode === 'hero' && width >= 1200 && height >= 800 && !sample.art.table) sample.errors.push('missing table');
      if (mode !== 'hero' && (sample.art.table || sample.art.window || sample.art.letter)) sample.errors.push('unexpected hero');
      if (Math.abs(sample.actualDpr - dpr) > .001) sample.errors.push('DPI');
      rows.push({ physicalWidth, physicalHeight, width, height, dpr, mode, ...sample });
      await page.keyboard.press('Escape');
    }
    await page.locator('#inspect').click();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.filter(row => row.errors.length), []);
  assert.deepEqual(rows[3].art, rows.at(-3).art);
  t.diagnostic(rows.length + ' Windows viewport and layout combinations passed');
});
