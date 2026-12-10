import { buildIndex, idf } from './similarity';
import { stemTokens, tokenize } from './tokenizer';
import type { Entry, EntryType } from './types';

export interface SearchFilters {
  types: EntryType[];
  tags: string[];
  after?: number;
  before?: number;
  pinnedOnly: boolean;
  hasLink: boolean;
  hasAttachment: boolean;
}

export interface ParsedQuery {
  terms: string[];
  filters: SearchFilters;
}

const VALID_TYPES: EntryType[] = ['note', 'task', 'reminder', 'journal'];

const emptyFilters = (): SearchFilters => ({
  types: [],
  tags: [],
  pinnedOnly: false,
  hasLink: false,
  hasAttachment: false,
});

/** Deterministic query parser: words, "phrases", #tags, and key:value modifiers. */
export function parseSearchQuery(raw: string): ParsedQuery {
  const tokens = raw.match(/"[^"]+"|\S+/g) ?? [];
  const parsed: ParsedQuery = { terms: [], filters: emptyFilters() };

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower.startsWith('#') || lower.startsWith('@')) {
      parsed.filters.tags.push(lower);
      continue;
    }
    const colon = lower.indexOf(':');
    if (colon > 0) {
      const key = lower.slice(0, colon);
      const value = lower.slice(colon + 1).replace(/^"|"$/g, '');
      if (key === 'type' && VALID_TYPES.includes(value as EntryType)) {
        parsed.filters.types.push(value as EntryType);
      } else if (key === 'tag') {
        parsed.filters.tags.push(value.startsWith('#') ? value : `#${value}`);
      } else if (key === 'after' || key === 'before') {
        const time = Date.parse(value);
        if (Number.isFinite(time)) parsed.filters[key] = time;
      } else if (key === 'is' && value === 'pinned') {
        parsed.filters.pinnedOnly = true;
      } else if (key === 'has') {
        if (value === 'link') parsed.filters.hasLink = true;
        if (value === 'attachment' || value === 'file') parsed.filters.hasAttachment = true;
      }
      continue;
    }
    parsed.terms.push(token.replace(/^"|"$/g, ''));
  }

  return parsed;
}

export function filterEntries(entries: Entry[], filters: SearchFilters, attachmentIds: Set<string>): Entry[] {
  return entries.filter((entry) => {
    if (filters.types.length > 0 && !filters.types.includes(entry.type)) return false;
    if (filters.pinnedOnly && !entry.isPinned) return false;
    if (filters.hasLink && (entry.links ?? []).length === 0) return false;
    if (filters.hasAttachment && !attachmentIds.has(entry.id)) return false;
    if (filters.after !== undefined && entry.createdAt < filters.after) return false;
    if (filters.before !== undefined && entry.createdAt > filters.before) return false;
    const tags = [...entry.manualTags, ...entry.autoTags].map((tag) => tag.toLowerCase());
    if (filters.tags.some((tag) => !tags.includes(tag))) return false;
    return true;
  });
}

/** TF-IDF based local search, boosted by exact tag matches. No external service. */
export function searchEntries(
  entries: Entry[],
  rawQuery: string,
  attachmentIds: Set<string> = new Set(),
): Entry[] {
  const { terms, filters } = parseSearchQuery(rawQuery);
  const candidates = filterEntries(entries, filters, attachmentIds);

  if (terms.length === 0) {
    return [...candidates].sort((a, b) => b.createdAt - a.createdAt);
  }

  const index = buildIndex(candidates);
  const queryTerms = stemTokens(terms.join(' '));
  const rawTerms = tokenize(terms.join(' '));
  const scores = new Map<string, number>();

  for (const entry of candidates) {
    let score = 0;
    const lowerContent = entry.content.toLowerCase();
    queryTerms.forEach((term, position) => {
      if (entry.tokens.includes(term)) score += idf(term, index) * 1.2;
      else if (lowerContent.includes(rawTerms[position] ?? '')) score += 0.4;
    });
    const tags = [...entry.manualTags, ...entry.autoTags].map((tag) => tag.toLowerCase());
    for (const tag of filters.tags) if (tags.includes(tag)) score += 1.5;
    if (score > 0) {
      score += entry.createdAt / 1e14; // deterministic recency tie-break
      scores.set(entry.id, score);
    }
  }

  return candidates
    .filter((entry) => scores.has(entry.id))
    .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
}
