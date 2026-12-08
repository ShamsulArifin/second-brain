const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;

/** Adds https:// to bare www links and strips trailing punctuation. */
export function normalizeUrl(raw: string): string {
  let value = raw.trim().replace(/[.,;:!?)]+$/, '');
  if (/^www\./i.test(value)) value = `https://${value}`;
  return value;
}

export function isProbablyUrl(raw: string): boolean {
  const value = normalizeUrl(raw);
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Deterministic extraction of http(s) and www URLs from entry text. */
export function extractUrls(text: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = normalizeUrl(match[0]);
    if (isProbablyUrl(url) && !seen.has(url)) {
      seen.add(url);
      found.push(url);
    }
  }
  return found;
}

/** Short label for display, e.g. "example.com/article". */
export function linkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return url;
  }
}
