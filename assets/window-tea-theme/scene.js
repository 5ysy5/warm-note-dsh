const teaName = '温笺（Warm Note）';

const teaSelectors = {
  card: '[data-composer-card]',
  content: '[data-conversation-content][data-content-phase]',
  center: '[class*="_centerCol"]',
  main: '[class*="_mainPanel"]',
  globalPanel: '[data-global-panel="true"]',
  sidebar: '[data-sidebar-col], [class*="_sidebarCol"]',
  sidebarRoot: '[data-slot="sidebar"]',
  sidebarFooter: '[class*="_footArea"], [data-slot="sidebar.footer"]',
  sidebarRows: 'button, a, [role="treeitem"], [role="button"], [class*="_sessionRow"], [class*="_projectRow"]',
  inspector: '[data-rightbar-col], [class*="_rightbarCol"], [data-sidebar-right-panel]',
  messageColumn: '[data-chat-flow], [data-width-handle]',
  headerControls: 'header :is(button, a, [role="button"], [role="tab"]), [data-window-drag] button, [data-sidebar-right-expand], [data-sidebar-right-toggle]',
  dialog: '[role="dialog"][aria-modal="true"], dialog[open], [data-sidebar-drawer]',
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

function placeTeaRoom({ center, card, viewport, headlineTop, phase, inspector, ratios }) {
  const left = Math.max(center.left, 0);
  const right = Math.min(center.right, viewport.width);
  const top = Math.max(center.top, 0);
  const bottom = Math.min(center.bottom, viewport.height);
  const width = right - left;
  if (phase !== 'hero' || inspector || width < 650 || card.bottom <= card.top ||
      card.left < left || card.right > right || card.top < top || card.bottom > bottom) return {};

  const mid = (card.left + card.right) / 2;
  const roof = top + 66;
  const heading = Math.min(headlineTop ?? card.top - 108, card.top - 50);
  const win = Math.floor(Math.min(254, (heading - roof - 24) * ratios.window, width * .38));
  const scene = {};
  if (win >= 128) scene.window = { left: mid - win / 2, top: heading - 24 - win / ratios.window, width: win };

  const tableGap = 31;
  const floor = bottom - 21;
  const freeHeight = floor - card.bottom - tableGap;
  const tableWidth = Math.floor(Math.min((card.right - card.left) * .75, freeHeight * ratios.table));
  if (tableWidth < 335) return scene;

  const tableHeight = tableWidth / ratios.table;
  const breathingRoom = Math.max(0, freeHeight - tableHeight);
  scene.table = { left: mid - tableWidth / 2, top: card.bottom + tableGap + breathingRoom * .63, width: tableWidth };
  const tableRight = scene.table.left + tableWidth;
  const bouquetHeight = Math.min(183, floor - card.bottom - 13);
  const tulips = Math.floor(Math.min(172, width * .25, right - tableRight - 46, bouquetHeight * ratios.tulips));
  if (tulips >= 73) scene.tulips = { left: right - tulips - 21, top: floor - tulips / ratios.tulips, width: tulips };
  const daisies = Math.floor(Math.min(172, width * .25, scene.table.left - left - 47, bouquetHeight * ratios.daisies));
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
  const bouquetHeight = Math.min(159, bottom - top);

  for (const [i, { name, start, end }] of lanes.entries()) {
    const availableWidth = end - start;
    const width = Math.floor(Math.min(150, availableWidth, bouquetHeight * ratios[name]));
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

function measureTeaTextArea(content, card) {
  let left = card.left;
  let right = card.right;
  for (const node of content.querySelectorAll(teaSelectors.messageColumn)) {
    if (!visibleTeaElement(node)) continue;
    const bounds = node.getBoundingClientRect();
    if (bounds.width <= 0) continue;
    left = Math.min(left, bounds.left);
    right = Math.max(right, bounds.right);
  }
  return { left, right };
}

function placeTeaLetter({ sidebar, rowBottom, footerTop, ratio }) {
  const room = footerTop - Math.max(sidebar.top, rowBottom) - 26;
  const width = Math.floor(Math.min((sidebar.right - sidebar.left) / 2, room * ratio));
  if (width < 92) return null;
  return { left: (sidebar.right + sidebar.left - width) / 2, top: footerTop - width / ratio - 13, width };
}

function placeTeaControls({ center, viewport, obstacles }) {
  const width = 136;
  const top = Math.max(center.top, 0) + 9;
  const right = Math.min(center.right, viewport.width) - 14;
  if (viewport.width < 620 || right - center.left < 405 || top + 30 > viewport.height) return null;
  let edge = right;
  const row = obstacles.filter((box) => box.top < top + 30 && box.bottom > top)
    .sort((a, b) => b.right - a.right);
  for (const box of row) {
    if (box.left - 8 < edge && box.right + 8 > edge - width) edge = box.left - 8;
  }
  if (edge - width < center.left + 16 || edge < right - 123) return null;
  return { top, left: edge - width, width };
}

function visibleTeaElement(node) {
  return node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
}

function findTeaSurface({ root, main, center, card, dark }) {
  if (dark) return null;
  const globalPanel = Array.from(root?.querySelectorAll(teaSelectors.globalPanel) ?? [])
    .find((panel) => !panel.closest('[aria-hidden="true"], [inert]') && visibleTeaElement(panel));
  return globalPanel ?? (card ? main ?? center ?? null : null);
}

function teaInspectorOpen(node) {
  // Harness keeps its right-hand panel mounted at the last width when collapsed.
  return !node.closest('[aria-hidden="true"], [inert]') &&
    visibleTeaElement(node) && node.getBoundingClientRect().width > 40;
}

function measureTeaLetter(sidebar, viewport, ratio) {
  const rect = sidebar.getBoundingClientRect();
  if (rect.left < 0 || rect.right > viewport.width || rect.width < 145) return null;
  const footer = sidebar.querySelector(teaSelectors.sidebarFooter);
  const footerTop = Math.min(footer?.getBoundingClientRect().top ?? rect.bottom - 52, viewport.height - 34);
  let rowBottom = rect.top;
  for (const row of sidebar.querySelectorAll(teaSelectors.sidebarRows)) {
    if (footer?.contains(row) || !visibleTeaElement(row)) continue;
    const bounds = row.getBoundingClientRect();
    if (bounds.top < footerTop && bounds.bottom > rowBottom) rowBottom = bounds.bottom;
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

function createTeaControls({ choosePaper, toggleQuiet, togglePetals, lightTable, toggleMenu }) {
  const bar = document.createElement('div');
  bar.id = 'window-tea-controls';
  bar.hidden = true;

  const trigger = teaButton(teaName, toggleMenu);
  trigger.className = 'window-tea-trigger';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'window-tea-options');
  const panel = document.createElement('div');
  panel.id = 'window-tea-options';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', `${teaName}设置`);
  panel.hidden = true;

  const papers = document.createElement('div');
  papers.className = 'window-tea-papers';
  papers.setAttribute('role', 'group');
  papers.setAttribute('aria-label', '纸色');
  const sage = teaButton('浅绿纸', () => choosePaper('sage'));
  const cream = teaButton('淡黄纸', () => choosePaper('cream'));
  papers.append(sage, cream);
  const quiet = teaButton('静读模式', toggleQuiet);
  const falling = teaButton('花瓣飘动', togglePetals);
  const tableLight = teaButton('茶桌微光', lightTable);
  const status = document.createElement('span');
  status.className = 'window-tea-status';
  status.setAttribute('role', 'status');
  panel.append(papers, quiet, falling, tableLight);
  bar.append(trigger, panel, status);
  return { bar, trigger, panel, sage, cream, quiet, falling, tableLight, status };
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
  style.textContent = css;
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
  const paperKey = 'dsh-window-tea-paper';
  const quietKey = 'dsh-window-tea-quiet';
  const fallingKey = 'dsh-window-tea-petals';
  const petals = createTeaPetals();
  let paper = 'sage';
  let quiet = false;
  let falling = true;
  try {
    if (window.localStorage.getItem(paperKey) === 'cream') paper = 'cream';
    quiet = window.localStorage.getItem(quietKey) === 'true';
    falling = window.localStorage.getItem(fallingKey) !== 'false';
  } catch { /* Rendering still works if local preferences are unavailable. */ }
  let surface = null;
  let sidebar = null;
  let sidebarRoot = null;
  let frame = 0;
  let breakTimer = 0;
  let resizeTargets = [];
  let noteIndex = -1;

  const letterButton = propNodes.letter.querySelector('.window-tea-hotspot');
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

  function drawNote() {
    noteIndex = (noteIndex + 1) % teaNotes.length;
    noteText.textContent = teaNotes[noteIndex];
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
    node?.removeAttribute('data-window-tea-paper');
    node?.removeAttribute('data-window-tea-quiet');
  }

  function syncPreferences() {
    controls.sage.setAttribute('aria-pressed', String(paper === 'sage'));
    controls.cream.setAttribute('aria-pressed', String(paper === 'cream'));
    controls.quiet.setAttribute('aria-pressed', String(quiet));
    controls.falling.setAttribute('aria-pressed', String(falling));
    controls.bar.dataset.windowTeaPaper = paper;
    layer.dataset.windowTeaPaper = paper;
    if (surface) {
      surface.dataset.windowTeaPaper = paper;
      surface.dataset.windowTeaQuiet = String(quiet);
    }
    if (sidebar) sidebar.dataset.windowTeaPaper = paper;
  }

  function savePreference(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* Keep the current preference. */ }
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
    choosePaper(value) {
      paper = value;
      savePreference(paperKey, value);
      syncPreferences();
    },
    toggleQuiet() {
      quiet = !quiet;
      savePreference(quietKey, String(quiet));
      syncPreferences();
      queue();
    },
    togglePetals() {
      falling = !falling;
      savePreference(fallingKey, String(falling));
      syncPreferences();
      queue();
    },
    lightTable() { lightTable(true); },
    toggleMenu() { toggleOptions(controls.panel.hidden); },
  });
  document.body.append(controls.bar);
  syncPreferences();

  function queue() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  const resize = new ResizeObserver(queue);
  const route = new MutationObserver((records) => {
    if (records.some(({ target }) => !layer.contains(target) && !controls.bar.contains(target) && !petals.stage.contains(target))) queue();
  });

  function watchSize(elements) {
    const next = elements.filter(Boolean);
    if (next.length === resizeTargets.length && next.every((node, i) => node === resizeTargets[i])) return;
    resize.disconnect();
    next.forEach((node) => resize.observe(node));
    resizeTargets = next;
  }

  function update() {
    frame = 0;
    const root = document.getElementById('root');
    const dark = document.body.hasAttribute('data-ds-dark-theme') ||
      document.documentElement.hasAttribute('data-ds-dark-theme');
    const contents = root?.querySelectorAll(teaSelectors.content) ?? [];
    const content = Array.from(contents).find((node) =>
      !node.closest('[data-global-panel]') && visibleTeaElement(node) &&
      ['hero', 'active'].includes(node.getAttribute('data-content-phase')));
    const main = content?.closest(teaSelectors.main);
    const center = content?.closest(teaSelectors.center) ?? main;
    // The composer seat can be a sibling of the contents in the center column.
    const cards = (main ?? center)?.querySelectorAll(teaSelectors.card) ?? [];
    const card = Array.from(cards).find(visibleTeaElement);
    const inspectors = root?.querySelectorAll(teaSelectors.inspector) ?? [];
    const nativeSidebar = root?.querySelector(teaSelectors.sidebar);
    const nativeNavigation = nativeSidebar?.querySelector(teaSelectors.sidebarRoot)?.firstElementChild;
    const header = center?.querySelector('header');
    watchSize([center, main === center ? null : main, card, header, nativeSidebar, nativeNavigation, ...inspectors]);

    const nextSidebar = !dark ? nativeSidebar ?? null : null;
    const nextNavigation = nextSidebar ? nativeNavigation ?? null : null;
    if (sidebar !== nextSidebar || sidebarRoot !== nextNavigation) {
      sidebar?.removeAttribute(sidebarMarker);
      sidebar?.removeAttribute('data-window-tea-paper');
      sidebarRoot?.removeAttribute(sidebarRootMarker);
      sidebar = nextSidebar;
      sidebarRoot = nextNavigation;
      sidebar?.setAttribute(sidebarMarker, '');
      sidebarRoot?.setAttribute(sidebarRootMarker, '');
      if (sidebar) sidebar.dataset.windowTeaPaper = paper;
    }

    const nextSurface = findTeaSurface({ root, main, center, card, dark });
    if (surface !== nextSurface) {
      clearSurface(surface);
      surface = nextSurface;
      surface?.setAttribute(marker, '');
      if (surface) surface.append(petals.stage);
      else petals.stage.remove();
      syncPreferences();
    }
    const phase = content?.getAttribute('data-content-phase');
    const nextPhase = phase ?? '';
    if (layer.dataset.phase !== nextPhase) layer.dataset.phase = nextPhase;

    const blocked = Array.from(document.querySelectorAll(teaSelectors.dialog)).some(visibleTeaElement);
    const viewport = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
    const positions = {};
    let petalWidths = [0, 0];
    const ratios = Object.fromEntries(props.map(({ name, image }) => [name, image.naturalWidth / image.naturalHeight]));
    if (surface && content && center && card && !blocked) {
      const layout = {
        center: center.getBoundingClientRect(),
        card: card.getBoundingClientRect(),
        viewport,
        inspector: Array.from(inspectors).some(teaInspectorOpen),
        phase,
        headlineTop: content.querySelector('[class*="_headline"], h1')?.getBoundingClientRect().top,
        ratios,
      };
      if (phase === 'active') layout.textArea = measureTeaTextArea(content, layout.card);
      if (!quiet && props.every(({ image }) => image.naturalHeight > 0)) {
        Object.assign(positions, phase === 'active' ? placeTeaChat(layout) : placeTeaRoom(layout));
      }
      const obstacles = Array.from(center.querySelectorAll(teaSelectors.headerControls))
        .filter(visibleTeaElement).map((node) => node.getBoundingClientRect());
      positions.controls = placeTeaControls({ ...layout, obstacles });
      if (!quiet && phase === 'hero' && sidebar && Number.isFinite(ratios.letter)) {
        positions.letter = measureTeaLetter(sidebar, viewport, ratios.letter);
      }
      if (falling && !quiet && !document.hidden) {
        const rect = surface.getBoundingClientRect();
        petalWidths = teaPetalLanes(rect, phase, layout.textArea);
        petals.stage.style.setProperty('--tea-petal-fall', `${rect.height + 40}px`);
      }
    }
    petals.stage.hidden = petalWidths.every((width) => width === 0);
    petals.lanes.forEach((lane, i) => { lane.style.width = `${petalWidths[i]}px`; });

    for (const { name, node } of props) setTeaPosition(node, positions[name]);
    letterButton.hidden = !positions.letter;
    if (letterButton.hidden && !letterCard.hidden) toggleLetter(false);
    setTeaPosition(controls.bar, positions.controls);
    controls.tableLight.hidden = !positions.table;
    if (!positions.controls && !controls.panel.hidden) toggleOptions(false);
    if (!positions.table && breakTimer) finishBreak();
  }

  route.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['class', 'data-content-phase', 'data-global-panel', 'data-ds-dark-theme',
      'data-sidebar-drawer', 'data-sidebar-right-panel', 'hidden', 'open', 'aria-modal', 'aria-hidden', 'inert'] });
  route.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
  window.addEventListener('resize', queue);
  window.addEventListener('scroll', queue, true);
  document.addEventListener('pointerdown', outsideOptions, true);
  document.addEventListener('keydown', escapeOptions, true);
  document.addEventListener('visibilitychange', queue);
  queue();

  return () => {
    props.forEach(({ image }) => image.removeEventListener('load', queue));
    resize.disconnect();
    route.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', queue);
    window.removeEventListener('scroll', queue, true);
    document.removeEventListener('pointerdown', outsideOptions, true);
    document.removeEventListener('keydown', escapeOptions, true);
    document.removeEventListener('visibilitychange', queue);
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
