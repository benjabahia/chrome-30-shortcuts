// Resolução de ícones, 100% local:
//   1. API _favicon do MV3 (permissão "favicon"): o mesmo banco de favicons do
//      Chrome, sem requisição de rede e sem vazar o histórico para terceiros.
//      Tenta a URL exata, a origem e a variante com/sem "www".
//   2. Cache em chrome.storage.local (data URL + tom), usado na pintura
//      inicial e mantido se o Chrome deixar de ter o favicon (histórico limpo).
//   3. Globo SVG monocromático que segue o tema. Nunca uma letra.
//
// O _favicon devolve o globo padrão do Chrome quando não conhece a página;
// ele é detectado comparando os pixels com o de um domínio inexistente.

const PX = 32;
const hasFaviconApi =
  typeof chrome !== 'undefined' &&
  !!chrome.runtime?.getManifest?.().permissions?.includes('favicon');

export const GLOBE_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8ZM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96ZM4.26 14A8.2 8.2 0 0 1 4 12c0-.69.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26Zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.99 7.99 0 0 1 5.08 16Zm2.95-8H5.08a7.99 7.99 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.03 8ZM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96ZM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2Zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56ZM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38Z"/></svg>';

function faviconEndpoint(pageUrl) {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', pageUrl);
  u.searchParams.set('size', String(PX));
  return u.href;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function rasterize(img) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, PX, PX);
  const { data } = ctx.getImageData(0, 0, PX, PX);

  let hash = 2166136261;
  let alphaSum = 0;
  let lumSum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    hash = Math.imul(hash ^ data[i] ^ (data[i + 1] << 8) ^ (data[i + 2] << 16) ^ (data[i + 3] << 24), 16777619);
    if (a === 0) continue;
    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    alphaSum += a;
    lumSum += lum * a;
  }
  const coverage = alphaSum / (PX * PX);
  const lum = alphaSum ? lumSum / alphaSum : 0.5;
  // Tom do ícone: usado pelo CSS para clarear/escurecer o disco quando o
  // contraste com o tema atual ficaria ruim (ex.: logo preto no tema escuro).
  const tone = lum < 0.22 ? 'dark' : lum > 0.85 ? 'light' : 'mid';
  return { hash: hash >>> 0, coverage, tone, src: canvas.toDataURL('image/png') };
}

let defaultHashPromise = null;
function chromeDefaultHash() {
  defaultHashPromise ??= loadImage(faviconEndpoint('https://favicon-default.invalid/')).then((img) =>
    img ? rasterize(img).hash : null,
  );
  return defaultHashPromise;
}

function candidates(href) {
  const list = [href];
  try {
    const u = new URL(href);
    list.push(u.origin + '/');
    const alt = u.hostname.startsWith('www.') ? u.hostname.slice(4) : 'www.' + u.hostname;
    list.push(`${u.protocol}//${alt}${u.port ? ':' + u.port : ''}/`);
  } catch {
    /* href já foi validado; nada a fazer */
  }
  return [...new Set(list)];
}

const memo = new Map();

// Serviço de favicons do próprio Google (o mesmo que a Nova guia do Chrome usa).
// Só recebe o domínio do atalho, e só quando "Buscar ícones online" está ligado.
function remoteEndpoint(href, host = new URL(href).hostname) {
  const u = new URL('https://t2.gstatic.com/faviconV2');
  u.searchParams.set('client', 'SOCIAL');
  u.searchParams.set('type', 'FAVICON');
  u.searchParams.set('fallback_opts', 'TYPE,SIZE,URL');
  u.searchParams.set('size', '64');
  u.searchParams.set('url', 'http://' + host); // o serviço só indexa assim
  return u.href;
}

// Favicons remotos às vezes vêm com fundo branco opaco (ex.: WhatsApp), o que
// vira um quadrado branco sobre o disco cinza. Se os 4 cantos são brancos,
// apaga o branco ligado às bordas (flood fill) e deixa o fundo transparente.
function stripWhiteBackground(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, PX, PX);
  const d = img.data;
  const white = (i) => d[i + 3] > 200 && d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235;
  const at = (x, y) => (y * PX + x) * 4;
  const m = PX - 1;
  if (![[0, 0], [m, 0], [0, m], [m, m]].every(([x, y]) => white(at(x, y)))) return;
  const stack = [[0, 0], [m, 0], [0, m], [m, m]];
  const seen = new Uint8Array(PX * PX);
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x > m || y > m || seen[y * PX + x]) continue;
    seen[y * PX + x] = 1;
    const i = at(x, y);
    if (!white(i)) continue;
    d[i + 3] = 0;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  ctx.putImageData(img, 0, 0);
}

async function fetchRemote(src) {
  try {
    const res = await fetch(src);
    if (!res.ok) return null; // 404: serviço não conhece o site
    const bmp = await createImageBitmap(await res.blob());
    if (bmp.width <= 16) return null;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PX;
    canvas.getContext('2d').drawImage(bmp, 0, 0, PX, PX);
    stripWhiteBackground(canvas);
    return canvas.toDataURL('image/png');
  } catch {
    return undefined; // sem permissão/rede: usa a URL direta
  }
}

let remoteEnabled = true;
export function setRemoteIcons(on) {
  if (remoteEnabled !== on) memo.clear();
  remoteEnabled = on;
}

/**
 * Resolve o favicon real de uma URL. Retorna { src, tone } ou null quando o
 * Chrome não tem um ícone de verdade para ela.
 */
export function resolveIcon(href, { forceRemote = false } = {}) {
  const remote = forceRemote || remoteEnabled;
  if (!hasFaviconApi && !remote) return Promise.resolve(null);
  const key = href + (forceRemote ? '|r' : '');
  if (!memo.has(key)) {
    memo.set(
      key,
      (async () => {
        if (hasFaviconApi && !forceRemote) {
          const defaultHash = await chromeDefaultHash();
          for (const pageUrl of candidates(href)) {
            const img = await loadImage(faviconEndpoint(pageUrl));
            if (!img) continue;
            const r = rasterize(img);
            if (r.hash === defaultHash || r.coverage < 0.03) continue;
            return { src: r.src, tone: r.tone };
          }
        }
        if (remote) {
          // Tenta o host exato e depois os domínios pais (web.whatsapp.com -> whatsapp.com):
          // o serviço só conhece alguns subdomínios. 404 traz um globo de 16px no corpo.
          const labels = new URL(href).hostname.split('.');
          for (let i = 0; i <= labels.length - 2; i++) {
            const src = remoteEndpoint(href, labels.slice(i).join('.'));
            const data = await fetchRemote(src);
            if (data) return { src: data, tone: 'mid' };
            if (data === null) continue;
            const img = await loadImage(src);
            if (img && img.naturalWidth > 16) return { src, tone: 'mid' };
          }
        }
        return null;
      })(),
    );
  }
  return memo.get(key);
}
