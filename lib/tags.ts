import nlp from 'compromise';
import { STOPWORDS, tokenize } from './tokenizer';

/**
 * Explicit tags keep their sigil: #topic and @person. Storing them in the same
 * array with distinct styling lets the UI render both consistently.
 */
export function extractManualTags(text: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const pattern = /([#@][\p{L}][\p{L}\p{N}_-]{0,40})/gu;
  for (const match of text.matchAll(pattern)) {
    const tag = match[1];
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      found.push(tag);
    }
  }
  return found;
}

function cleanPhrase(raw: string): string | null {
  let phrase = raw
    .toLowerCase()
    .replace(/[`*_~.,!?;:'"()[\]{}]/g, '')
    .replace(/^(the|a|an)\s+/, '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!phrase || phrase.length < 3 || phrase.length > 48) return null;
  const words = phrase.split(' ');
  if (words.length > 4) return null;
  const meaningful = words.filter((w) => !STOPWORDS.has(w) && w.length > 2);
  if (meaningful.length === 0) return null;
  return phrase;
}

/**
 * Deterministic noun/entity extraction via compromise. Results are ranked by
 * occurrence count then length, and capped at five tags.
 */
export function extractAutoTags(text: string, manualTags: string[] = [], limit = 5): string[] {
  const cleanText = text.replace(/[#@][\p{L}][\p{L}\p{N}_-]*/gu, ' ').trim();
  if (!cleanText) return [];
  const doc = nlp(cleanText);
  const candidates: string[] = [
    ...doc.people().out('array'),
    ...doc.organizations().out('array'),
    ...doc.places().out('array'),
    ...doc.topics().out('array'),
    ...doc.nouns().out('array'),
  ];

  const manualWords = new Set(tokenize(manualTags.join(' ')));
  const counts = new Map<string, number>();
  for (const candidate of candidates) {
    const phrase = cleanPhrase(candidate);
    if (!phrase) continue;
    if (phrase.split(' ').some((w) => manualWords.has(w))) continue;
    counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([phrase]) => phrase);
}
