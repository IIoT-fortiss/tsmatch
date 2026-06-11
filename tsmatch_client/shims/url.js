// Polyfill for Node.js `url` module using the WHATWG URL API (available in React Native).
// mqtt uses url.parse() to break apart broker URL strings.

function parse(urlStr, parseQueryString) {
  try {
    const u = new URL(urlStr);
    const auth = u.username
      ? u.password ? `${u.username}:${u.password}` : u.username
      : null;
    const search = u.search || null;
    return {
      href: u.href,
      protocol: u.protocol,
      slashes: true,
      auth,
      host: u.host,
      port: u.port || null,
      hostname: u.hostname,
      hash: u.hash || null,
      search,
      query: parseQueryString
        ? Object.fromEntries(u.searchParams.entries())
        : (search ? search.slice(1) : null),
      pathname: u.pathname,
      path: u.pathname + (search || ''),
    };
  } catch (e) {
    // Fallback for non-standard URLs (e.g. "mqtt://host:1883")
    const m = /^([a-z][a-z0-9+\-.]*):\/\/(?:([^@/]*)@)?([^/:?#]*)(?::(\d+))?(\/[^?#]*)?(\?[^#]*)?(#.*)?$/i.exec(urlStr) || [];
    const search = m[6] || null;
    return {
      href: urlStr,
      protocol: m[1] ? m[1] + ':' : null,
      slashes: true,
      auth: m[2] || null,
      host: m[3] ? (m[4] ? `${m[3]}:${m[4]}` : m[3]) : null,
      port: m[4] || null,
      hostname: m[3] || null,
      hash: m[7] || null,
      search,
      query: parseQueryString
        ? (search ? Object.fromEntries(new URLSearchParams(search.slice(1)).entries()) : {})
        : (search ? search.slice(1) : null),
      pathname: m[5] || '/',
      path: (m[5] || '/') + (search || ''),
    };
  }
}

function format(obj) {
  if (typeof obj === 'string') return obj;
  const auth = obj.auth ? `${obj.auth}@` : '';
  const host = obj.host || obj.hostname || '';
  const port = !obj.host && obj.port ? `:${obj.port}` : '';
  const pathname = obj.pathname || '';
  const search = obj.search || (obj.query && typeof obj.query === 'object' ? '?' + new URLSearchParams(obj.query).toString() : '');
  const hash = obj.hash || '';
  return `${obj.protocol || ''}//${auth}${host}${port}${pathname}${search}${hash}`;
}

function resolve(from, to) {
  return new URL(to, from).href;
}

module.exports = { parse, format, resolve, URL };
