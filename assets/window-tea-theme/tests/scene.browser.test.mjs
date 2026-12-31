import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { browserChannel } from './browser.mjs';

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
  browser = await chromium.launch({ channel: browserChannel(chromium) });
});
after(async () => { await browser?.close(); });

async function themePage(t, width = 1360, reducedMotion = 'reduce') {
  const context = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  t.after(() => context.close());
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
  await page.evaluate(async () => {
    const panel = document.querySelector('#global');
    for (let i = 0; i < 14; i++) {
      await new Promise(requestAnimationFrame);
      const rect = panel.getBoundingClientRect();
      if (!panel.hasAttribute('data-window-tea-surface') || rect.width !== innerWidth ||
          rect.height !== innerHeight || getComputedStyle(panel).position !== 'absolute') {
        throw new Error('Management panel lost its native geometry or theme');
      }
    }
  });
  assert.equal(await page.locator('.window-tea-table').isVisible(), false);
  assert.equal(await page.locator('[data-window-tea-degraded]').count(), 0);
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''));
  await page.waitForFunction(() =>
    !document.querySelector('[data-window-tea-surface], [data-window-tea-sidebar], [data-window-tea-degraded]'));
});

test('message width and handle movement update both gutters without window resize', async (t) => {
  const page = await themePage(t, 1360, 'no-preference');
  await page.evaluate(() => {
    document.querySelector('#conversation').dataset.contentPhase = 'active';
    document.querySelector('#message-flow').hidden = false;
    const handle = document.createElement('span');
    handle.dataset.widthHandle = '';
    handle.style.cssText = 'position:absolute;left:20%;width:4px;height:50px';
    document.querySelector('#conversation').append(handle);
  });
  const left = page.locator('[data-phase="active"] .window-tea-daisies');
  const right = page.locator('[data-phase="active"] .window-tea-tulips');
  const lane = page.locator('.window-tea-petal-left');
  await left.waitFor();
  await lane.waitFor();
  await page.locator('#message-flow').evaluate(node => Object.assign(node.style, { left: '2%', width: '96%' }));
  await left.waitFor({ state: 'hidden' });
  await right.waitFor({ state: 'hidden' });
  await lane.waitFor({ state: 'hidden' });
  await page.locator('#message-flow').evaluate(node => node.removeAttribute('style'));
  await left.waitFor();
  await right.waitFor();
  await page.locator('[data-width-handle]').evaluate(node => { node.style.left = '1%'; });
  await left.waitFor({ state: 'hidden' });
  await lane.waitFor({ state: 'hidden' });
  assert.ok(await right.isVisible());
});

test('session plugin tabs retain paper, header, cards and controls without a visible composer', async t => {
  const page = await themePage(t, 1360, 'no-preference');
  await page.locator('.window-tea-table').waitFor();
  await page.addStyleTag({ content: `
    body { --lc-canvas: #f1f3f5; --lc-control-track: #f1f3f5; --dsw-alias-bg-layer-1: white; }
    .lc-root { background: var(--lc-canvas); }
    .lc-card { background: var(--dsw-alias-bg-layer-1); }
    .lc-stat { background: var(--lc-control-track); }
    [data-lc-surface] > [data-composer-seat] { display: none; }
    [data-conversation-tabs] [aria-selected="true"] { color: blue; }
  ` });
  await page.evaluate(() => {
    const main = document.querySelector('#main');
    document.documentElement.setAttribute('data-windows-titlebar', '');
    document.querySelector('#navigation').innerHTML = '<button class="host_newSession"><span class="host_newSessionLabel">新会话</span></button>';
    const content = document.querySelector('#conversation');
    content.dataset.contentPhase = 'active';
    content.querySelector('h1').remove();
    main.insertAdjacentHTML('afterbegin', '<header data-window-drag><div data-conversation-tabs><button role="tab" aria-selected="true">上下文</button></div></header>');
    content.innerHTML = '<div data-conversation-scroll data-lc-surface><div class="lc-root"><div class="lc-card"><div class="lc-stat">统计</div><i style="color:rgb(2, 151, 48)">状态</i></div></div><div data-composer-seat></div></div>';
    content.querySelector('[data-composer-seat]').append(document.querySelector('#composer'));
  });
  await page.locator('#dsh-window-tea-art[data-phase="view"]').waitFor({ state: 'attached' });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('[data-window-tea-degraded], .window-tea-prop:visible, .window-tea-petals:visible').count(), 0);
  const colors = () => page.evaluate(() => ['.lc-root', '.lc-card', '.lc-stat'].map(s => getComputedStyle(document.querySelector(s)).backgroundColor));
  assert.deepEqual(await colors(), ['rgba(0, 0, 0, 0)', 'rgb(250, 248, 238)', 'rgb(232, 236, 223)']);
  assert.equal(await page.locator('.host_newSessionLabel').evaluate(n => getComputedStyle(n).boxShadow), 'none');
  assert.equal(await page.locator('[data-conversation-tabs] button').evaluate(n => getComputedStyle(n).color), 'rgb(57, 79, 60)');
  const titlebar = () => page.locator('#root').evaluate(n => getComputedStyle(n).getPropertyValue('--dsw-specific-sidebar-fill').trim());
  assert.equal(await titlebar(), '#e7eadc');
  const trigger = page.locator('.window-tea-trigger');
  await trigger.click();
  await page.locator('[data-tea-swatch="cream"]').click();
  assert.deepEqual(await colors(), ['rgba(0, 0, 0, 0)', 'rgb(252, 249, 237)', 'rgb(238, 232, 214)']);
  assert.equal(await titlebar(), '#f1ead7');
  assert.equal(await page.locator('.lc-card i').evaluate(n => getComputedStyle(n).color), 'rgb(2, 151, 48)');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme',''));
  await trigger.waitFor({ state: 'hidden' });
  assert.equal((await colors())[1], 'rgb(255, 255, 255)');
  assert.equal(await titlebar(), '');
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'));
  await trigger.waitFor();
  await page.evaluate(() => {
    document.querySelector('.lc-root').remove();
    document.querySelector('[data-conversation-scroll]').removeAttribute('data-lc-surface');
    document.querySelector('#conversation').dataset.contentPhase = 'hero';
  });
  await page.locator('.window-tea-table').waitFor();
  await page.evaluate(() => window.unmountTheme());
  assert.equal(await page.locator('[data-window-tea-surface], [data-window-tea-sidebar]').count(), 0);
  assert.equal(await titlebar(), '');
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

test('presets, independent props, quiet mode and reset preserve the intended hierarchy', async (t) => {
  const page = await themePage(t, 1360, 'no-preference');
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const props = async () => page.locator('.window-tea-prop:visible').evaluateAll(nodes =>
    nodes.map(node => node.classList[1].replace('window-tea-', '')).sort());
  const rim = () => page.locator('#main').evaluate(node => getComputedStyle(node, '::after').content !== 'none');
  await page.locator('.window-tea-table').waitFor();
  await click('温笺（Warm Note）');
  await click('极简');
  await page.locator('.window-tea-table').waitFor({ state: 'hidden' });
  assert.deepEqual(await props(), []);
  assert.equal(await rim(), false);
  assert.equal(await page.locator('.window-tea-petals').isVisible(), false);
  await click('适中');
  await page.locator('.window-tea-table').waitFor();
  assert.deepEqual(await props(), ['letter', 'table', 'window']);
  assert.ok(await rim());
  await click('丰富');
  await page.locator('.window-tea-daisies').waitFor();
  await page.locator('#window-tea-options summary').click();
  for (const key of ['拱窗', '甜点桌', '花边', '花信']) await click(key);
  await page.locator('.window-tea-letter').waitFor({ state: 'hidden' });
  assert.deepEqual(await props(), ['daisies', 'tulips']);
  assert.equal(await rim(), false);
  await click('静读模式');
  await page.locator('.window-tea-daisies').waitFor({ state: 'hidden' });
  assert.deepEqual(await props(), []);
  await click('静读模式');
  await page.locator('.window-tea-daisies').waitFor();
  assert.deepEqual(await props(), ['daisies', 'tulips']);
  await click('恢复默认设置');
  await page.locator('.window-tea-table').waitFor();
  assert.deepEqual(await props(), ['daisies', 'letter', 'table', 'tulips', 'window']);
  await click('下角花束');
  await page.locator('.window-tea-tulips').waitFor({ state: 'hidden' });
  assert.deepEqual(await props(), ['letter', 'table', 'window']);
});

test('all papers change surface, sidebar and focus colors, including in management', async t => {
  const page = await themePage(t);
  await page.locator('.window-tea-trigger').click();
  const colors = [new Set(), new Set(), new Set()];
  for (const key of ['sage', 'cream', 'mist', 'rose', 'oat']) {
    await page.locator('[data-tea-swatch=' + key + ']').click();
    const values = await page.evaluate(() => [
      getComputedStyle(document.querySelector('#main')).backgroundColor,
      getComputedStyle(document.querySelector('#navigation')).backgroundColor,
      getComputedStyle(document.querySelector('#composer')).getPropertyValue('--window-tea-focus'),
    ]);
    values.forEach((value, i) => colors[i].add(value));
  }
  assert.deepEqual(colors.map(set => set.size), [5, 5, 5]);
  await page.evaluate(() => {
    document.querySelector('#chat').hidden = true;
    document.querySelector('#global').hidden = false;
  });
  await page.locator('#global[data-window-tea-paper="oat"]').waitFor();
});

test('right pane, task cards and late portals follow paper even with an inert chat', async t => {
  const page = await themePage(t);
  await page.addStyleTag({ content: `
    body { --dsw-alias-bg-base: white; --dsw-alias-bg-layer-1: white;
      --dsw-specific-menu: white; --dsw-menu-surface-fill: white;
      --dsw-alias-settings-card-fill: white; --dsw-specific-input-major: white;
      --dsw-alias-bg-document-preview: #123456; --dsw-alias-state-warn-tertiary: orange; }
    #inspector { background: var(--dsw-alias-bg-layer-1) }
    [data-menu-material] { background: var(--dsw-menu-surface-fill) }
    [role=menu] { background: var(--dsw-specific-menu) }
    [role=dialog] { background: var(--dsw-alias-bg-base) }
    .settings { background: var(--dsw-alias-settings-card-fill) }
    input { background: var(--dsw-specific-input-major) }
    .preview { background: var(--dsw-alias-bg-document-preview) }
    .warning { background: var(--dsw-alias-state-warn-tertiary) }
    .test_card { --card-fill: white; background: var(--card-fill) }
  ` });
  await page.evaluate(() => {
    document.querySelector('#inspector').hidden = false;
    document.body.insertAdjacentHTML('beforeend', '<div data-menu-material></div><div role="menu"></div>');
  });
  const colors = selectors => page.evaluate(list => list.map(s =>
    getComputedStyle(document.querySelector(s)).backgroundColor), selectors);
  const menus = ['#inspector', '[data-menu-material]', '[role=menu]'];
  const papers = new Set();
  await page.locator('.window-tea-trigger').click();
  for (const paper of ['sage', 'mist', 'rose', 'oat', 'cream']) {
    await page.locator('[data-tea-swatch=' + paper + ']').click();
    assert.equal(await page.locator('body').getAttribute('data-window-tea-paper'), paper);
    const [pane, material, menu] = await colors(menus);
    assert.equal(material, pane);
    assert.equal(menu, pane);
    papers.add(pane);
  }
  assert.equal(papers.size, 5);
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    document.querySelector('#root').inert = true;
    document.body.insertAdjacentHTML('beforeend', '<section role="dialog" aria-modal="true"><div class="settings"><input></div><div class="preview"></div><div class="warning"></div></section>');
  });
  await page.locator('.window-tea-trigger').waitFor({ state: 'hidden' });
  assert.deepEqual(await colors(['[role=dialog]', '.settings', 'input', '.preview', '.warning']),
    ['rgb(244, 238, 220)', 'rgb(252, 249, 237)', 'rgb(252, 249, 237)', 'rgb(18, 52, 86)', 'rgb(255, 165, 0)']);
  await page.evaluate(() => document.documentElement.setAttribute('data-ds-dark-theme', ''));
  await page.locator('body[data-window-tea-paper]').waitFor({ state: 'detached' });
  assert.deepEqual(await colors(menus), menus.map(() => 'rgb(255, 255, 255)'));
  await page.evaluate(() => {
    document.documentElement.removeAttribute('data-ds-dark-theme');
    document.querySelector('[role=dialog]').remove();
    document.querySelector('#root').inert = false;
    document.querySelector('#chat').hidden = true;
    const panel = document.querySelector('#global');
    panel.hidden = false;
    panel.innerHTML = '<div data-testid="task-manager-page"><div class="test_card" data-tool="schedule_create"></div></div>';
  });
  await page.locator('#global[data-window-tea-paper="cream"]').waitFor();
  assert.deepEqual(await colors(['.test_card']), ['rgb(252, 249, 237)']);
  await page.evaluate(() => window.unmountTheme());
  assert.equal(await page.locator('body[data-window-tea-paper]').count(), 0);
  assert.deepEqual(await colors(menus), menus.map(() => 'rgb(255, 255, 255)'));
});

test('Windows caption buttons receive palette changes through the host style observer', async t => {
  const page = await themePage(t);
  await page.locator('.window-tea-trigger').click();
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-windows-titlebar', '');
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'var(--dsw-specific-sidebar-fill)';
    document.body.append(probe);
    window.caption = [];
    new MutationObserver(() => window.caption.push(getComputedStyle(probe).backgroundColor))
      .observe(document.body, { attributes: true, attributeFilter: ['style'] });
  });
  for (const paper of ['rose', 'mist', 'oat', 'cream', 'sage']) {
    await page.locator('[data-tea-swatch=' + paper + ']').click();
  }
  assert.deepEqual(await page.evaluate(() => window.caption), [
    'rgb(247, 233, 233)', 'rgb(230, 238, 244)', 'rgb(246, 243, 234)',
    'rgb(241, 234, 215)', 'rgb(231, 234, 220)',
  ]);
  await page.evaluate(() => document.documentElement.setAttribute('data-ds-dark-theme', ''));
  await page.locator('body[data-window-tea-paper]').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.caption.at(-1)), 'rgba(0, 0, 0, 0)');
  await page.evaluate(() => document.documentElement.removeAttribute('data-ds-dark-theme'));
  await page.locator('body[data-window-tea-paper]').waitFor();
  await page.evaluate(() => window.unmountTheme());
  assert.equal(await page.evaluate(() => window.caption.at(-1)), 'rgba(0, 0, 0, 0)');
});

test('petal count, speed and opacity affect real animations and persist across mounts', async t => {
  const page = await themePage(t, 1360, 'no-preference');
  await page.locator('.window-tea-trigger').click();
  await page.locator('#window-tea-options summary').click();
  const sliders = page.getByRole('slider');
  await sliders.nth(0).press('Home');
  await sliders.nth(1).press('End');
  await sliders.nth(2).press('Home');
  await page.evaluate(() => { window.unmountTheme(); window.mountTheme(); });
  const petals = page.locator('.window-tea-falling-petal:visible');
  await petals.first().waitFor();
  assert.equal(await petals.count(), 2);
  const info = await petals.first().evaluate(node => {
    const animation = node.getAnimations()[0];
    return [animation.effect.getTiming().duration, Math.max(...animation.effect.getKeyframes().map(frame => Number(frame.opacity || 0)))];
  });
  assert.deepEqual(info, [15000, 0.1]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.window-tea-petals').waitFor({ state: 'hidden' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await petals.first().waitFor();
  await page.locator('.window-tea-trigger').click();
  await page.getByRole('button', { name: '花瓣飘动' }).click();
  await page.locator('.window-tea-petals').waitFor({ state: 'hidden' });
});

test('semantic forms recover missing native anchors but ambiguous editors do not receive decorations', async t => {
  const page = await themePage(t);
  const table = page.locator('.window-tea-table');
  await table.waitFor();
  await page.evaluate(() => {
    const card = document.querySelector('#composer');
    card.removeAttribute('data-composer-card');
    card.setAttribute('role', 'form');
    document.querySelector('#conversation').removeAttribute('data-content-phase');
  });
  await page.locator('[data-window-tea-composer]').waitFor();
  assert.ok(await table.isVisible());
  await page.evaluate(() => {
    const copy = document.querySelector('#composer').cloneNode(true);
    copy.id = 'other-form';
    copy.style.cssText = 'position:absolute; top:500px; left:20%; width:60%; height:80px';
    copy.removeAttribute('data-window-tea-composer');
    document.querySelector('#main').append(copy);
  });
  await table.waitFor({ state: 'hidden' });
  await page.locator('[data-window-tea-degraded]').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    document.querySelector('#other-form').remove();
    document.querySelector('#conversation').removeAttribute('data-conversation-content');
    const flow = document.querySelector('#message-flow');
    flow.removeAttribute('data-chat-flow');
    flow.setAttribute('role', 'log');
    flow.hidden = false;
  });
  await page.locator('[data-phase="active"] .window-tea-daisies').waitFor();
  await page.evaluate(() => window.unmountTheme());
  assert.equal(await page.locator('[data-window-tea-composer]').count(), 0);
});

test('moving a floating plugin leaves native controls and the opposite flower available', async t => {
  const page = await themePage(t);
  await page.locator('.window-tea-tulips').waitFor();
  const before = await page.locator('.window-tea-tulips').boundingBox();
  await page.evaluate(() => {
    const plugin = document.createElement('button');
    plugin.id = 'floating-tool';
    plugin.style.cssText = 'position:fixed;right:22px;bottom:20px;width:100px;height:110px';
    document.body.append(plugin);
  });
  await page.waitForFunction(() => {
    const n = document.querySelector('.window-tea-tulips');
    return n.hidden || n.getBoundingClientRect().bottom <= document.querySelector('#floating-tool').getBoundingClientRect().top - 7;
  });
  assert.ok(await page.locator('.window-tea-daisies').isVisible());
  const trigger = page.locator('.window-tea-trigger');
  const original = await trigger.boundingBox();
  await page.locator('#floating-tool').evaluate((node, pos) => {
    Object.assign(node.style, { left: pos.x + 'px', top: pos.y + 'px', height: '30px', right: 'auto', bottom: 'auto' });
  }, original);
  await page.waitForFunction(() => {
    const rect = document.querySelector('.window-tea-trigger').getBoundingClientRect();
    const tool = document.querySelector('#floating-tool').getBoundingClientRect();
    return rect.right <= tool.left || rect.top >= tool.bottom || rect.left >= tool.right;
  });
  assert.deepEqual(await page.locator('.window-tea-tulips').boundingBox(), before);
  await page.locator('#floating-tool').evaluate(n => n.remove());
  await page.waitForFunction(x => document.querySelector('.window-tea-trigger').getBoundingClientRect().x === x, original.x);
});

test('mini envelope and menu retain tea notes when the session list fills up', async t => {
  const page = await themePage(t);
  const mini = page.locator('.window-tea-letter[data-mini]');
  await page.evaluate(() => {
    document.querySelector('#navigation').innerHTML = '<button style="height:720px;display:block">会话</button>';
  });
  await mini.waitFor();
  await mini.locator('button.window-tea-hotspot').click();
  await page.getByRole('button', { name: '换一张' }).click();
  await page.keyboard.press('Escape');
  assert.ok(await page.getByRole('button', { name: '打开花信', exact: true }).isVisible());
  await page.locator('.window-tea-table .window-tea-hotspot').focus();
  assert.ok(await page.getByRole('button', { name: '点亮茶桌', exact: true }).isVisible());
  await page.locator('#navigation button').evaluate(n => { n.style.height = '796px'; });
  await mini.waitFor({ state: 'hidden' });
  await page.locator('.window-tea-trigger').click();
  await page.getByRole('button', { name: '今日花信' }).click();
  const note = page.locator('.window-tea-menu-note');
  const first = await note.textContent();
  await page.getByRole('button', { name: '换一张茶签' }).click();
  assert.notEqual(await note.textContent(), first);
  await page.getByRole('button', { name: '静读模式' }).click();
  await note.waitFor({ state: 'hidden' });
});

test('Windows contrast, economy mode, suspension and enlarged controls recover', async t => {
  const page = await themePage(t, 1360, 'no-preference');
  const petals = page.locator('.window-tea-petals');
  await petals.waitFor();
  const trigger = page.locator('.window-tea-trigger');
  await trigger.click();
  const economy = page.getByRole('button', { name: '节能模式' });
  await economy.click();
  await petals.waitFor({ state: 'hidden' });
  await page.locator('.window-tea-table').waitFor();
  await page.evaluate(() => { window.unmountTheme(); window.mountTheme(); });
  await trigger.click();
  assert.equal(await economy.getAttribute('aria-pressed'), 'true');
  await economy.click();
  await petals.waitFor();
  await page.keyboard.press('Escape');
  for (const hidden of [true, false]) {
    await page.evaluate(value => {
      Object.defineProperty(document,'hidden',{configurable:true,value});
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await petals.waitFor({ state: hidden ? 'hidden' : 'visible' });
  }
  await page.emulateMedia({ forcedColors: 'active' });
  await page.locator('body[data-window-tea-paper]').waitFor({state:'detached'});
  assert.equal(await trigger.isVisible(), false);
  await page.emulateMedia({ forcedColors: 'none' });
  await trigger.click();
  await page.setViewportSize({width: 590, height: 480});
  for (const scale of [1.25, 1.5, 2]) {
    await page.addStyleTag({content: '#window-tea-options button {font-size:' + 14*scale + 'px !important}'});
    await economy.scrollIntoViewIfNeeded();
    assert.ok(await economy.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
});

test('500 messages and text streaming do not rescan the entire conversation', async t => {
  const page = await themePage(t);
  await page.evaluate(() => {
    const flow = document.querySelector('#message-flow');
    document.querySelector('#conversation').dataset.contentPhase = 'active';
    flow.hidden = false;
    flow.style.overflow = 'auto';
    flow.innerHTML = '<div>message</div>'.repeat(500);
    window.scans = 0;
    const root = document.querySelector('#root');
    const query = root.querySelectorAll.bind(root);
    root.querySelectorAll = s => { window.scans++; return query(s); };
  });
  await page.waitForTimeout(350);
  const scans = await page.evaluate(async () => {
    const node = document.querySelector('#message-flow').lastChild;
    window.scans = 0;
    for (let i = 0; i < 40; i++) {
      node.textContent = 'chunk ' + i;
      await new Promise(requestAnimationFrame);
    }
    return window.scans;
  });
  assert.ok(scans < 10, 'unexpected full scans ' + scans);
});

test('scroll and rich text streaming stay local while plugin dialogs still block the scene', async t => {
  const page = await themePage(t);
  await page.evaluate(() => {
    const flow = document.querySelector('#message-flow');
    document.querySelector('#conversation').dataset.contentPhase = 'active';
    flow.hidden = false;
    flow.style.overflow = 'auto';
    flow.innerHTML = '<section><p>message</p><button>copy</button></section>'.repeat(1000);
    const root = document.querySelector('#root');
    const query = root.querySelectorAll.bind(root);
    root.querySelectorAll = s => { if (s === '[data-conversation-content]') window.scans++; return query(s); };
  });
  await page.locator('#dsh-window-tea-art[data-phase=active]').waitFor({state:'attached'});
  await page.waitForTimeout(250);
  const result = await page.evaluate(async () => {
    const flow = document.querySelector('#message-flow');
    window.scans = 0;
    for (let j = 0; j < 32; j++) {
      flow.scrollTop = j * 100;
      flow.lastChild.firstChild.innerHTML = '<strong>chunk ' + j + '</strong>';
      await new Promise(requestAnimationFrame);
    }
    return {scans:window.scans, offset:flow.scrollTop};
  });
  assert.ok(result.offset > 2000);
  assert.ok(result.scans < 5, JSON.stringify(result));
  await page.evaluate(() => {
    const dialog = document.createElement('dialog');
    dialog.className = 'cm-dialog';
    dialog.textContent = 'cost';
    document.querySelector('#message-flow').append(dialog);
    dialog.showModal();
  });
  const trigger = page.locator('.window-tea-trigger');
  await trigger.waitFor({state:'hidden'});
  await page.evaluate(() => document.querySelector('dialog').close());
  await trigger.waitFor();
  // Tool previews can be inserted beneath an existing message, without a portal.
  await page.evaluate(() => {
    document.querySelector('#message-flow').lastChild.insertAdjacentHTML('afterend',
      '<div id="tool-preview" role="dialog" aria-modal="true" style="position:fixed;inset:0">preview</div>');
  });
  await trigger.waitFor({state:'hidden'});
  await page.locator('#tool-preview').evaluate(el => el.remove());
  await trigger.waitFor();
  await page.evaluate(() => {
    window.scans = 0;
    document.querySelector('#message-flow').firstElementChild.insertAdjacentHTML('afterbegin',
      '<div data-width-handle style="position:absolute;left:0;width:4px;height:40px"></div>');
  });
  await page.waitForFunction(() => window.scans > 0);
});

test('nested portal screenshots restore after modal close and paper round trip', async t => {
  const page = await themePage(t);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div id="popup" role="listbox" style="position:fixed;top:10px;left:10px;width:160px;height:90px;background:var(--dsw-specific-menu)"><div style="height:38px;background:var(--dsw-alias-bg-layer-2)"></div></div>');
  });
  const snap = () => page.locator('#popup').screenshot({animations:'disabled'});
  const first = await snap();
  await page.locator('.window-tea-trigger').click();
  await page.locator('[data-tea-swatch=rose]').click();
  assert.notDeepEqual(await snap(), first);
  await page.locator('[data-tea-swatch=sage]').click();
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend',
    '<div role="dialog" aria-modal="true">settings<div role="alertdialog" aria-modal="true">confirm</div></div>'));
  await page.locator('.window-tea-trigger').waitFor({ state:'hidden' });
  await page.evaluate(() => document.querySelector('[role=alertdialog]').remove());
  assert.equal(await page.locator('.window-tea-trigger').isVisible(), false);
  await page.evaluate(() => document.querySelector('[role=dialog]').remove());
  await page.locator('.window-tea-trigger').waitFor();
  assert.deepEqual(await snap(), first);
});

test('retained modal and composer visibility changes release and recover the scene', async t => {
  const page = await themePage(t);
  const trigger = page.locator('.window-tea-trigger');
  await trigger.waitFor();
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend',
    '<div id="modal" role="dialog" aria-modal="true" style="display:none">settings</div>'));
  await page.waitForTimeout(200);
  await page.locator('#modal').evaluate(el => el.style.display = 'block');
  await trigger.waitFor({state:'hidden',timeout:1500});
  await page.locator('#modal').evaluate(el => el.style.display = 'none');
  await trigger.waitFor();
  await page.locator('#composer').evaluate(el => el.style.visibility = 'hidden');
  await trigger.waitFor({state:'hidden'});
  await page.locator('#composer').evaluate(el => el.style.visibility = 'visible');
  await trigger.waitFor({timeout:1500});
});

test('rendered table has no dead keyboard action when economy is enabled', async t => {
  const page = await themePage(t);
  const action = page.getByRole('button', {name:'点亮茶桌'});
  await action.waitFor();
  await page.locator('.window-tea-trigger').click();
  const economy = page.getByRole('button', { name: '节能模式' });
  await economy.click();
  await action.waitFor({state:'hidden',timeout:1500});
  await page.locator('.window-tea-table').waitFor();
  await economy.click();
  await action.waitFor();
});

test('preferences synchronize across same-origin windows without remounting', async t => {
  const page = await themePage(t);
  const other = await page.context().newPage();
  await other.route('http://warm-note.test/other', r => r.fulfill({contentType:'text/html',body:'<body></body>'}));
  await other.goto('http://warm-note.test/other');
  await other.evaluate(() => localStorage.setItem('dsh-window-tea-preferences-v1', JSON.stringify({paper:'mist', quiet:true})));
  await page.locator('body[data-window-tea-paper=mist]').waitFor();
  await page.locator('.window-tea-table').waitFor({state:'hidden'});
  await other.evaluate(() => localStorage.removeItem('dsh-window-tea-preferences-v1'));
  await page.locator('body[data-window-tea-paper=sage]').waitFor();
  await page.locator('.window-tea-table').waitFor();
});

test('offline preview works without a server and stays usable in a short window', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  await page.context().setOffline(true);
  await page.goto(new URL('../../../docs/preview.html', import.meta.url).href);
  await page.locator('.window-tea-table').waitFor();
  await page.locator('.window-tea-letter button.window-tea-hotspot').click();
  await page.getByRole('button', { name: '换一张' }).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#window-tea-letter-card').isVisible(), false);
  await page.locator('#active').click();
  await page.locator('#dsh-window-tea-art[data-phase="active"]').waitFor();
  await page.locator('#inspect').click();
  await page.locator('[data-rightbar-col]').waitFor();
  await page.setViewportSize({ width: 400, height: 320 });
  await page.locator('.window-tea-trigger').click();
  await page.locator('#window-tea-options summary').click();
  await page.getByRole('button', { name: '恢复默认设置' }).click();
  const box = await page.locator('#window-tea-options').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 400 && box.y + box.height <= 320);
});
