import { describe, expect, it } from 'vitest';
import { parseSearchQuery, searchEntries } from '../lib/search';
import { tokensFor } from '../lib/tokenizer';
import type { Entry, EntryType } from '../lib/types';

function makeEntry(id: string, content: string, type: EntryType = 'note', manualTags: string[] = []): Entry {
  return {
    id,
    content,
    type,
    createdAt: Date.parse('2026-12-01T10:00:00Z') + Number(id.replace(/\D/g, '')),
    updatedAt: Date.now(),
    manualTags,
    autoTags: [],
    links: [],
    tokens: tokensFor(content, manualTags),
    linkedIds: [],
  };
}

describe('local search', () => {
  it('parses modifiers', () => {
    const parsed = parseSearchQuery('shader type:note #graphics has:file after:2026-12-01');
    expect(parsed.terms).toEqual(['shader']);
    expect(parsed.filters.types).toEqual(['note']);
    expect(parsed.filters.tags).toEqual(['#graphics']);
    expect(parsed.filters.hasAttachment).toBe(true);
    expect(parsed.filters.after).toBeGreaterThan(0);
  });

  it('scores text matches and applies filters', () => {
    const shader = makeEntry('1', 'The shader compile pipeline', 'note', ['#graphics']);
    const grocery = makeEntry('2', 'Buy groceries after work', 'task', ['#errands']);
    const entries = [shader, grocery];

    expect(searchEntries(entries, 'shader').map((entry) => entry.id)).toEqual(['1']);
    expect(searchEntries(entries, 'type:task').map((entry) => entry.id)).toEqual(['2']);
    expect(searchEntries(entries, '#graphics').map((entry) => entry.id)).toEqual(['1']);
    expect(searchEntries(entries, 'has:file', new Set())).toEqual([]);
    expect(searchEntries(entries, 'has:file', new Set(['2'])).map((entry) => entry.id)).toEqual(['2']);
  });
});
