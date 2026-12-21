import { normalizeUrl, defaultTitle, urlKey } from './url.js';
import { resolveIcon, setRemoteIcons, GLOBE_SVG } from './icons.js';
import {
  MAX_SHORTCUTS,
  loadState,
  saveShortcuts,
  saveTheme,
  saveBg,
  saveIconCache,
  saveRemoteIcons,
  sanitizeList,
  onExternalChange,
} from './store.js';

const GOOGLE_APPS = [
  ['Conta', 'https://myaccount.google.com/'],
  ['Pesquisa', 'https://www.google.com/'],
  ['Maps', 'https://maps.google.com/'],
  ['YouTube', 'https://www.youtube.com/'],
  ['Play', 'https://play.google.com/'],
  ['Notícias', 'https://news.google.com/'],
  ['Gmail', 'https://mail.google.com/', 'gmail'],
  ['Meet', 'https://meet.google.com/', 'meet'],
  ['Chat', 'https://chat.google.com/', 'chat'],
  ['Drive', 'https://drive.google.com/', 'drive'],
  ['Gemini', 'https://gemini.google.com/'],
  ['Agenda', 'https://calendar.google.com/', 'calendar'],
  ['Fotos', 'https://photos.google.com/'],
  ['Tradutor', 'https://translate.google.com/'],
  ['Planilhas', 'https://docs.google.com/spreadsheets/', 'sheets'],
  ['Documentos', 'https://docs.google.com/document/', 'docs'],
  ['Apresentações', 'https://docs.google.com/presentation/', 'slides'],
  ['Keep', 'https://keep.google.com/', 'keep'],
  ['Contatos', 'https://contacts.google.com/'],
  ['Formulários', 'https://docs.google.com/forms/', 'forms'],
  ['Analytics', 'https://analytics.google.com/'],
  ['Blogger', 'https://www.blogger.com/'],
];

const ICON_MORE =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg>';
const ICON_ADD =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z"/></svg>';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const tilesEl = $('tiles');

const state = { shortcuts: [], theme: 'system', bg: 'gray', iconCache: {}, remoteIcons: true };
let editingIndex = null; // null = adicionando
let lastRemoved = null;

/* ---------- Tema ---------- */

function applyTheme(theme) {
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
  for (const radio of document.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === theme;
}

function applyBg(bg) {
  root.dataset.bg = bg;
  for (const radio of document.querySelectorAll('input[name="bg"]')) radio.checked = radio.value === bg;
}

/* ---------- Ícones ---------- */

function iconNode(href, cache) {
  const wrap = document.createElement('span');
  wrap.className = 'tile-icon';
  const img = document.createElement('img');
  img.alt = '';
  img.width = img.height = 24;
  img.decoding = 'async';
  img.draggable = false;
  img.hidden = true;
  img.addEventListener('error', () => showGlobe(wrap)); // data URL corrompida no cache
  wrap.append(img);
  wrap.insertAdjacentHTML('beforeend', GLOBE_SVG);

  const cached = cache?.[href];
  if (cached?.src) showImage(wrap, cached);
  return wrap;
}

function showImage(wrap, { src, tone }) {
  const img = wrap.querySelector('img');
  img.src = src;
  img.hidden = false;
  wrap.querySelector('svg').setAttribute('hidden', ''); // SVGElement não tem .hidden
  wrap.dataset.tone = tone || 'mid';
}

function showGlobe(wrap) {
  wrap.querySelector('img').hidden = true;
  wrap.querySelector('svg').removeAttribute('hidden');
  delete wrap.dataset.tone;
}

let cacheSaveTimer = null;
function hydrateIcon(wrap, href, persist, forceRemote = false) {
  resolveIcon(href, { forceRemote }).then((res) => {
    if (!wrap.isConnected) return;
    if (res) {
      showImage(wrap, res);
      if (persist) {
        const prev = state.iconCache[href];
        if (!prev || prev.src !== res.src || prev.tone !== res.tone) {
          state.iconCache[href] = { ...res, ts: Date.now() };
          clearTimeout(cacheSaveTimer);
          cacheSaveTimer = setTimeout(() => saveIconCache(state.iconCache), 300);
        }
      }
    }
    // Sem ícone agora: mantém o que veio do cache (ou o globo).
  });
}

function pruneIconCache() {
  const keep = new Set(state.shortcuts.map((s) => s.url));
  let changed = false;
  for (const key of Object.keys(state.iconCache)) {
    if (!keep.has(key)) {
      delete state.iconCache[key];
      changed = true;
    }
  }
  if (changed) saveIconCache(state.iconCache);
}

/* ---------- Grade de atalhos ---------- */

// Como no Chrome: até 10 por linha.
function gridShape(tiles) {
  return { rows: Math.max(1, Math.ceil(tiles / 10)), cols: Math.max(1, Math.min(tiles, 10)) };
}

function render() {
  const { shortcuts } = state;
  const canAdd = shortcuts.length < MAX_SHORTCUTS;
  const { rows, cols } = gridShape(shortcuts.length + (canAdd ? 1 : 0));
  root.style.setProperty('--rows', rows);
  root.style.setProperty('--cols', cols);

  const frag = document.createDocumentFragment();
  shortcuts.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = 'tile';
    li.draggable = true;
    li.dataset.index = index;

    const link = document.createElement('a');
    link.className = 'tile-link';
    link.href = item.url;
    link.draggable = false;
    link.title = `${item.title}\n${item.url}`;
    link.append(iconNode(item.url, state.iconCache));
    const title = document.createElement('span');
    title.className = 'tile-title';
    title.textContent = item.title;
    link.append(title);

    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'tile-menu';
    menu.dataset.action = 'edit';
    menu.setAttribute('aria-label', `Editar atalho ${item.title}`);
    menu.title = 'Mais ações';
    menu.innerHTML = ICON_MORE;

    li.append(link, menu);
    frag.append(li);
    hydrateIcon(link.firstChild, item.url, true);
  });

  if (canAdd) {
    const li = document.createElement('li');
    li.className = 'tile tile-add';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile-link';
    btn.dataset.action = 'add';
    btn.innerHTML = `<span class="tile-icon">${ICON_ADD}</span><span class="tile-title">Criar atalho</span>`;
    li.append(btn);
    frag.append(li);
  }

  tilesEl.replaceChildren(frag);
}

async function commit(shortcuts) {
  state.shortcuts = shortcuts;
  render();
  await saveShortcuts(shortcuts);
  pruneIconCache();
}

function move(from, to) {
  if (from === to || from < 0 || to < 0 || to >= state.shortcuts.length) return false;
  const list = state.shortcuts.slice();
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  commit(list);
  return true;
}

function removeAt(index) {
  const list = state.shortcuts.slice();
  const [item] = list.splice(index, 1);
  if (!item) return;
  lastRemoved = { item, index };
  commit(list);
  toast('Atalho removido', 'Desfazer', () => {
    if (!lastRemoved || state.shortcuts.length >= MAX_SHORTCUTS) return;
    const restored = state.shortcuts.slice();
    restored.splice(Math.min(lastRemoved.index, restored.length), 0, lastRemoved.item);
    lastRemoved = null;
    commit(restored);
  });
}

tilesEl.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  if (target.dataset.action === 'add') openEditor(null);
  if (target.dataset.action === 'edit') openEditor(Number(target.closest('.tile').dataset.index));
});

// Reordenar pelo teclado: Alt + Shift + ← / → com o atalho em foco.
tilesEl.addEventListener('keydown', (e) => {
  if (!e.altKey || !e.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const tile = e.target.closest('.tile:not(.tile-add)');
  if (!tile) return;
  e.preventDefault();
  const from = Number(tile.dataset.index);
  const to = from + (e.key === 'ArrowLeft' ? -1 : 1);
  if (move(from, to)) tilesEl.querySelector(`.tile[data-index="${to}"] .tile-link`)?.focus();
});

/* ---------- Arrastar e soltar (move, não troca) ---------- */

let dragFrom = null;

tilesEl.addEventListener('dragstart', (e) => {
  const tile = e.target.closest?.('.tile:not(.tile-add)');
  if (!tile) return;
  dragFrom = Number(tile.dataset.index);
  tile.classList.add('is-dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', state.shortcuts[dragFrom].url);
});

tilesEl.addEventListener('dragover', (e) => {
  if (dragFrom === null) return;
  const tile = e.target.closest('.tile:not(.tile-add)');
  if (!tile) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  for (const el of tilesEl.querySelectorAll('.is-drop-target')) if (el !== tile) el.classList.remove('is-drop-target');
  if (Number(tile.dataset.index) !== dragFrom) tile.classList.add('is-drop-target');
});

tilesEl.addEventListener('drop', (e) => {
  const tile = e.target.closest('.tile:not(.tile-add)');
  if (dragFrom === null || !tile) return;
  e.preventDefault();
  move(dragFrom, Number(tile.dataset.index));
});

tilesEl.addEventListener('dragend', () => {
  dragFrom = null;
  for (const el of tilesEl.querySelectorAll('.is-dragging, .is-drop-target')) {
    el.classList.remove('is-dragging', 'is-drop-target');
  }
});

/* ---------- Diálogo de atalho ---------- */

const dialog = $('shortcut-dialog');
const form = $('shortcut-form');
const titleInput = $('shortcut-title');
const urlInput = $('shortcut-url');
const errorEl = $('shortcut-error');

function setError(message) {
  errorEl.textContent = message;
  urlInput.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function openEditor(index) {
  const item = index === null ? null : state.shortcuts[index];
  if (index !== null && !item) return;
  if (!item && state.shortcuts.length >= MAX_SHORTCUTS) {
    toast(`Limite de ${MAX_SHORTCUTS} atalhos atingido`);
    return;
  }
  editingIndex = item ? index : null;
  $('shortcut-dialog-title').textContent = item ? 'Editar atalho' : 'Adicionar atalho';
  $('shortcut-remove').hidden = !item;
  titleInput.value = item?.title ?? '';
  urlInput.value = item?.url ?? '';
  setError('');
  dialog.showModal();
  titleInput.focus();
}

urlInput.addEventListener('input', () => setError(''));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = normalizeUrl(urlInput.value);
  if (!url) {
    setError(urlInput.value.trim() ? 'URL inválida. Use um endereço http(s), ex.: youtube.com' : 'Informe uma URL.');
    urlInput.focus();
    return;
  }
  const key = urlKey(url);
  const dup = state.shortcuts.findIndex((s, i) => i !== editingIndex && urlKey(s.url) === key);
  if (dup !== -1) {
    setError(`Já existe um atalho para esse endereço (“${state.shortcuts[dup].title}”).`);
    urlInput.focus();
    return;
  }
  const item = { title: titleInput.value.trim().slice(0, 80) || defaultTitle(url), url };
  const list = state.shortcuts.slice();
  if (editingIndex === null) list.push(item);
  else list[editingIndex] = item;
  dialog.close();
  commit(list);
});

$('shortcut-remove').addEventListener('click', () => {
  const index = editingIndex;
  dialog.close();
  if (index !== null) removeAt(index);
});

for (const dlg of document.querySelectorAll('dialog')) {
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) dlg.close();
    // Clique no backdrop fecha, como no Chrome.
    if (e.target === dlg) {
      const r = dlg.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) dlg.close();
    }
  });
}

/* ---------- Personalizar: tema, exportar, importar ---------- */

const settings = $('settings-dialog');
$('customize-button').addEventListener('click', () => {
  applyTheme(state.theme);
  applyBg(state.bg);
  $('remote-icons').checked = state.remoteIcons;
  settings.showModal();
});

settings.addEventListener('change', (e) => {
  if (e.target.id === 'remote-icons') {
    state.remoteIcons = e.target.checked;
    setRemoteIcons(state.remoteIcons);
    saveRemoteIcons(state.remoteIcons);
    render();
    return;
  }
  if (e.target.name === 'bg') {
    state.bg = e.target.value;
    applyBg(state.bg);
    saveBg(state.bg);
    return;
  }
  if (e.target.name !== 'theme') return;
  state.theme = e.target.value;
  applyTheme(state.theme);
  saveTheme(state.theme);
});

$('export-button').addEventListener('click', () => {
  const payload = JSON.stringify({ format: 'chrome-30-shortcuts', version: 2, shortcuts: state.shortcuts }, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  a.download = `atalhos-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('import-button').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  let incoming;
  try {
    if (file.size > 1_000_000) throw new Error('grande demais');
    const data = JSON.parse(await file.text());
    incoming = sanitizeList(Array.isArray(data) ? data : data?.shortcuts);
  } catch {
    toast('Arquivo inválido');
    return;
  }
  const seen = new Set(state.shortcuts.map((s) => urlKey(s.url)));
  const list = state.shortcuts.slice();
  let added = 0;
  for (const item of incoming) {
    if (list.length >= MAX_SHORTCUTS) break;
    const key = urlKey(item.url);
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(item);
    added++;
  }
  const skipped = incoming.length - added;
  await commit(list);
  toast(added ? `${added} atalho(s) importado(s)${skipped ? `, ${skipped} ignorado(s)` : ''}` : 'Nenhum atalho novo para importar');
});

/* ---------- Apps do Google ---------- */

const appsButton = $('apps-button');
const appsPanel = $('apps-panel');

function setAppsOpen(open) {
  appsPanel.hidden = !open;
  appsButton.setAttribute('aria-expanded', String(open));
  if (open) appsPanel.querySelector('a')?.focus();
}

function renderApps() {
  const frag = document.createDocumentFragment();
  for (const [name, url, product] of GOOGLE_APPS) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'app';
    a.href = url;
    const icon = iconNode(url, null);
    const label = document.createElement('span');
    label.textContent = name;
    a.append(icon, label);
    li.append(a);
    frag.append(li);
    if (product) {
      // Ícone oficial do produto; se falhar, cai no favicon do domínio.
      showImage(icon, { src: `https://ssl.gstatic.com/images/branding/product/1x/${product}_2020q4_48dp.png`, tone: 'mid' });
      const img = icon.querySelector('img');
      img.addEventListener('error', () => hydrateIcon(icon, url, false, true), { once: true });
    } else {
      hydrateIcon(icon, url, false, true);
    }
  }
  $('apps-list').replaceChildren(frag);
}

appsButton.addEventListener('click', () => {
  if (!$('apps-list').childElementCount) renderApps();
  setAppsOpen(appsPanel.hidden);
});
document.addEventListener('click', (e) => {
  if (!appsPanel.hidden && !e.target.closest('.apps')) setAppsOpen(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !appsPanel.hidden) {
    setAppsOpen(false);
    appsButton.focus();
  }
});

/* ---------- Busca ---------- */

// Endereços óbvios (com esquema, "www." ou localhost) abrem direto; o resto
// vai para a busca do Google, evitando confundir "node.js" com um site.
$('search-form').addEventListener('submit', (e) => {
  const value = $('search-input').value.trim();
  if (!value) {
    e.preventDefault();
    return;
  }
  const explicit = /^(https?:\/\/|www\.|localhost(:\d+)?(\/|$))/i.test(value);
  const domainLike = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|br|io|dev|app|gov|edu|me|co|ai|info|tv)(\.[a-z]{2})?(:\d+)?(\/\S*)?$/i.test(value);
  const url = (explicit || domainLike) && normalizeUrl(value);
  if (url) {
    e.preventDefault();
    location.assign(url);
  }
});

/* ---------- Cartão de extensões ---------- */

$('promo-dismiss').addEventListener('click', () => {
  root.dataset.promo = 'off';
  localStorage.setItem('ntp.promo', 'off');
});

/* ---------- Pesquisa por voz ---------- */

const micButton = $('mic-button');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
micButton.addEventListener('click', () => {
  if (!Recognition) {
    toast('Pesquisa por voz indisponível neste navegador');
    return;
  }
  const rec = new Recognition();
  rec.lang = navigator.language || 'pt-BR';
  rec.interimResults = true;
  micButton.classList.add('is-listening');
  let finalText = '';
  rec.onresult = (ev) => {
    const text = [...ev.results].map((r) => r[0].transcript).join('');
    $('search-input').value = text;
    if (ev.results[ev.results.length - 1].isFinal) finalText = text;
  };
  rec.onerror = (ev) => {
    micButton.classList.remove('is-listening');
    toast(ev.error === 'not-allowed' ? 'Permita o microfone para pesquisar por voz' : 'Não foi possível ouvir');
  };
  rec.onend = () => {
    micButton.classList.remove('is-listening');
    if (finalText) $('search-form').requestSubmit();
  };
  rec.start();
});

/* ---------- Toast ---------- */

let toastTimer = null;
function toast(message, actionLabel, onAction) {
  const el = $('toast');
  const action = $('toast-action');
  $('toast-message').textContent = message;
  action.hidden = !actionLabel;
  action.textContent = actionLabel || '';
  action.onclick = actionLabel
    ? () => {
        el.hidden = true;
        onAction();
      }
    : null;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), actionLabel ? 8000 : 4000);
}

/* ---------- Sincronização entre abas ---------- */

onExternalChange((changes) => {
  if (changes.shortcuts) {
    const next = sanitizeList(changes.shortcuts.newValue);
    if (JSON.stringify(next) !== JSON.stringify(state.shortcuts)) {
      state.shortcuts = next;
      if (dialog.open && editingIndex !== null) dialog.close(); // o índice pode ter mudado
      render();
    }
  }
  if (changes.theme && changes.theme.newValue !== state.theme) {
    state.theme = changes.theme.newValue || 'system';
    applyTheme(state.theme);
  }
  if (changes.iconCache?.newValue) state.iconCache = changes.iconCache.newValue;
});

/* ---------- Início ---------- */

const loaded = await loadState();
Object.assign(state, loaded);
setRemoteIcons(state.remoteIcons);
applyTheme(state.theme);
applyBg(state.bg);
localStorage.setItem('ntp.theme', state.theme);
localStorage.setItem('ntp.bg', state.bg);
localStorage.setItem('ntp.count', String(state.shortcuts.length));
render();
