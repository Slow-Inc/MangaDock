export function imageUri(url: string, apiOrigin: string) {
  if (!url) return '';
  const resolved = new URL(url, apiOrigin);
  if (!['http:', 'https:'].includes(resolved.protocol)) throw new Error('ที่อยู่ภาพไม่ถูกต้อง');
  if (resolved.origin === new URL(apiOrigin).origin) return resolved.toString();
  // Backend assets carry its BACKEND_PUBLIC_ORIGIN, which may not be the host this app
  // reaches; serve them from the API host instead (web parity: toRelativeProxyUrl).
  if (/^\/(uploads|img-cache)\//.test(resolved.pathname))
    return new URL(`${resolved.pathname}${resolved.search}`, apiOrigin).toString();
  return new URL(`books/img-proxy?url=${encodeURIComponent(resolved.toString())}`, apiOrigin.replace(/\/?$/, '/')).toString();
}
