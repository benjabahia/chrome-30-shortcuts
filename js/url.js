// Normalização e validação de URLs dos atalhos.
// Só http(s) é aceito; qualquer outro esquema explícito (javascript:, data:,
// file:, chrome:, about: ...) é recusado.

const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;
const ALLOWED = new Set(['http:', 'https:']);

/**
 * Converte o texto digitado em uma URL http(s) absoluta.
 * Retorna a URL normalizada (string) ou null se for inválida/insegura.
 */
export function normalizeUrl(input) {
  let raw = String(input ?? '').trim();
  if (!raw || /\s/.test(raw)) return null;

  const scheme = raw.match(SCHEME_RE);
  // "localhost:3000" ou "site.com:8080" parecem ter esquema, mas o que vem
  // depois dos dois-pontos é uma porta.
  const looksLikePort = scheme && /^\d+(\/|$)/.test(raw.slice(scheme[0].length));
  if (scheme && !looksLikePort) {
    if (!ALLOWED.has(scheme[0].toLowerCase())) return null;
  } else {
    raw = 'https://' + raw.replace(/^\/+/, '');
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!ALLOWED.has(url.protocol) || !url.hostname) return null;
  if (url.username || url.password) return null; // evita "https://banco.com@golpe.com"

  const host = url.hostname;
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
  if (!isIp && host !== 'localhost' && !/^[^.]+(\.[^.]+)+$/.test(host)) return null;
  if (!isIp && !/^[a-z0-9.-]+$/i.test(host)) return null; // já vem em punycode
  if (!isIp && /(^|\.)-|-(\.|$)/.test(host)) return null;

  // Sem esquema digitado: servidores locais quase sempre são http.
  if ((!scheme || looksLikePort) && (isIp || host === 'localhost')) url.protocol = 'http:';

  return url.href;
}

/** Nome exibido quando o usuário não informa um. */
export function defaultTitle(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return href;
  }
}

/** Chave usada para detectar atalhos duplicados. */
export function urlKey(href) {
  try {
    const u = new URL(href);
    const path = u.pathname.replace(/\/+$/, '');
    return (u.hostname.replace(/^www\./, '') + path + u.search).toLowerCase();
  } catch {
    return String(href).toLowerCase();
  }
}
