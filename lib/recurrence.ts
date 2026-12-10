export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RecurrenceRule {
  freq: Frequency;
  interval: number;
  /** 0 = Sunday, 1 = Monday, ... 6 = Saturday. */
  byWeekday?: number[];
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Deterministic natural-language recurrence parsing: "every Monday", "daily", "every 2 weeks". */
export function parseRecurrence(text: string): RecurrenceRule | null {
  const value = text.toLowerCase();

  const weekdayMatch = [...value.matchAll(/\bevery\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g)];
  if (weekdayMatch.length > 0) {
    return { freq: 'WEEKLY', interval: 1, byWeekday: weekdayMatch.map((match) => WEEKDAYS[match[1]]) };
  }

  const intervalMatch = value.match(/\bevery\s+(\d{1,2})\s+(day|week|month|year)s?\b/);
  if (intervalMatch) {
    const freqMap: Record<string, Frequency> = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' };
    return { freq: freqMap[intervalMatch[2]], interval: Math.max(1, Number(intervalMatch[1])) };
  }

  const otherMatch = value.match(/\bevery\s+other\s+(day|week|month|year)\b/);
  if (otherMatch) {
    const freqMap: Record<string, Frequency> = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' };
    return { freq: freqMap[otherMatch[1]], interval: 2 };
  }

  const simpleMatch = value.match(/\b(everyday|daily|weekly|monthly|yearly)\b/);
  if (simpleMatch) {
    const freqMap: Record<string, Frequency> = {
      everyday: 'DAILY',
      daily: 'DAILY',
      weekly: 'WEEKLY',
      monthly: 'MONTHLY',
      yearly: 'YEARLY',
    };
    return { freq: freqMap[simpleMatch[1]], interval: 1 };
  }

  const weekdays = value.match(/\bweekdays?\b/);
  if (weekdays) return { freq: 'WEEKLY', interval: 1, byWeekday: [1, 2, 3, 4, 5] };

  return null;
}

export function ruleToString(rule: RecurrenceRule): string {
  const parts = [`FREQ=${rule.freq}`, `INTERVAL=${rule.interval}`];
  if (rule.byWeekday?.length) parts.push(`BYDAY=${rule.byWeekday.map((day) => DAY_CODES[day]).join(',')}`);
  return parts.join(';');
}

export function parseRuleString(rule: string | null | undefined): RecurrenceRule | null {
  if (!rule) return null;
  const parts = new Map(rule.split(';').map((part) => part.split('=') as [string, string]));
  const freq = parts.get('FREQ') as Frequency | undefined;
  if (!freq || !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;
  const interval = Math.max(1, Number(parts.get('INTERVAL') ?? 1) || 1);
  const byDay = parts.get('BYDAY');
  const byWeekday = byDay
    ? byDay
        .split(',')
        .map((day) => DAY_CODES.indexOf(day))
        .filter((day) => day >= 0)
    : undefined;
  return { freq, interval, ...(byWeekday && byWeekday.length ? { byWeekday } : {}) };
}

export function describeRule(rule: string | null | undefined): string {
  const parsed = parseRuleString(rule);
  if (!parsed) return '';
  const interval = parsed.interval > 1 ? `${parsed.interval} ` : '';
  if (parsed.byWeekday?.length) {
    const names = parsed.byWeekday.map((day) => DAY_NAMES[day]);
    return `Every ${names.join(', ')}`;
  }
  switch (parsed.freq) {
    case 'DAILY':
      return `Every ${interval}day${parsed.interval > 1 ? 's' : ''}`;
    case 'WEEKLY':
      return `Every ${interval}week${parsed.interval > 1 ? 's' : ''}`;
    case 'MONTHLY':
      return `Every ${interval}month${parsed.interval > 1 ? 's' : ''}`;
    case 'YEARLY':
      return `Every ${interval}year${parsed.interval > 1 ? 's' : ''}`;
  }
}

/** Next occurrence strictly after `from`, preserving the time of day. */
export function nextOccurrence(rule: string | null | undefined, from: number): number | null {
  const parsed = parseRuleString(rule);
  if (!parsed) return null;
  const date = new Date(from);

  switch (parsed.freq) {
    case 'DAILY':
      date.setDate(date.getDate() + parsed.interval);
      break;
    case 'WEEKLY':
      if (parsed.byWeekday?.length) {
        for (let i = 1; i <= 7 * parsed.interval * 4; i += 1) {
          const candidate = new Date(from);
          candidate.setDate(candidate.getDate() + i);
          if (parsed.byWeekday.includes(candidate.getDay())) return candidate.getTime();
        }
      }
      date.setDate(date.getDate() + 7 * parsed.interval);
      break;
    case 'MONTHLY':
      date.setMonth(date.getMonth() + parsed.interval);
      break;
    case 'YEARLY':
      date.setFullYear(date.getFullYear() + parsed.interval);
      break;
  }
  return date.getTime();
}
