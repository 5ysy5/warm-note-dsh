import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const bundle = fileURLToPath(new URL('../client.js', import.meta.url));
const fixture = `
<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
  body { margin: 0 }
  #root { display: flex; min-height: 100vh }
  #navigation { width: 220px; flex: none }
  #chat { flex: 1; min-width: 0; position: relative }
  #chat [role="banner"] { height: 42px; display: flex; justify-content: end }
  #chat [role="banner"] button { width: 38px; margin-right: 10px }
  #main { position: relative; height: calc(100vh - 42px) }
  #conversation h1 { position: absolute; top: 300px; margin: 0; width: 100%; text-align: center }
  #message-flow { position: absolute; top: 75px; left: 20%; width: 60%; height: 40px }
  #composer { position: absolute; top: 400px; left: 20%; width: 60%; height: 90px }
  #inspector { width: 280px; flex: none }
  #global { position: absolute; inset: 0 }
  @media (max-width: 620px) { #navigation { width: 100px } }
</style><body>
<div id="root">
  <aside id="navigation" data-sidebar-col></aside>
  <section id="chat" class="host_centerCol_test">
    <div role="banner"><button type="button" aria-label="原生检查器">⋯</button></div>
    <main id="main" class="host_mainPanel_test">
      <section id="conversation" data-conversation-content data-content-phase="hero">
        <h1>新会话</h1><div id="message-flow" data-chat-flow hidden></div>
      </section>
      <div id="composer" data-composer-card><textarea aria-label="消息"></textarea></div>
    </main>
  </section>
  <aside id="inspector" data-rightbar-col hidden></aside>
  <section id="global" data-global-panel="true" hidden></section>
</div>
</body></html>`;

let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.WARM_NOTE_BROWSER_CHANNEL || undefined });
});
after(async () => { await browser?.close(); });

async function themePage(t, width = 1360) {
  const page = await browser.newPage({ viewport: { width, height: 860 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', (error) => errors.push(error));
  t.after(() => assert.deepEqual(errors, []));
  await page.route('http://warm-note.test/', (route) => route.fulfill({ contentType: 'text/html', body: fixture }));
  await page.goto('http://warm-note.test/');
  await page.evaluate(() => {
    window.__ModuleLoader__ = {
      load({ factory }) {
        window.mountTheme = () => factory().apply({ effect: (mount) => { window.unmountTheme = mount(); } });
        window.mountTheme();
      },
    };
  });
  await page.addScriptTag({ path: bundle });
  return page;
}

test('mounts, persists preferences across remounts and removes injected DOM and styles', async (t) => {
  const page = await themePage(t);
  const trigger = page.getByRole('button', { name: '温笺（Warm Note）', exact: true });
  await trigger.click();
  await page.getByRole('button', { name: '淡黄纸' }).click();
  await page.getByRole('button', { name: '静读模式' }).click();
  await page.waitForFunction(() => document.querySelector('.window-tea-table').hidden);
  await page.evaluate(() => window.unmountTheme());
  assert.equal(await page.locator('#dsh-window-tea-art, #window-tea-controls, .window-tea-petals, [data-window-tea-surface], [data-window-tea-sidebar]').count(), 0);
  assert.equal(await page.locator('style').count(), 1);
  assert.equal(await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape', bubbles: true, cancelable: true,
  }))), true);
  await page.evaluate(() => window.mountTheme());
  await trigger.click();
  assert.equal(await page.getByRole('button', { name: '淡黄纸' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByRole('button', { name: '静读模式' }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await trigger.evaluate((button) => button === document.activeElement), true);
});

test('keeps hero and active chat artwork clear of native controls as the inspector opens', async (t) => {
  const page = await themePage(t);
  const table = page.locator('.window-tea-table');
  await table.waitFor({ state: 'visible' });
  const composer = await page.locator('#composer').boundingBox();
  assert.ok((await table.boundingBox()).y >= composer.y + composer.height);
  await page.evaluate(() => {
    document.getElementById('conversation').dataset.contentPhase = 'active';
    document.getElementById('message-flow').hidden = false;
    document.getElementById('inspector').hidden = false;
  });
  // The hero flowers are also visible before the active layout's animation frame.
  const flowers = page.locator('#dsh-window-tea-art[data-phase="active"] .window-tea-daisies');
  await flowers.waitFor({ state: 'visible' });
  const flowerBounds = await flowers.boundingBox();
  const messageBounds = await page.locator('#message-flow').boundingBox();
  assert.ok(flowerBounds.x + flowerBounds.width < messageBounds.x);
  const activeComposer = await page.locator('#composer').boundingBox();
  assert.ok(flowerBounds.y + flowerBounds.height < activeComposer.y);
  assert.equal(await table.isVisible(), false);
});

test('recovers from missing anchors and lays out the conversation without legacy classes', async (t) => {
  const page = await themePage(t);
  const table = page.locator('.window-tea-table');
  await table.waitFor({ state: 'visible' });
  await page.evaluate(() => {
    document.getElementById('chat').removeAttribute('class');
    document.getElementById('main').removeAttribute('class');
    document.getElementById('composer').removeAttribute('data-composer-card');
  });
  await table.waitFor({ state: 'hidden' });
  await page.locator('[data-window-tea-degraded]').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    const fake = document.getElementById('composer').cloneNode(true);
    fake.id = 'inactive-composer';
    fake.setAttribute('aria-hidden', 'true');
    fake.setAttribute('data-composer-card', '');
    document.getElementById('composer').before(fake);
    document.getElementById('composer').setAttribute('data-composer-card', '');
  });
  await table.waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-window-tea-degraded]').count(), 0);
  assert.equal(await page.locator('#main').getAttribute('data-window-tea-surface'), '');
});

test('management pages and dark mode do not signal missing chat anchors', async (t) => {
  const page = await themePage(t);
  await page.locator('.window-tea-table').waitFor({ state: 'visible' });
  await page.evaluate(() => {
    document.getElementById('chat').hidden = true;
    document.getElementById('global').hidden = false;
  });
  await page.locator('#global[data-window-tea-surface]').waitFor({ state: 'attached' });
  assert.equal(await page.locator('.window-tea-table').isVisible(), false);
  assert.equal(await page.locator('[data-window-tea-degraded]').count(), 0);
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''));
  await page.waitForFunction(() =>
    !document.querySelector('[data-window-tea-surface], [data-window-tea-sidebar], [data-window-tea-degraded]'));
});

test('a collapsed composer recovers when its size returns without a route change', async (t) => {
  const page = await themePage(t);
  const table = page.locator('.window-tea-table');
  await table.waitFor({ state: 'visible' });
  await page.locator('#composer').evaluate((node) => { node.style.width = '0px'; });
  await table.waitFor({ state: 'hidden' });
  await page.locator('[data-window-tea-degraded]').waitFor({ state: 'attached' });
  await page.locator('#composer').evaluate((node) => { node.style.removeProperty('width'); });
  await table.waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-window-tea-degraded]').count(), 0);
});

test('parallel conversation panels cannot borrow each other’s composer', async (t) => {
  const page = await themePage(t);
  await page.evaluate(() => {
    const olderPanel = document.createElement('main');
    olderPanel.id = 'older-panel';
    olderPanel.className = 'host_mainPanel_test';
    olderPanel.style.cssText = 'position:absolute; inset:42px 0 0';
    olderPanel.innerHTML = '<section data-conversation-content data-content-phase="hero"><h1>旧会话</h1></section>';
    document.getElementById('main').before(olderPanel);
    document.getElementById('conversation').dataset.contentPhase = 'active';
    document.getElementById('message-flow').hidden = false;
  });
  await page.locator('#dsh-window-tea-art[data-phase="active"]').waitFor({ state: 'attached' });
  assert.equal(await page.locator('#main').getAttribute('data-window-tea-surface'), '');
  assert.equal(await page.locator('#older-panel').getAttribute('data-window-tea-surface'), null);
});

test('the narrow settings button remains usable beside the native toolbar', async (t) => {
  const page = await themePage(t, 590);
  const trigger = page.getByRole('button', { name: '温笺（Warm Note）', exact: true });
  const native = page.getByRole('button', { name: '原生检查器' });
  await trigger.waitFor({ state: 'visible' });
  const button = await trigger.boundingBox();
  const nativeButton = await native.boundingBox();
  assert.ok(button.width < 136);
  assert.ok(button.x + button.width <= nativeButton.x || button.y >= nativeButton.y + nativeButton.height);
  await trigger.click();
  const options = await page.getByRole('group', { name: '温笺（Warm Note）设置' }).boundingBox();
  assert.ok(options.x >= 0 && options.x + options.width <= 590);
  await page.getByRole('button', { name: '淡黄纸' }).click();
  assert.equal(await page.getByRole('button', { name: '淡黄纸' }).getAttribute('aria-pressed'), 'true');
});
