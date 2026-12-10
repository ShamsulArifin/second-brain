import { describe, expect, it } from 'vitest';
import { runPipeline } from '../lib/pipeline';

describe('classification pipeline', () => {
  it('detects future reminders with chrono-node', () => {
    const result = runPipeline('Pay internet bill tomorrow at 5pm', { now: new Date('2026-12-08T09:00:00').getTime() });
    expect(result.type).toBe('reminder');
    expect(result.reminderAt).toBeGreaterThan(new Date('2026-12-08T09:00:00').getTime());
    expect(result.reminderPhrase).toBe('tomorrow at 5pm');
  });

  it('detects imperative tasks and manual tags', () => {
    const result = runPipeline('todo fix the shader compile error #graphics');
    expect(result.type).toBe('task');
    expect(result.manualTags).toContain('#graphics');
    expect(result.autoTags.length).toBeGreaterThan(0);
  });

  it('handles markdown checkboxes', () => {
    const open = runPipeline('[ ] Call the dentist');
    expect(open.type).toBe('task');
    expect(open.isCompleted).toBe(false);
    expect(open.content).toBe('Call the dentist');

    const done = runPipeline('[x] Call the dentist');
    expect(done.isCompleted).toBe(true);
  });

  it('classifies long reflective text as journal and short text as note', () => {
    const reflection =
      'Today I felt that the renderer work finally clicked. I realized that caching compiled shaders between runs ' +
      'removes most of the stall, and I felt relieved after a week of chasing it. I noticed how much calmer it is ' +
      'when the build is deterministic and I can trust the output. I am grateful for the small experiments that ' +
      'led here, and I want to remember this feeling the next time a bug looks impossible.';
    expect(reflection.length).toBeGreaterThan(280);
    expect(runPipeline(reflection, { now: Date.now() }).type).toBe('journal');
    expect(runPipeline('A snippet about shaders', { now: Date.now() }).type).toBe('note');
  });

  it('detects recurring reminders', () => {
    const result = runPipeline('Team standup every weekday at 9am', {
      now: new Date('2026-12-08T08:00:00').getTime(),
    });
    expect(result.type).toBe('reminder');
    expect(result.recurrenceRule).toContain('BYDAY=');
    expect(result.reminderAt).toBeGreaterThan(new Date('2026-12-08T08:00:00').getTime());
  });

  it('extracts web links and keeps explicit tags separate', () => {
    const result = runPipeline('Read www.example.com/article about shaders #web');
    expect(result.links).toContain('https://www.example.com/article');
    expect(result.manualTags).toContain('#web');
  });

  it('honours a manual type override on re-parse', () => {
    const result = runPipeline('Meeting next Monday 10am', {
      existingType: 'note',
      typeOverridden: true,
      now: new Date('2026-12-08T09:00:00').getTime(),
    });
    expect(result.type).toBe('note');
    expect(result.reminderAt).toBeNull();
  });
});
