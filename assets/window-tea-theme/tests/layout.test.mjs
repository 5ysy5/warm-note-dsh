import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = new URL('../scene.js', import.meta.url);
const loadScene = (globals = {}) => {
  const context = vm.createContext(globals);
  vm.runInContext(readFileSync(source, 'utf8'), context);
  return context;
};

const hero = {
  center: { left: 280, top: 40, right: 1800, bottom: 1000 },
  card: { left: 570, top: 515, right: 1510, bottom: 640 },
  viewport: { width: 1800, height: 1000 },
  headlineTop: 445, phase: 'hero',
  ratios: { window: 519/534, table: 1580/569, tulips: 348/550, letter: 485/475, daisies: 541/550 },
};

test('the window is centered over the title and the full tea table fits under the input', () => {
  const { window, table } = loadScene().placeTeaRoom(hero);
  assert.equal(window.left + window.width / 2, (hero.card.left + hero.card.right) / 2);
  assert.ok(window.top + window.width / hero.ratios.window <= hero.headlineTop);
  assert.equal(table.width, Math.floor((hero.card.right - hero.card.left) * .75));
  assert.equal(table.left + table.width / 2, window.left + window.width / 2);
  assert.ok(table.top >= hero.card.bottom + 20);
  assert.ok(table.top + table.width / hero.ratios.table <= hero.center.bottom);
});

test('the home scene keeps foliage in the lower corners with clear space beside the composer', () => {
  const result = loadScene().placeTeaRoom(hero);
  assert.deepEqual(Object.keys(result).sort(), ['daisies', 'table', 'tulips', 'window']);
  assert.ok(result.daisies.top > hero.card.bottom && result.daisies.left + result.daisies.width < result.table.left);
  assert.ok(result.tulips.left >= result.table.left + result.table.width + 16);
  assert.ok(result.tulips.top >= hero.card.bottom);
  assert.ok(result.tulips.top + result.tulips.width / hero.ratios.tulips <= hero.center.bottom);
  for (const name of ['daisies', 'tulips']) {
    assert.ok(result[name].width <= 172);
    assert.ok(result[name].width / hero.ratios[name] <= 183);
  }
});

test('the clickable flower letter shrinks to a mini envelope before yielding to a full list', () => {
  const { placeTeaLetter } = loadScene();
  const sidebar = { left: 0, top: 40, right: 280, bottom: 980 };
  const gap = { sidebar, rowBottom: 681, footerTop: 900, ratio: 1.02 };
  const letter = placeTeaLetter(gap);
  assert.equal(letter.width, 140);
  assert.ok(letter.top > gap.rowBottom);
  assert.ok(letter.top + letter.width / gap.ratio < gap.footerTop);
  const smallerLetter = placeTeaLetter({ ...gap, rowBottom: 773 });
  assert.ok(smallerLetter.width < letter.width && smallerLetter.top > 773);
  const mini = placeTeaLetter({ ...gap, rowBottom: 815 });
  assert.ok(mini.mini && mini.width >= 48 && mini.top > 815);
  assert.equal(placeTeaLetter({ ...gap, rowBottom: 850 }), null);
});

test('a narrow composer can lose the table without losing otherwise fitting flowers', () => {
  const { placeTeaRoom } = loadScene();
  const scene = placeTeaRoom({ ...hero, card: { ...hero.card, left: 840, right: 1240 } });
  assert.equal(scene.table, undefined);
  assert.ok(scene.daisies && scene.tulips);
});

test('ultrawide windows grow the scene within the image and viewport limits', () => {
  const { placeTeaRoom } = loadScene();
  const wide = { ...hero, center: { left: 280, top: 40, right: 3440, bottom: 1440 },
    viewport: { width: 3440, height: 1440 }, headlineTop: 600,
    card: { left: 1360, top: 690, right: 2360, bottom: 840 } };
  const result = placeTeaRoom(wide);
  assert.ok(result.window.width > 254 && result.window.width <= 369);
  assert.ok(result.daisies.width > 172 && result.daisies.width <= 250);
  assert.ok(result.table.width > 750 && result.table.width <= 900);
  assert.ok(result.tulips.left + result.tulips.width <= wide.center.right);
});

test('the full centered composition yields to active chats, inspection and narrow windows', () => {
  const { placeTeaRoom } = loadScene();
  for (const options of [
    { ...hero, phase: 'active' },
    { ...hero, inspector: true },
    { ...hero, center: { ...hero.center, right: 840 }, viewport: { width: 840, height: 1000 } },
  ]) assert.equal(Object.keys(placeTeaRoom(options)).length, 0);
});

test('an active chat keeps just the bottom flowers outside the messages', () => {
  const { placeTeaChat } = loadScene();
  const textArea = { left: 547, right: 1533 };
  const positions = placeTeaChat({ ...hero, textArea, phase: 'active' });
  assert.deepEqual(Object.keys(positions).sort(), ['daisies', 'tulips']);
  assert.ok(positions.daisies.left + positions.daisies.width < textArea.left);
  assert.ok(positions.tulips.left > textArea.right);
  for (const [name, position] of Object.entries(positions)) {
    const bottom = position.top + position.width / hero.ratios[name];
    assert.ok(position.width <= 150);
    assert.ok(position.width / hero.ratios[name] <= 159);
    assert.ok(position.top > hero.center.top + 70);
    assert.ok(bottom < hero.card.top, 'art must clear the full-width composer fade');
  }
});

test('active chat preserves the other side when an inspector consumes one gutter', () => {
  const { placeTeaChat } = loadScene();
  const result = placeTeaChat({ ...hero, textArea: { left: 505, right: 1187 }, phase: 'active',
    center: { ...hero.center, right: 1200 }, inspector: true });
  assert.deepEqual(Object.keys(result).sort(), ['daisies']);
});

test('ambient petals cover the hero but stay out of the active message column', () => {
  const { teaPetalLanes } = loadScene();
  const surface = { left: 280, right: 1800 };
  const text = { left: 560, right: 1520 };
  const widths = (phase, textArea) => Array.from(teaPetalLanes(surface, phase, textArea));
  assert.deepEqual(widths('hero'), [760, 760]);
  assert.deepEqual(widths('active', text), [269, 269]);
  assert.deepEqual(widths('active', { left: 295, right: 1775 }), [0, 0]);
});

test('an empty chat with a low viewport keeps the window when the dining table no longer fits', () => {
  const options = { ...hero, center: { ...hero.center, bottom: 730 }, viewport: { ...hero.viewport, height: 730 } };
  const result = loadScene().placeTeaRoom(options);
  assert.ok(result.window);
  assert.equal(result.table, undefined);
  assert.equal(result.tulips, undefined);
});

test('a mounted but aria-hidden inspector does not consume the scene’s space', () => {
  const { teaInspectorOpen } = loadScene({ getComputedStyle: () => ({ visibility: 'visible' }) });
  const panel = (hidden, width) => ({
    isConnected: true,
    closest: (selector) => hidden && selector.includes('[aria-hidden="true"]') ? {} : null,
    getBoundingClientRect: () => ({ width, height: 100 }),
  });
  assert.equal(teaInspectorOpen(panel(true, 576)), false);
  assert.equal(teaInspectorOpen(panel(false, 0)), false);
  assert.equal(teaInspectorOpen(panel(false, 576)), true);
});

test('sidebar pages get a theme surface even without a composer', () => {
  const { findTeaSurface } = loadScene({ getComputedStyle: () => ({ visibility: 'visible' }) });
  const globalPanel = (hidden) => ({
    isConnected: true,
    closest: () => hidden ? {} : null,
    getBoundingClientRect: () => ({ width: 840, height: 600 }),
  });
  const visible = globalPanel(false);
  const root = { querySelectorAll: () => [globalPanel(true), visible] };
  assert.equal(findTeaSurface({ root }), visible);
  assert.equal(findTeaSurface({ root, dark: true }), null);
  const normalRoot = { querySelectorAll: () => [globalPanel(true)] };
  const main = {};
  assert.equal(findTeaSurface({ root: normalRoot, main }), null);
  assert.equal(findTeaSurface({ root: normalRoot, main, card: {} }), main);
});

test('the full Warm Note label fits beside the native toolbar controls', () => {
  const { placeTeaControls } = loadScene();
  const inspector = { left: 1757, right: 1794, top: 48, bottom: 80 };
  const header = { ...hero, obstacles: [inspector] };
  const menu = placeTeaControls(header);
  assert.ok(menu.width >= 130);
  assert.ok(menu.left > hero.center.right - 210);
  assert.ok(menu.left + menu.width <= inspector.left - 8);
  assert.ok(menu.top < hero.card.top);
  const folder = { left: 1694, right: 1735, top: 48, bottom: 80 };
  const besideFolder = placeTeaControls({ ...header, obstacles: [inspector, folder] });
  assert.ok(besideFolder.left + besideFolder.width <= folder.left - 8);
  const narrow = placeTeaControls({ ...header, viewport: { width: 590, height: 900 } });
  assert.equal(narrow.compact, true);
  assert.ok(narrow.left + narrow.width < 590);
  const blocked = { left: 1550, right: 1800, top: 40, bottom: 90 };
  const belowToolbar = placeTeaControls({ ...header, obstacles: [blocked] });
  assert.equal(belowToolbar.compact, true);
  assert.ok(belowToolbar.top >= blocked.bottom + 8);
  assert.equal(placeTeaControls({ ...header, obstacles: [blocked], headlineTop: 100 }), null);
});

test('the settings trigger and group expose the full Warm Note name', () => {
  const document = {
    createElement: () => ({
      dataset: {},
      append() {},
      addEventListener() {},
      setAttribute(name, value) { this[name] = value; },
    }),
  };
  const { trigger, panel } = loadScene({ document }).createTeaControls({});
  assert.equal(trigger.textContent, '温笺（Warm Note）');
  assert.equal(panel['aria-label'], '温笺（Warm Note）设置');
});

test('legacy settings migrate and invalid preferences fall back independently', () => {
  const store = { 'dsh-window-tea-paper': 'cream', 'dsh-window-tea-quiet': 'true', 'dsh-window-tea-petals': 'false' };
  const scene = loadScene({ window: { localStorage: { getItem: key => store[key] } } });
  const old = scene.readTeaPreferences();
  assert.equal(old.paper, 'cream');
  assert.equal(old.quiet, true);
  assert.equal(old.falling, false);
  store['dsh-window-tea-preferences-v1'] = JSON.stringify({ paper: 'constructor', table: false, count: 5, speed: 0, opacity: 900 });
  const safe = scene.readTeaPreferences();
  assert.deepEqual([safe.paper, safe.table, safe.count, safe.speed, safe.opacity], ['sage', false, 12, 100, 58]);
  store['dsh-window-tea-preferences-v1'] = '{';
  assert.equal(scene.readTeaPreferences().paper, 'sage');
});
