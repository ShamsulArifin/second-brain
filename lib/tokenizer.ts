import { stemmer } from 'porter-stemmer';

/** Deterministic English stopword list. Kept explicit so results never depend on a model. */
export const STOPWORDS = new Set<string>(`
a about above after again against all am an and any are aren't as at be because been before being below
between both but by can't cannot could couldn't did didn't do does doesn't doing don't down during each
few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers
herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more
most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same
shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them
themselves then there there's these they they'd they'll they're they've this those through to too under
until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's
which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours
yourself yourselves just like get got make made need knows know think today tomorrow yesterday new one two
also really maybe something anything nothing every thing things via per etc pm am
`.trim().split(/\s+/));

/** Lowercases, removes URLs/markdown noise and keeps unicode word characters. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/www\.\S+/g, ' ')
    .replace(/[`*_~>|^]/g, ' ')
    .replace(/[#@]/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Tokenize into meaningful lowercase words, with stopwords and short tokens removed. */
export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word) && !/^\d+$/.test(word));
}

/** Deterministic Porter stemming with a small cache for repeated terms. */
const stemCache = new Map<string, string>();
export function stem(word: string): string {
  const cached = stemCache.get(word);
  if (cached !== undefined) return cached;
  const result = word.length < 4 ? word : stemmer(word);
  stemCache.set(word, result);
  return result;
}

/** Full pipeline: tokenize -> stem -> dedupe, preserving first-occurrence order. */
export function stemTokens(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of tokenize(text)) {
    const s = stem(token);
    if (!seen.has(s)) {
      seen.add(s);
      result.push(s);
    }
  }
  return result;
}

/** merges several text sources into one stable token list. */
export function tokensFor(content: string, manualTags: string[] = [], autoTags: string[] = []): string[] {
  return stemTokens(`${content} ${manualTags.join(' ')} ${autoTags.join(' ')}`);
}
