// Persistência em chrome.storage.local (fonte da verdade) com migração dos
// dados antigos que ficavam em localStorage (versão 1.0).
// Fora da extensão (ex.: abrir newtab.html direto para testar o layout) cai
// num substituto baseado em localStorage com a mesma interface.

import { normalizeUrl, defaultTitle } from './url.js';

export const MAX_SHORTCUTS = 30;
const LEGACY_SHORTCUTS = 'custom_shortcuts_v2';
const LEGACY_THEME = 'theme';
// Espelhos síncronos lidos por theme-init.js antes da primeira pintura.
export const MIRROR_THEME = 'ntp.theme';
export const MIRROR_COUNT = 'ntp.count';

const hasChrome = typeof chrome !== 'undefined' && !!chrome.storage?.local;

const area = hasChrome
  ? chrome.storage.local
  : {
      async get(keys) {
        const out = {};
        for (const k of [].concat(keys)) {
          const v = localStorage.getItem('dev:' + k);
          if (v !== null) out[k] = JSON.parse(v);
        }
        return out;
      },
      async set(obj) {
        for (const [k, v] of Object.entries(obj)) localStorage.setItem('dev:' + k, JSON.stringify(v));
      },
    };

export function onExternalChange(cb) {
  if (hasChrome) {
    chrome.storage.onChanged.addListener((changes, name) => {
      if (name === 'local') cb(changes);
    });
  } else {
    window.addEventListener('storage', (e) => {
      if (e.key?.startsWith('dev:')) cb({ [e.key.slice(4)]: { newValue: JSON.parse(e.newValue) } });
    });
  }
}

/** Limpa e valida uma lista vinda do storage ou de um arquivo importado. */
export function sanitizeList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const url = normalizeUrl(item?.url);
    if (!url) continue;
    const title = String(item.title ?? item.name ?? '').trim().slice(0, 80) || defaultTitle(url);
    out.push({ title, url });
    if (out.length === MAX_SHORTCUTS) break;
  }
  return out;
}

export async function loadState() {
  const data = await area.get(['shortcuts', 'theme', 'bg', 'iconCache', 'remoteIcons']);
  let { shortcuts, theme, iconCache } = data;

  if (!Array.isArray(shortcuts)) {
    // Primeira execução da 2.x: migra o que a 1.0 salvou em localStorage.
    let legacy = [];
    try {
      legacy = JSON.parse(localStorage.getItem(LEGACY_SHORTCUTS) || '[]');
    } catch {
      legacy = [];
    }
    shortcuts = sanitizeList(legacy);
    const legacyTheme = localStorage.getItem(LEGACY_THEME);
    theme = legacyTheme === 'light' || legacyTheme === 'dark' ? legacyTheme : 'system';
    await area.set({ shortcuts, theme });
    localStorage.removeItem(LEGACY_SHORTCUTS);
    localStorage.removeItem(LEGACY_THEME);
  }

  return {
    shortcuts: sanitizeList(shortcuts),
    theme: ['light', 'dark', 'system'].includes(theme) ? theme : 'system',
    bg: data.bg === 'plain' ? 'plain' : 'gray',
    remoteIcons: data.remoteIcons !== false,
    iconCache: iconCache && typeof iconCache === 'object' ? iconCache : {},
  };
}

export function saveShortcuts(shortcuts) {
  localStorage.setItem(MIRROR_COUNT, String(shortcuts.length));
  return area.set({ shortcuts });
}

export function saveTheme(theme) {
  localStorage.setItem(MIRROR_THEME, theme);
  return area.set({ theme });
}

export function saveBg(bg) {
  localStorage.setItem('ntp.bg', bg);
  return area.set({ bg });
}

export function saveRemoteIcons(remoteIcons) {
  return area.set({ remoteIcons });
}

export function saveIconCache(iconCache) {
  return area.set({ iconCache });
}
