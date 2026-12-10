import { describe, expect, it } from 'vitest';
import { describeRule, nextOccurrence, parseRecurrence, parseRuleString, ruleToString } from '../lib/recurrence';

describe('recurrence parsing', () => {
  it('recognizes weekdays, intervals and simple frequencies', () => {
    const weekdays = parseRecurrence('Team standup every weekday at 9am');
    expect(weekdays?.freq).toBe('WEEKLY');
    expect(weekdays?.byWeekday).toHaveLength(5);

    expect(parseRecurrence('review every 2 weeks')).toMatchObject({ freq: 'WEEKLY', interval: 2 });
    expect(parseRecurrence('daily walk')).toMatchObject({ freq: 'DAILY', interval: 1 });
    expect(parseRecurrence('every other month')).toMatchObject({ freq: 'MONTHLY', interval: 2 });
  });

  it('round-trips rule strings and describes them', () => {
    const rule = parseRecurrence('every Monday and Friday');
    expect(rule).not.toBeNull();
    const serialized = ruleToString(rule!);
    expect(parseRuleString(serialized)).toEqual(rule);
    expect(describeRule(serialized)).toContain('Monday');
  });

  it('computes the next occurrence deterministically', () => {
    const from = Date.parse('2026-12-08T09:00:00Z');
    expect(nextOccurrence('FREQ=DAILY;INTERVAL=1', from)).toBe(from + 86400000);
    const nextWeekday = nextOccurrence('FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE,TH,FR', from);
    expect(nextWeekday).not.toBeNull();
    expect([1, 2, 3, 4, 5]).toContain(new Date(nextWeekday!).getUTCDay());
  });
});
