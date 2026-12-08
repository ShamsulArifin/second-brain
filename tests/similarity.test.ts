import { describe, expect, it } from 'vitest';
import { tokensFor } from '../lib/tokenizer';
import {
  combinedScore,
  computeConnections,
  computeSimilarity,
  findUnlinkedMentions,
  jaccard,
} from '../lib/similarity';
import type { Entry } from '../lib/types';

function makeEntry(id: string, content: string, manualTags: string[] = [], autoTags: string[] = []): Entry {
  return {
    id,
    content,
    type: 'note',
    createdAt: Date.parse('2026-12-01T10:00:00Z') + Number(id.replace(/\D/g, '') || 0),
    updatedAt: Date.now(),
    manualTags,
    autoTags,
    tokens: tokensFor(content, manualTags, autoTags),
    linkedIds: [],
  };
}

describe('similarity engine', () => {
  it('computes jaccard overlap and applies a tag boost', () => {
    expect(jaccard(['#graphics', 'shader'], ['#graphics', 'compile'])).toBeCloseTo(1 / 3);
    expect(combinedScore(0.2, 1)).toBeGreaterThan(0.22);
  });

  it('surfaces related entries above the threshold with shared terms', () => {
    const first = makeEntry('1', 'The shader compile step is slow', ['#graphics'], ['shader', 'compile']);
    const second = makeEntry('2', 'Shader compile caching for the renderer', ['#graphics'], ['shader', 'renderer']);
    const unrelated = makeEntry('3', 'Remember to buy groceries after work', ['#errands'], ['groceries']);

    const connections = computeConnections(first, [first, second, unrelated]);
    expect(connections.length).toBeGreaterThanOrEqual(1);
    expect(connections[0].entryId).toBe('2');
    expect(connections[0].score).toBeGreaterThanOrEqual(0.22);
    expect(connections[0].sharedTokens.length).toBeGreaterThan(0);
    expect(connections.map((item) => item.entryId)).not.toContain('3');
  });

  it('finds unlinked wiki-style mentions and stops after linking', () => {
    const source = makeEntry('1', 'Shader compile pipeline notes');
    const target = makeEntry('2', 'Revisit Shader compile pipeline notes tomorrow');
    expect(findUnlinkedMentions(target, [source, target]).map((item) => item.entryId)).toContain('1');

    target.linkedIds.push('1');
    expect(findUnlinkedMentions(target, [source, target])).toEqual([]);
  });

  it('returns deterministic ranked results', () => {
    const active = makeEntry('1', 'shader compile caching', ['#graphics'], ['shader']);
    const a = makeEntry('2', 'shader compile cache', ['#graphics'], ['shader']);
    const b = makeEntry('3', 'shader compile cache', ['#graphics'], ['shader']);
    const first = computeSimilarity(active, [active, a, b]);
    const second = computeSimilarity(active, [active, a, b]);
    expect(first).toEqual(second);
  });
});
