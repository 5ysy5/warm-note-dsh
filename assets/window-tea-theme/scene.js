const teaName = '温笺（Warm Note）';

const teaPapers = { sage: '浅绿纸', cream: '淡黄纸', mist: '雾蓝纸', rose: '樱粉纸', oat: '燕麦白' };
const teaDecorations = { window: '拱窗', table: '甜点桌', flowers: '下角花束', rim: '花边', letter: '花信', falling: '花瓣飘动' };
const teaPresets = {
  极简: [],
  适中: ['window', 'table', 'rim', 'letter'],
  丰富: Object.keys(teaDecorations),
};
const teaRanges = {
  count: ['数量', 2, 12, 2, 12, '片'],
  speed: ['速度', 50, 200, 10, 100, '%'],
  opacity: ['不透明度', 10, 100, 1, 58, '%'],
};
const teaPreferenceKey = 'dsh-window-tea-preferences-v1';

function teaPreset(name) {
  return Object.fromEntries(Object.keys(teaDecorations).map(key => [key, teaPresets[name].includes(key)]));
}

function teaPreferences(saved = {}) {
  const state = { paper: 'sage', quiet: false, economy: false, ...teaPreset('丰富') };
  if (typeof saved?.paper === 'string' && Object.hasOwn(teaPapers, saved.paper)) state.paper = saved.paper;
  for (const key of ['quiet', 'economy', ...Object.keys(teaDecorations)]) {
    if (typeof saved?.[key] === 'boolean') state[key] = saved[key];
  }
  for (const [key, [, min, max, step, fallback]] of Object.entries(teaRanges)) {
    const value = saved?.[key];
    state[key] = Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0 ? value : fallback;
  }
  return state;
}

function readTeaPreferences() {
  try {
    const storage = window.localStorage;
    const data = storage.getItem(teaPreferenceKey);
    if (data) return teaPreferences(JSON.parse(data));
    return teaPreferences({
      paper: storage.getItem('dsh-window-tea-paper'),
      quiet: storage.getItem('dsh-window-tea-quiet') === 'true',
      falling: storage.getItem('dsh-window-tea-petals') !== 'false',
    });
  } catch { return teaPreferences(); }
}

const teaSelectors = {
  card: '[data-composer-card]',
  content: '[data-conversation-content]',
  fallbackContent: '[data-content-phase], [class*="_conversationContent"], [role="log"]',
  composerCandidates: ['form, [role="form"]', '[class*="_composerCard"]'],
  editor: 'textarea, [role="textbox"][aria-multiline="true"], [contenteditable="true"]',
  legacyCenter: '[class*="_centerCol"]',
  main: ['main', '[role="main"]', '[class*="_mainPanel"]'],
  globalPanel: '[data-global-panel="true"]',
  pluginView: '[data-conversation-scroll][data-lc-surface], [data-conversation-scroll] .lc-root',
  sidebar: ['[data-sidebar-col]', '[data-slot="sidebar"]', '[class*="_sidebarCol"]'],
  sidebarRoot: '[data-slot="sidebar"]',
  sidebarFooter: ['[data-slot="sidebar.footer"]', '[class*="_footArea"]'],
  sidebarRows: 'button, a, [role="treeitem"], [role="button"], [class*="_sessionRow"], [class*="_projectRow"]',
  newSession: ':is(button, [role="button"])[class*="_newSession"]',
  selectedRow: '[aria-current="page"], [aria-selected="true"], [data-selected="true"], [class*="_sessionRow"][class*="_selected"]',
  heading: ['h1', '[role="heading"][aria-level="1"]', '[class*="_headline"]'],
  inspector: '[data-rightbar-col], [class*="_rightbarCol"], [data-sidebar-right-panel]',
  messageColumn: '[data-chat-flow], [data-width-handle], [role="log"]',
  header: ['[role="banner"]', 'header'],
  headerControls: ':is([role="banner"], header) :is(button, a, [role="button"], [role="tab"]), [data-window-drag] button, [data-sidebar-right-expand], [data-sidebar-right-toggle]',
  dialog: ':is([role="dialog"], [role="alertdialog"])[aria-modal="true"], dialog[open], [data-sidebar-drawer]',
};

const teaPropActions = {
  table: '点亮茶桌',
  letter: '打开花信',
};

const teaNotes = [
  '莓果红茶 · 让果香慢一点散开。',
  '柠檬热茶 · 杯沿留一片明黄。',
  '茉莉花茶 · 把窗开一条细缝。',
  '蜂蜜奶茶 · 司康还有一块。',
];

// Bounds are already in CSS pixels. Multiplying by devicePixelRatio would scale twice.
function teaArtScale(width, height) {
  if (width < 1000) return Math.max(.85, width / 1000);
  return 1 + Math.max(0, Math.min(.45, (width - 1300) / 2400, (height - 960) / 1000));
}

function placeTeaRoom({ center, card, viewport, headlineTop, phase, inspector, ratios, showTable = true }) {
  const left = Math.max(center.left, 0);
  const right = Math.min(center.right, viewport.width);
  const top = Math.max(center.top, 0);
  const bottom = Math.min(center.bottom, viewport.height);
  const width = right - left;
  if (phase !== 'hero' || inspector || width < 650 || card.bottom <= card.top ||
      card.left < left || card.right > right || card.top < top || card.bottom > bottom) return {};

  const scale = teaArtScale(width, bottom - top);
  const mid = (card.left + card.right) / 2;
  const roof = top + 66;
  const heading = Math.min(headlineTop ?? card.top - 108, card.top - 50);
  const win = Math.floor(Math.min(254 * scale, (heading - roof - 24) * ratios.window,
    width * .38, 2 * (mid - left - 16), 2 * (right - mid - 16)));
  const scene = {};
  if (win >= 128) scene.window = { left: mid - win / 2, top: heading - 24 - win / ratios.window, width: win };

  const tableGap = 31;
  const floor = bottom - 21;
  const freeHeight = floor - card.bottom - tableGap;
  const tableWidth = Math.floor(Math.min((card.right - card.left) * .75 * Math.min(1.2, scale),
    freeHeight * ratios.table, 1250));
  if (showTable && tableWidth >= 335) {
    const breathingRoom = freeHeight - tableWidth / ratios.table;
    scene.table = { left: mid - tableWidth / 2, top: card.bottom + tableGap + breathingRoom * .63, width: tableWidth };
  }
  const tableRight = scene.table ? scene.table.left + tableWidth : mid;
  const bouquetHeight = Math.min(183 * scale, floor - card.bottom - 13);
  const tulips = Math.floor(Math.min(172 * scale, width * .25, right - tableRight - 46, bouquetHeight * ratios.tulips));
  if (tulips >= 73) scene.tulips = { left: right - tulips - 21, top: floor - tulips / ratios.tulips, width: tulips };
  const daisies = Math.floor(Math.min(172 * scale, width * .25, (scene.table?.left ?? mid) - left - 47, bouquetHeight * ratios.daisies));
  if (daisies >= 73) scene.daisies = { left: left + 19, top: floor - daisies / ratios.daisies, width: daisies };
  return scene;
}

function placeTeaChat({ center, card, textArea, viewport, ratios, phase }) {
  if (phase !== 'active') return {};
  const top = Math.max(center.top, 0) + 91;
  // The native composer fades across the whole column, including both side gutters.
  const bottom = Math.min(center.bottom, viewport.height, card.top) - 19;
  const left = Math.max(center.left, 0) + 15;
  const right = Math.min(center.right, viewport.width) - 15;
  const lanes = [
    { name: 'daisies', start: left, end: textArea.left - 13 },
    { name: 'tulips', start: textArea.right + 13, end: right },
  ];
  const scene = {};
  const scale = teaArtScale(right - left + 30, Math.min(center.bottom, viewport.height) - Math.max(center.top, 0));
  const bouquetHeight = Math.min(159 * scale, bottom - top);

  for (const [i, { name, start, end }] of lanes.entries()) {
    const availableWidth = end - start;
    const width = Math.floor(Math.min(150 * scale, availableWidth, bouquetHeight * ratios[name]));
    if (width < 59) continue;
    scene[name] = { left: i === 0 ? start : end - width, top: bottom - width / ratios[name], width };
  }
  return scene;
}

function teaPetalLanes(surface, phase, textArea) {
  if (phase === 'hero') {
    const half = Math.max(0, (surface.right - surface.left) / 2);
    return [half, half];
  }
  if (!textArea) return [0, 0];
  return [textArea.left - surface.left - 11, surface.right - textArea.right - 11]
    .map((width) => width >= 36 ? width : 0);
}

function createTeaPetals() {
  const stage = document.createElement('div');
  stage.className = 'window-tea-petals';
  stage.setAttribute('aria-hidden', 'true');
  stage.hidden = true;
  const falling = [
    { x: 5, size: 14, drift: 82, speed: 24, delay: -11, turn: 134 },
    { x: 28, size: 8, drift: 107, speed: 30, delay: -22, turn: -190 },
    { x: 37, size: 10, drift: 65, speed: 26, delay: -8, turn: 174 },
    { x: 54, size: 13, drift: 116, speed: 33, delay: -25, turn: -138 },
    { x: 66, size: 7, drift: 58, speed: 22, delay: -17, turn: 213 },
    { x: 78, size: 11, drift: 94, speed: 29, delay: -3, turn: -161 },
  ];
  const lanes = ['left', 'right'].map((side, laneIndex) => {
    const lane = document.createElement('div');
    lane.className = `window-tea-petal-lane window-tea-petal-${side}`;
    for (const [index, item] of falling.entries()) {
      const petal = document.createElement('i');
      petal.className = `window-tea-falling-petal window-tea-petal-shape-${(laneIndex + index) % 3}`;
      petal.style.left = `${item.x}%`;
      petal.style.setProperty('--tea-petal-size', `${item.size}px`);
      petal.style.setProperty('--tea-petal-drift', `${item.drift}px`);
      petal.style.setProperty('--tea-petal-speed', `${item.speed + laneIndex * 2}s`);
      petal.style.setProperty('--tea-petal-delay', `${item.delay - laneIndex * 4}s`);
      petal.style.setProperty('--tea-petal-turn', `${item.turn}deg`);
      lane.append(petal);
    }
    stage.append(lane);
    return lane;
  });
  return { stage, lanes };
}

function measureTeaTextArea(columns, card) {
  let left = card.left;
  let right = card.right;
  for (const node of columns) {
    const bounds = measureTeaElement(node);
    if (!bounds) continue;
    left = Math.min(left, bounds.left);
    right = Math.max(right, bounds.right);
  }
  return { left, right };
}

function placeTeaLetter({ sidebar, rowBottom, footerTop, ratio }) {
  const room = footerTop - Math.max(sidebar.top, rowBottom) - 26;
  const width = Math.floor(Math.min((sidebar.right - sidebar.left) / 2, room * ratio));
  if (width < 48) return null;
  return { left: (sidebar.right + sidebar.left - width) / 2, top: footerTop - width / ratio - 13, width, mini: width < 92 };
}

function placeTeaControls({ center, viewport, obstacles, card, headlineTop }) {
  const height = 30;
  const left = Math.max(center.left, 0) + 16;
  const top = Math.max(center.top, 0) + 9;
  const right = Math.min(center.right, viewport.width) - 14;
  if (right - left < 48 || top + height > viewport.height) return null;
  const row = obstacles.filter((box) => box.top < top + height && box.bottom > top &&
    box.left < right && box.right > left).sort((a, b) => b.right - a.right);

  function fit(width) {
    let edge = right;
    for (const box of row) {
      if (box.left - 8 < edge && box.right + 8 > edge - width) edge = box.left - 8;
    }
    return edge - width >= left && edge >= right - 123 ? edge - width : null;
  }

  const full = viewport.width >= 620 && right - center.left >= 405 ? fit(136) : null;
  if (full !== null) return { top, left: full, width: 136 };

  const compact = fit(48);
  if (compact !== null) return { top, left: compact, width: 48, compact: true };

  // If the native toolbar fills the first row, use the free space just below it.
  const lowerTop = Math.max(top, ...row.map((box) => box.bottom + 8));
  const limit = Math.min(viewport.height, headlineTop ?? Infinity, card?.top ?? Infinity);
  if (lowerTop + height > limit || obstacles.some((box) =>
    box.top < lowerTop + height && box.bottom > lowerTop && box.left < right && box.right > right - 48)) return null;
  return { top: lowerTop, left: right - 48, width: 48, compact: true };
}

function measureTeaElement(node) {
  if (!node?.isConnected || node.closest('[hidden], [aria-hidden="true"], [inert]') ||
      getComputedStyle(node).visibility !== 'visible') return null;
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

// Include plugin portals outside #root. Avoid scanning individual message actions on scroll.
function teaFloatingControls() {
  const candidates = document.querySelectorAll(
    '[data-window-tea-avoid], [data-floating], [style*="fixed"], button, [role="button"], [role="toolbar"]');
  const floats = new Set();
  for (const node of candidates) {
    if (node.closest('#window-tea-controls, #dsh-window-tea-art, [data-chat-flow], [role="log"]')) continue;
    if (node.matches('[data-window-tea-avoid], [data-floating]') || getComputedStyle(node).position === 'fixed') {
      floats.add(node);
    } else if (node.parentElement && getComputedStyle(node.parentElement).position === 'fixed') {
      floats.add(node.parentElement);
    }
  }
  return [...floats];
}

function avoidTeaObstacles(positions, ratios, obstacles, top) {
  for (const [name, prop] of Object.entries(positions)) {
    if (!prop || !ratios[name]) continue;
    const height = prop.width / ratios[name];
    for (const rect of obstacles) {
      if (rect.right + 8 <= prop.left || rect.left >= prop.left + prop.width + 8 ||
          rect.bottom + 8 <= prop.top || rect.top >= prop.top + height + 8) continue;
      // Only flowers can move vertically without breaking the window/table alignment.
      const above = rect.top - height - 8;
      if ((name === 'daisies' || name === 'tulips') && above >= top) prop.top = above;
      else {
        delete positions[name];
        break;
      }
    }
  }
}

function firstTeaMatch(scope, selectors, accept = measureTeaElement) {
  for (const selector of selectors) {
    const node = Array.from(scope?.querySelectorAll(selector) ?? []).find(accept);
    if (node) return node;
  }
  return null;
}

function teaPhase(content) {
  const phase = content.getAttribute('data-content-phase');
  if (phase) return ['hero', 'active'].includes(phase) ? phase : null;
  if (content.matches('[role="log"]') || firstTeaMatch(content, ['[data-chat-flow]', '[role="log"]'])) return 'active';
  return firstTeaMatch(content, teaSelectors.heading) ? 'hero' : null;
}

function findTeaConversation(root) {
  if (!root) return {};
  // The conversation wrapper can have zero height with absolutely positioned children.
  const visible = node => node.getClientRects().length > 0 &&
    !node.closest('[data-global-panel], [hidden], [aria-hidden="true"], [inert], [role="dialog"]') &&
    getComputedStyle(node).visibility === 'visible';
  let contents = Array.from(root.querySelectorAll(teaSelectors.content)).filter(visible);
  if (!contents.length) {
    contents = Array.from(root.querySelectorAll(teaSelectors.fallbackContent)).filter(node =>
      visible(node) && node.closest(teaSelectors.main.join(',')) &&
      !node.parentElement.closest(teaSelectors.fallbackContent));
  }
  let pendingCard = null;
  for (const content of contents) {
    // dsh-context hides the composer seat while its session views are mounted.
    // Identify these pages positively so a broken chat still degrades safely.
    if (content.matches(teaSelectors.content) && firstTeaMatch(content, [teaSelectors.pluginView])) {
      const main = content.closest(teaSelectors.main.join(',')) ?? content.parentElement;
      if (main && main !== root && measureTeaElement(main)) {
        return { content, main, center: main, phase: 'view' };
      }
    }
    const phase = teaPhase(content);
    if (!phase) continue;
    const conversation = resolveTeaConversation(root, content, contents);
    if (conversation.card) return { ...conversation, phase };
    pendingCard ??= conversation.pendingCard;
  }
  return { content: contents[0], pendingCard };
}

function resolveTeaConversation(root, content, contents) {
  // Find the nearest measurable container shared by the chat and its composer seat.
  let shared = content;
  let card = null;
  let pendingCard = null;
  for (; shared && shared !== root; shared = shared.parentElement) {
    if (contents.some((node) => node !== content && shared.contains(node))) break;
    const candidates = Array.from(shared.querySelectorAll(teaSelectors.card)).filter((node) => {
      const owner = node.closest(teaSelectors.content);
      return !node.closest('[data-global-panel], [hidden], [aria-hidden="true"], [inert]') &&
        (!owner || owner === content);
    });
    pendingCard ??= candidates[0];
    if (measureTeaElement(shared)) card = candidates.find(measureTeaElement);
    if (card) break;
    // Never use a different panel's editor during an animated route transition.
    if (shared.matches(teaSelectors.main.join(','))) break;
  }
  if (!card && !pendingCard) {
    const panel = content.closest(teaSelectors.main.join(','));
    if (!panel || panel === root || contents.some(node => node !== content && panel.contains(node))) return {};
    for (const selector of teaSelectors.composerCandidates) {
      const matches = Array.from(panel.querySelectorAll(selector)).filter(node => {
        if (node.closest('[data-global-panel], [role="dialog"], [role="log"], [data-chat-flow]') ||
            node.closest(teaSelectors.main.join(',')) !== panel || !firstTeaMatch(node, [teaSelectors.editor])) return false;
        const bounds = measureTeaElement(node);
        const parent = measureTeaElement(panel);
        return bounds && parent && bounds.width >= 160 && bounds.height >= 32 &&
          bounds.left >= parent.left - 1 && bounds.right <= parent.right + 1 &&
          bounds.top >= parent.top + parent.height * .25 && bounds.bottom <= parent.bottom + 1;
      });
      if (matches.length > 1) return {};
      if (matches.length === 1) {
        card = matches[0];
        shared = panel;
        break;
      }
    }
  }
  if (!card) return { pendingCard };

  const main = teaSelectors.main.map((selector) => content.closest(selector))
    .find((node) => node && node !== root && root.contains(node) && measureTeaElement(node)) ?? shared;
  const legacyCenter = content.closest(teaSelectors.legacyCenter);
  // The header is an optional sibling of the conversation surface.
  const candidateCenter = main.contains(card) ? main : shared;
  const parent = candidateCenter.parentElement;
  const directHeader = teaSelectors.header.map((selector) => `:scope > ${selector}`);
  const parentIsChatColumn = parent !== root && !firstTeaMatch(parent, teaSelectors.sidebar) &&
    !firstTeaMatch(parent, [teaSelectors.inspector]);
  const headerContainer = [candidateCenter, parentIsChatColumn ? parent : null]
    .find((node) => node !== root && firstTeaMatch(node, directHeader));
  const validLegacyCenter = legacyCenter && legacyCenter !== root && root.contains(legacyCenter) &&
    legacyCenter.contains(card) && measureTeaElement(legacyCenter);
  const center = headerContainer ?? (validLegacyCenter ? legacyCenter : shared);
  return { content, main, center, card };
}

function findTeaSurface({ root, main, center, card, dark, view }) {
  if (dark) return null;
  const globalPanel = firstTeaMatch(root, [teaSelectors.globalPanel]);
  return globalPanel ?? (card || view ? main ?? center ?? null : null);
}

function teaInspectorOpen(node) {
  // Harness keeps its right-hand panel mounted at the last width when collapsed.
  return (measureTeaElement(node)?.width ?? 0) > 40;
}

function measureTeaLetter(sidebar, viewport, ratio) {
  const rect = measureTeaElement(sidebar);
  if (!rect || rect.left < 0 || rect.right > viewport.width || rect.width < 145) return null;
  const footer = firstTeaMatch(sidebar, teaSelectors.sidebarFooter);
  const footerTop = Math.min(measureTeaElement(footer)?.top ?? rect.bottom - 52, viewport.height - 34);
  let rowBottom = rect.top;
  for (const row of sidebar.querySelectorAll(teaSelectors.sidebarRows)) {
    if (footer?.contains(row)) continue;
    const bounds = measureTeaElement(row);
    if (bounds && bounds.top < footerTop && bounds.bottom > rowBottom) rowBottom = bounds.bottom;
  }
  return placeTeaLetter({ sidebar: rect, rowBottom, footerTop, ratio });
}

function teaButton(label, action) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', action);
  return node;
}

function createTeaControls({ change, state, lightTable, toggleMenu, drawTeaNote }) {
  const bar = document.createElement('div');
  bar.id = 'window-tea-controls';
  bar.hidden = true;

  const trigger = teaButton(teaName, toggleMenu);
  trigger.className = 'window-tea-trigger';
  trigger.setAttribute('aria-label', teaName);
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'window-tea-options');
  const panel = document.createElement('div');
  panel.id = 'window-tea-options';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', `${teaName}设置`);
  panel.hidden = true;

  const sync = [];
  function group(parent, title, className) {
    const section = document.createElement('div');
    section.className = className;
    section.setAttribute('role', 'group');
    section.setAttribute('aria-label', title);
    const heading = document.createElement('strong');
    heading.textContent = title;
    parent.append(heading, section);
    return section;
  }
  function option(parent, label, action, selected) {
    const button = teaButton(label, action);
    sync.push(() => button.setAttribute('aria-pressed', String(selected())));
    parent.append(button);
    return button;
  }
  const papers = group(panel, '纸色', 'window-tea-papers');
  for (const [key, label] of Object.entries(teaPapers)) {
    const button = option(papers, label, () => change({ paper: key }), () => state.paper === key);
    button.dataset.teaSwatch = key;
  }
  const presets = group(panel, '插画浓度', 'window-tea-presets');
  for (const name of Object.keys(teaPresets)) {
    const preset = teaPreset(name);
    option(presets, name, () => change(preset), () => Object.keys(preset).every(key => state[key] === preset[key]));
  }
  const actions = document.createElement('div');
  actions.className = 'window-tea-actions';
  option(actions, '静读模式', () => change({ quiet: !state.quiet }), () => state.quiet);
  option(actions, '节能模式', () => change({ economy: !state.economy }), () => state.economy);
  option(actions, '花瓣飘动', () => change({ falling: !state.falling }), () => state.falling);
  const tableLight = teaButton('茶桌微光', lightTable);
  const menuNote = document.createElement('p');
  menuNote.className = 'window-tea-menu-note';
  menuNote.setAttribute('aria-live', 'polite');
  menuNote.hidden = true;
  const daily = teaButton('今日花信', () => {
    menuNote.hidden = false;
    menuNote.textContent = drawTeaNote();
    daily.textContent = '换一张茶签';
  });
  function clearNote() {
    menuNote.hidden = true;
    daily.textContent = '今日花信';
  }
  actions.append(tableLight);
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = '自定义插画与花瓣';
  details.append(summary);
  const decorations = group(details, '插画开关', 'window-tea-decorations');
  for (const [key, label] of Object.entries(teaDecorations)) {
    if (key !== 'falling') option(decorations, label, () => change({ [key]: !state[key] }), () => state[key]);
  }
  for (const [key, [label, min, max, step, , unit]] of Object.entries(teaRanges)) {
    const row = document.createElement('label');
    const range = document.createElement('input');
    const value = document.createElement('span');
    Object.assign(range, { type: 'range', min, max, step });
    range.setAttribute('aria-label', '花瓣' + label);
    range.addEventListener('input', () => change({ [key]: range.valueAsNumber }));
    sync.push(() => {
      range.value = state[key];
      value.textContent = state[key] + unit;
      range.setAttribute('aria-valuetext', value.textContent);
    });
    row.append(label, range, value);
    details.append(row);
  }
  details.append(teaButton('恢复默认设置', () => change(teaPreferences())));
  const hint = document.createElement('small');
  sync.push(() => {
    hint.textContent = state.economy ? '节能中，保留静态插画，暂停花瓣、微光和纸纹。' :
      state.quiet ? '静读中，关闭静读后显示所选装饰。' : '已开启的插画会根据可用空间自动避让。';
  });
  const status = document.createElement('span');
  status.className = 'window-tea-status';
  status.setAttribute('role', 'status');
  panel.append(actions, daily, menuNote, details, hint);
  bar.append(trigger, panel, status);
  return { bar, trigger, panel, tableLight, daily, clearNote, status, refresh: () => sync.forEach(fn => fn()) };
}

function setTeaPosition(node, position) {
  node.hidden = !position;
  if (!position) return;
  node.style.left = `${position.left}px`;
  node.style.width = `${position.width}px`;
  node.style.top = `${position.top}px`;
}

function mountTeaScene(css, artwork) {
  if (document.getElementById('dsh-window-tea-art')) return;

  const style = document.createElement('style');
  style.textContent = css.replace('__WINDOW_TEA_NEW_SESSION__', teaSelectors.newSession)
    .replace('__WINDOW_TEA_SELECTED_ROW__', teaSelectors.selectedRow);
  const layer = document.createElement('div');
  layer.id = 'dsh-window-tea-art';
  const props = Object.entries(artwork).map(([name, src]) => {
    const node = document.createElement('div');
    const image = document.createElement('img');
    node.className = `window-tea-prop window-tea-${name}`;
    node.hidden = true;
    image.alt = '';
    image.draggable = false;
    image.addEventListener('load', queue, { once: true });
    image.src = src;
    node.append(image);
    if (teaPropActions[name]) {
      const action = teaButton(teaPropActions[name], () => activateProp(name));
      action.className = 'window-tea-hotspot';
      // Keep the generated hover/focus hint out of the accessible name.
      action.setAttribute('aria-label', teaPropActions[name]);
      action.dataset.hint = teaPropActions[name];
      if (name === 'letter') {
        action.setAttribute('aria-expanded', 'false');
        action.setAttribute('aria-controls', 'window-tea-letter-card');
      }
      node.append(action);
    } else node.setAttribute('aria-hidden', 'true');
    layer.append(node);
    return { name, node, image };
  });
  const propNodes = Object.fromEntries(props.map(({ name, node }) => [name, node]));
  document.head.append(style);
  document.body.append(layer);

  const marker = 'data-window-tea-surface';
  const sidebarMarker = 'data-window-tea-sidebar';
  const sidebarRootMarker = 'data-window-tea-navigation';
  const petals = createTeaPetals();
  const state = readTeaPreferences();
  let surface = null;
  let fallbackComposer = null;
  let sidebar = null;
  let sidebarRoot = null;
  let frame = 0;
  let breakTimer = 0;
  let missingSince = null;
  let degradedTimer = 0;
  let sawConversation = false;
  let resizeTargets = [];
  let noteIndex = -1;

  const letterButton = propNodes.letter.querySelector('.window-tea-hotspot');
  const tableButton = propNodes.table.querySelector('.window-tea-hotspot');
  const letterCard = document.createElement('div');
  letterCard.id = 'window-tea-letter-card';
  letterCard.setAttribute('role', 'group');
  letterCard.setAttribute('aria-label', '花信茶签');
  letterCard.hidden = true;
  const noteText = document.createElement('p');
  noteText.setAttribute('aria-live', 'polite');
  const nextNote = teaButton('换一张', drawNote);
  const closeNote = teaButton('收起', () => toggleLetter(false, true));
  const noteActions = document.createElement('div');
  noteActions.append(nextNote, closeNote);
  letterCard.append(noteText, noteActions);
  propNodes.letter.append(letterCard);

  function drawTeaNote() {
    noteIndex = (noteIndex + 1) % teaNotes.length;
    return teaNotes[noteIndex];
  }

  function drawNote() {
    noteText.textContent = drawTeaNote();
  }

  function toggleLetter(open, restoreFocus = false) {
    letterCard.hidden = !open;
    letterButton.setAttribute('aria-expanded', String(open));
    if (open) {
      toggleOptions(false);
      drawNote();
      nextNote.focus();
    } else if (restoreFocus) letterButton.focus();
  }

  function activateProp(name) {
    if (propNodes[name].hidden) return;
    if (name === 'table') {
      lightTable(false);
    } else if (name === 'letter') {
      if (!letterButton.hidden) toggleLetter(letterCard.hidden);
    }
  }

  function clearSurface(node) {
    node?.removeAttribute(marker);
    node?.removeAttribute('data-window-tea-position');
    node?.removeAttribute('data-window-tea-paper');
    node?.removeAttribute('data-window-tea-quiet');
    node?.removeAttribute('data-window-tea-rim');
  }

  function syncWindowPaper(paper) {
    // Settings and menus are body portals, including when #root is inert.
    // The Windows caption color probe observes body.style, not data attributes.
    const body = document.body;
    if (body.dataset.windowTeaPaper === paper) return;
    if (paper) {
      body.dataset.windowTeaPaper = paper;
      body.style.setProperty('--window-tea-active-paper', paper);
    } else {
      delete body.dataset.windowTeaPaper;
      body.style.removeProperty('--window-tea-active-paper');
    }
  }

  function syncPreferences() {
    const { paper, quiet, count, speed, opacity } = state;
    controls.refresh();
    petals.stage.style.setProperty('--tea-petal-opacity', String(opacity / 100));
    petals.stage.style.setProperty('--tea-speed', String(speed / 100));
    for (const lane of petals.lanes) {
      // Spread sparse settings across each gutter instead of clustering at one edge.
      const order = [1, 5, 3, 0, 4, 2];
      order.forEach((index, rank) => { lane.children[index].hidden = rank >= count / 2; });
    }
    controls.bar.dataset.windowTeaPaper = paper;
    layer.dataset.windowTeaPaper = paper;
    layer.toggleAttribute('data-tea-economy', state.economy);
    if (document.body.hasAttribute('data-window-tea-paper')) syncWindowPaper(paper);
    if (surface) {
      surface.dataset.windowTeaPaper = paper;
      surface.dataset.windowTeaQuiet = String(quiet || state.economy);
      surface.dataset.windowTeaRim = String(state.rim && !quiet);
    }
    if (sidebar) sidebar.dataset.windowTeaPaper = paper;
  }

  function finishBreak() {
    clearTimeout(breakTimer);
    breakTimer = 0;
    delete layer.dataset.teaBreak;
    controls.tableLight.removeAttribute('aria-disabled');
    controls.status.textContent = '';
  }

  function lightTable(restoreFocus) {
    if (breakTimer || controls.tableLight.hidden) return;
    layer.dataset.teaBreak = 'true';
    controls.tableLight.setAttribute('aria-disabled', 'true');
    controls.status.textContent = '茶桌微光已点亮';
    if (restoreFocus) toggleOptions(false, true);
    breakTimer = setTimeout(finishBreak, 2400);
  }

  function toggleOptions(open, restoreFocus = false) {
    controls.panel.hidden = !open;
    controls.trigger.setAttribute('aria-expanded', String(open));
    if (open) toggleLetter(false);
    else controls.clearNote();
    if (restoreFocus) controls.trigger.focus();
  }

  function outsideOptions(event) {
    if (!controls.panel.hidden && !controls.bar.contains(event.target)) toggleOptions(false);
    if (!letterCard.hidden && !propNodes.letter.contains(event.target)) toggleLetter(false);
  }

  function escapeOptions(event) {
    if (event.key !== 'Escape' || (controls.panel.hidden && letterCard.hidden)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!letterCard.hidden) toggleLetter(false, propNodes.letter.contains(document.activeElement));
    else toggleOptions(false, controls.bar.contains(document.activeElement));
  }

  const controls = createTeaControls({
    state,
    drawTeaNote,
    change(patch) {
      Object.assign(state, patch);
      try { window.localStorage.setItem(teaPreferenceKey, JSON.stringify(state)); }
      catch { /* Keep preferences for the current session. */ }
      syncPreferences();
      queue();
    },
    lightTable() { lightTable(true); },
    toggleMenu() { toggleOptions(controls.panel.hidden); },
  });
  document.body.append(controls.bar);
  syncPreferences();

  function syncStoredPreferences(event) {
    if (event.key !== teaPreferenceKey && event.key !== null) return;
    // Read the latest value in case a second window changed the settings twice.
    Object.assign(state, readTeaPreferences());
    syncPreferences();
    queue();
  }

  function queue() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(update);
  }

  const contrast = matchMedia('(forced-colors: active)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function resume() {
    floating = null;
    layer.toggleAttribute('data-tea-paused', document.hidden);
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      petals.stage.hidden = true;
      finishBreak();
    } else watchResolution();
  }

  const resize = new ResizeObserver(queue);
  // A handle can move via left/transform without changing its own size.
  const geometry = new MutationObserver(queue);
  const sidebarChanges = new MutationObserver(queue);
  let floating = null;
  // Only the horizontal bounds of messages affect the artwork. A vertical
  // scroll inside a stable flow does not require another document-wide scan.
  let chatScroll = null;
  function onScroll(event) {
    const target = event.target;
    if (chatScroll && target instanceof Element && chatScroll.content.contains(target) &&
        target.closest('[data-chat-flow], [role="log"], [data-conversation-scroll]') &&
        chatScroll.bounds.every(({ node, left, right }) => {
          const rect = node.getBoundingClientRect();
          return rect.left === left && rect.right === right;
        })) return;
    queue();
  }
  const layoutNodes = [
    teaSelectors.messageColumn, teaSelectors.card, teaSelectors.content, teaSelectors.dialog,
    teaSelectors.globalPanel, teaSelectors.inspector, 'dialog', '[role="dialog"]',
    '[data-window-tea-avoid]', '[data-floating]', '[data-lc-surface]', '.lc-root',
    '[data-conversation-scroll]', '[data-composer-seat]', '[data-window-drag]', 'header', '[role="banner"]',
  ].join(',');
  function affectsLayout(node) {
    return node.nodeType === 1 && (node.matches(layoutNodes) || node.querySelector(layoutNodes));
  }
  const route = new MutationObserver((records) => {
    let dirty = false;
    for (const { target, type, addedNodes, removedNodes } of records) {
      if (layer.contains(target) || controls.bar.contains(target) || petals.stage.contains(target)) continue;
      if (!target.closest?.('[data-chat-flow], [role="log"]')) {
        floating = null;
        dirty = true;
        break;
      }
      // Markdown streaming replaces inline elements as well as text. Column
      // resizes are observed directly, but plugin mounts must still be noticed.
      if (type === 'childList' && ![...addedNodes, ...removedNodes].some(affectsLayout)) continue;
      dirty = true;
    }
    if (dirty) queue();
  });

  function watchSize(elements) {
    const next = elements.filter(Boolean);
    if (next.length === resizeTargets.length && next.every((node, i) => node === resizeTargets[i])) return;
    resize.disconnect();
    geometry.disconnect();
    for (const node of next) {
      resize.observe(node);
      geometry.observe(node, { attributes: true, attributeFilter: ['style'] });
    }
    resizeTargets = next;
  }

  function syncDegraded(missing) {
    if (!missing) {
      clearTimeout(degradedTimer);
      degradedTimer = 0;
      missingSince = null;
      layer.removeAttribute('data-window-tea-degraded');
      return;
    }
    const now = performance.now();
    missingSince ??= now;
    const remaining = 200 - (now - missingSince);
    if (remaining <= 0) {
      layer.setAttribute('data-window-tea-degraded', 'missing-chat-anchors');
    } else if (!degradedTimer) {
      degradedTimer = setTimeout(() => {
        degradedTimer = 0;
        queue();
      }, remaining);
    }
  }

  function update() {
    frame = 0;
    const { paper, quiet, falling } = state;
    const root = document.getElementById('root');
    const dark = contrast.matches || document.body.hasAttribute('data-ds-dark-theme') ||
      document.documentElement.hasAttribute('data-ds-dark-theme');
    syncWindowPaper(root && !dark ? paper : undefined);
    const { content, main, center, card, pendingCard, phase } = findTeaConversation(root);
    const inspectors = root?.querySelectorAll(teaSelectors.inspector) ?? [];
    const nativeSidebar = firstTeaMatch(root, teaSelectors.sidebar);
    const nativeSidebarRoot = nativeSidebar?.matches(teaSelectors.sidebarRoot) ? nativeSidebar :
      nativeSidebar?.querySelector(teaSelectors.sidebarRoot);
    const nativeNavigation = nativeSidebarRoot?.firstElementChild;
    const header = firstTeaMatch(center, teaSelectors.header);
    const columns = phase === 'active' && !dark && !quiet ? Array.from(content.querySelectorAll(teaSelectors.messageColumn)) : [];
    if (phase === 'active' && content.matches('[role="log"]')) columns.push(content);
    const view = phase === 'view';
    const floats = !dark && (card || view) ? (floating ??= teaFloatingControls()) : [];
    const buttons = !dark && center ? Array.from(center.querySelectorAll(teaSelectors.headerControls)) : [];
    // Some hosts retain closed dialogs and only toggle display/visibility.
    const dialogs = Array.from(document.querySelectorAll(teaSelectors.dialog));
    watchSize([content, center, main === center ? null : main, card ?? pendingCard, header,
      nativeSidebar, nativeNavigation, ...inspectors, ...columns, ...floats, ...buttons, ...dialogs]);

    const nextSidebar = !dark ? nativeSidebar ?? null : null;
    const nextNavigation = nextSidebar ? nativeNavigation ?? null : null;
    if (sidebar !== nextSidebar || sidebarRoot !== nextNavigation) {
      sidebarChanges.disconnect();
      sidebar?.removeAttribute(sidebarMarker);
      sidebar?.removeAttribute('data-window-tea-paper');
      sidebarRoot?.removeAttribute(sidebarRootMarker);
      sidebar = nextSidebar;
      if (sidebar) sidebarChanges.observe(sidebar, { subtree: true, attributes: true, attributeFilter: ['style'] });
      sidebarRoot = nextNavigation;
      sidebar?.setAttribute(sidebarMarker, '');
      sidebarRoot?.setAttribute(sidebarRootMarker, '');
      if (sidebar) sidebar.dataset.windowTeaPaper = paper;
    }

    const nextSurface = findTeaSurface({ root, main, center, card, dark, view });
    const nextFallback = card && nextSurface?.contains(card) && !card.matches(teaSelectors.card) ? card : null;
    if (fallbackComposer !== nextFallback) {
      fallbackComposer?.removeAttribute('data-window-tea-composer');
      fallbackComposer = nextFallback;
      fallbackComposer?.setAttribute('data-window-tea-composer', '');
    }
    if (surface !== nextSurface) {
      clearSurface(surface);
      surface = nextSurface;
      if (surface && getComputedStyle(surface).position === 'static') {
        surface.setAttribute('data-window-tea-position', '');
      }
      surface?.setAttribute(marker, '');
      if (surface) surface.append(petals.stage);
      else petals.stage.remove();
      syncPreferences();
    }
    const nextPhase = phase ?? '';
    if (layer.dataset.phase !== nextPhase) layer.dataset.phase = nextPhase;

    const blocked = dialogs.some(measureTeaElement);
    const managementPage = surface?.matches(teaSelectors.globalPanel);
    const centerRect = measureTeaElement(center);
    const cardRect = measureTeaElement(card);
    const hasChatAnchors = Boolean(content && centerRect && cardRect);
    chatScroll = phase === 'active' && hasChatAnchors && !blocked && !dark && !managementPage ? {
      content,
      bounds: columns.map(node => {
        const { left, right } = node.getBoundingClientRect();
        return {node, left, right};
      }),
    } : null;
    if (managementPage || view) sawConversation = false;
    else if (content && !dark) sawConversation = true;
    const expectsChat = sawConversation || root?.querySelector(teaSelectors.card);
    syncDegraded(!dark && !blocked && !managementPage && !view && expectsChat && !hasChatAnchors);
    const viewport = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const positions = {};
    let petalWidths = [0, 0];
    const ratios = Object.fromEntries(props.map(({ name, image }) => [name, image.naturalWidth / image.naturalHeight]));
    if (surface && (hasChatAnchors || (view && centerRect)) && !managementPage && !blocked) {
      const layout = {
        center: centerRect,
        card: cardRect,
        viewport,
        inspector: Array.from(inspectors).some(teaInspectorOpen),
        showTable: state.table,
        phase,
        headlineTop: measureTeaElement(firstTeaMatch(content, teaSelectors.heading))?.top,
        ratios,
      };
      if (phase === 'active' && !quiet && columns.some(measureTeaElement)) layout.textArea = measureTeaTextArea(columns, layout.card);
      if (!quiet && (phase === 'hero' || layout.textArea) && (state.flowers || state.window || state.table)) {
        Object.assign(positions, phase === 'active' ? placeTeaChat(layout) : placeTeaRoom(layout));
        if (!state.window) delete positions.window;
        if (!state.flowers) {
          delete positions.daisies;
          delete positions.tulips;
        }
      }
      const floatingRects = floats.map(measureTeaElement).filter(rect => rect &&
        rect.width <= viewport.width * .6 && rect.height <= viewport.height * .75);
      const obstacles = buttons.map(measureTeaElement).filter(Boolean).concat(floatingRects);
      positions.controls = placeTeaControls({ ...layout, obstacles });
      if (!quiet && state.letter && phase === 'hero' && sidebar && Number.isFinite(ratios.letter)) {
        positions.letter = measureTeaLetter(sidebar, viewport, ratios.letter);
      }
      if (floatingRects.length) {
        floatingRects.sort((a, b) => b.top - a.top);
        avoidTeaObstacles(positions, ratios, floatingRects,
          phase === 'hero' ? cardRect.bottom + 13 : centerRect.top + 91);
      }
      if (!view && falling && !quiet && !state.economy && !motion.matches && !document.hidden) {
        const rect = surface.getBoundingClientRect();
        petalWidths = teaPetalLanes(rect, phase, layout.textArea);
        petals.stage.style.setProperty('--tea-petal-fall', `${rect.height + 40}px`);
      }
    }
    petals.stage.hidden = petalWidths.every((width) => width === 0);
    petals.lanes.forEach((lane, i) => { lane.style.width = `${petalWidths[i]}px`; });

    for (const { name, node } of props) setTeaPosition(node, positions[name]);
    propNodes.letter.toggleAttribute('data-mini', !!positions.letter?.mini);
    if (positions.letter) propNodes.letter.style.setProperty('--tea-note-width', `${Math.min(190, sidebar.clientWidth - 16)}px`);
    const hideDaily = !state.letter || quiet || !!positions.letter;
    if (hideDaily && !controls.daily.hidden) controls.clearNote();
    controls.daily.hidden = hideDaily;
    letterButton.hidden = !positions.letter;
    if (letterButton.hidden && !letterCard.hidden) toggleLetter(false);
    setTeaPosition(controls.bar, positions.controls);
    controls.bar.toggleAttribute('data-window-tea-compact', positions.controls?.compact === true);
    if (positions.controls) {
      controls.bar.style.setProperty('--window-tea-control-right', `${positions.controls.left + positions.controls.width}px`);
      controls.bar.style.setProperty('--window-tea-control-top', `${positions.controls.top}px`);
    }
    controls.tableLight.hidden = !positions.table || state.economy;
    tableButton.hidden = state.economy;
    if (!positions.controls && !controls.panel.hidden) toggleOptions(false);
    if (controls.tableLight.hidden && breakTimer) finishBreak();
  }

  route.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['class', 'role', 'data-composer-card', 'data-conversation-content', 'data-content-phase',
      'data-global-panel', 'data-ds-dark-theme', 'data-sidebar-col', 'data-slot', 'data-chat-flow',
      'data-width-handle', 'data-rightbar-col', 'data-sidebar-drawer', 'data-sidebar-right-panel',
      'hidden', 'open', 'aria-modal', 'aria-hidden', 'inert', 'contenteditable', 'aria-multiline',
      'data-floating', 'data-window-tea-avoid', 'data-lc-surface', 'data-conversation-scroll',
      'data-conversation-tabs'] });
  route.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
  // Moving a window between monitors can change resolution without a CSS resize.
  let resolution;
  function watchResolution() {
    resolution?.removeEventListener('change', watchResolution);
    resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolution.addEventListener('change', watchResolution);
    floating = null;
    queue();
  }
  watchResolution();
  window.visualViewport?.addEventListener('resize', queue);
  window.addEventListener('resize', queue);
  window.addEventListener('scroll', onScroll, true);
  document.addEventListener('pointerdown', outsideOptions, true);
  document.addEventListener('keydown', escapeOptions, true);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('storage', syncStoredPreferences);
  contrast.addEventListener('change', queue);
  motion.addEventListener('change', queue);
  queue();

  return () => {
    props.forEach(({ image }) => image.removeEventListener('load', queue));
    resize.disconnect();
    geometry.disconnect();
    sidebarChanges.disconnect();
    fallbackComposer?.removeAttribute('data-window-tea-composer');
    route.disconnect();
    syncWindowPaper();
    cancelAnimationFrame(frame);
    clearTimeout(degradedTimer);
    resolution.removeEventListener('change', watchResolution);
    window.visualViewport?.removeEventListener('resize', queue);
    window.removeEventListener('resize', queue);
    window.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('pointerdown', outsideOptions, true);
    document.removeEventListener('keydown', escapeOptions, true);
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('pageshow', resume);
    window.removeEventListener('storage', syncStoredPreferences);
    contrast.removeEventListener('change', queue);
    motion.removeEventListener('change', queue);
    finishBreak();
    clearSurface(surface);
    sidebar?.removeAttribute(sidebarMarker);
    sidebar?.removeAttribute('data-window-tea-paper');
    sidebarRoot?.removeAttribute(sidebarRootMarker);
    layer.remove();
    petals.stage.remove();
    controls.bar.remove();
    style.remove();
  };
}
