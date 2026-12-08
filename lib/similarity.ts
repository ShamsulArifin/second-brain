import { stem, tokenize } from './tokenizer';
import type { Connection, Entry, SimilarityResult, UnlinkedMention } from './types';

export const SIMILARITY_THRESHOLD = 0.22;
const TAG_BOOST = 0.22;

export interface TermIndex {
  termFreq: Map<string, Map<string, number>>;
  df: Map<string, number>;
  size: number;
}

/** Builds a lightweight TF index and document frequencies across all entries. */
export function buildIndex(entries: Entry[]): TermIndex {
  const termFreq = new Map<string, Map<string, number>>();
  const df = new Map<string, number>();

  for (const entry of entries) {
    const counts = new Map<string, number>();
    for (const token of entry.tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    termFreq.set(entry.id, counts);
    for (const term of counts.keys()) df.set(term, (df.get(term) ?? 0) + 1);
  }

  return { termFreq, df, size: entries.length };
}

/** Smoothed inverse document frequency. */
export function idf(term: string, index: TermIndex): number {
  const documentFrequency = index.df.get(term) ?? 0;
  return Math.log((index.size + 1) / (documentFrequency + 1)) + 1;
}

/** Cosine similarity of two TF-IDF vectors built from the precomputed tokens. */
export function cosineSimilarity(a: Map<string, number>, b: Map<string, number>, index: TermIndex): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, tf] of a) {
    const weight = tf * idf(term, index);
    normA += weight * weight;
    const tfB = b.get(term);
    if (tfB !== undefined) dot += weight * tfB * idf(term, index);
  }
  for (const [term, tf] of b) {
    const weight = tf * idf(term, index);
    normB += weight * weight;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dot / denominator;
}

/** Jaccard overlap of two tag sets. */
export function jaccard(a: string[], b: string[]): number {
  const setA = new Set(a.map((tag) => tag.toLowerCase()));
  const setB = new Set(b.map((tag) => tag.toLowerCase()));
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const tag of setA) if (setB.has(tag)) intersection += 1;
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/** Combined score: TF-IDF cosine boosted by shared manual + auto tags. */
export function combinedScore(cosine: number, tagOverlap: number): number {
  return Math.min(1, cosine + TAG_BOOST * tagOverlap);
}

/** Ranks all other entries against the active one. Pure and deterministic. */
export function computeConnections(
  active: Entry,
  entries: Entry[],
  index: TermIndex = buildIndex(entries),
  threshold = SIMILARITY_THRESHOLD,
): Connection[] {
  const activeVector = index.termFreq.get(active.id) ?? new Map<string, number>();
  const activeTokens = new Set(active.tokens);
  const activeTags = [...active.manualTags, ...active.autoTags];
  const displayTerms = new Map<string, string>();
  for (const token of tokenize(active.content)) {
    const root = stem(token);
    if (!displayTerms.has(root)) displayTerms.set(root, token);
  }
  const results: Connection[] = [];

  for (const entry of entries) {
    if (entry.id === active.id) continue;
    const cosine = cosineSimilarity(activeVector, index.termFreq.get(entry.id) ?? new Map(), index);
    const tagOverlap = jaccard(activeTags, [...entry.manualTags, ...entry.autoTags]);
    const score = combinedScore(cosine, tagOverlap);
    if (score < threshold) continue;

    const sharedTokens = [...activeTokens]
      .filter((token) => entry.tokens.includes(token))
      .sort((a, b) => idf(b, index) - idf(a, index))
      .slice(0, 8)
      .map((token) => displayTerms.get(token) ?? token);
    const sharedTags = activeTags.filter((tag) =>
      [...entry.manualTags, ...entry.autoTags].some((other) => other.toLowerCase() === tag.toLowerCase()),
    );

    results.push({ entryId: entry.id, score, cosine, jaccard: tagOverlap, sharedTokens, sharedTags });
  }

  return results.sort((a, b) => b.score - a.score || b.cosine - a.cosine);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Candidate phrases: first line/title plus multi-word auto tags. */
export function mentionPhrases(entry: Entry): string[] {
  const phrases: string[] = [];
  const firstLine = entry.content
    .split('\n')[0]
    .replace(/^\s*\[[ xX]\]\s*/, '')
    .replace(/[#@][\p{L}\p{N}_-]+/gu, '')
    .replace(/[`*_~>]/g, '')
    .trim();
  const words = firstLine.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && words.length <= 8 && firstLine.length >= 6 && firstLine.length <= 90) {
    phrases.push(firstLine.replace(/[.,!?;:]+$/, ''));
  }
  for (const tag of entry.autoTags) {
    if (tag.split(' ').length >= 2) phrases.push(tag);
  }
  return [...new Set(phrases)];
}

/** Finds phrases from other entries that appear literally in the active entry. */
export function findUnlinkedMentions(active: Entry, entries: Entry[]): UnlinkedMention[] {
  const content = active.content.toLowerCase();
  const results: UnlinkedMention[] = [];

  for (const entry of entries) {
    if (entry.id === active.id) continue;
    if (active.linkedIds.includes(entry.id)) continue;
    for (const phrase of mentionPhrases(entry)) {
      const pattern = new RegExp(`\\b${escapeRegExp(phrase.toLowerCase())}\\b`, 'i');
      if (pattern.test(content)) {
        results.push({ entryId: entry.id, phrase });
        break;
      }
    }
  }

  return results;
}

/** Convenience: connections + unlinked mentions for the inspector. */
export function computeSimilarity(active: Entry, entries: Entry[]): SimilarityResult {
  const index = buildIndex(entries);
  return {
    connections: computeConnections(active, entries, index),
    unlinkedMentions: findUnlinkedMentions(active, entries),
  };
}
