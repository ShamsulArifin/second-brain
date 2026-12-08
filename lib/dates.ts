import * as chrono from 'chrono-node';

export interface ReminderParse {
  reminderAt: number;
  phrase: string;
}

/**
 * A parsed date only counts as a reminder when the phrase carries an explicit
 * scheduling signal. This prevents narrative durations such as "after a week
 * of chasing it" from becoming reminders.
 */
const EXPLICIT_DATE_SIGNAL =
  /\b(today|tomorrow|tonight|next|this|on|at|by|due|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}:\d{2}|\d{1,2}\s?(?:am|pm)|in\s+\d+\s+(?:minute|hour|day|week|month|year)s?)\b/i;

/**
 * Deterministic future-date extraction. Only dates strictly in the future are
 * accepted; `forwardDate` makes bare weekday/month references resolve forward.
 */
export function parseFutureReminder(text: string, now: number = Date.now()): ReminderParse | null {
  if (!text.trim()) return null;
  const parsed = chrono.parse(text, new Date(now), { forwardDate: true });
  for (const result of parsed) {
    const date = result.start.date();
    const time = date.getTime();
    if (Number.isFinite(time) && time > now && EXPLICIT_DATE_SIGNAL.test(result.text)) {
      return { reminderAt: time, phrase: result.text };
    }
  }
  return null;
}

/** Highlights the detected time phrase inside entry text for the UI. */
export function splitReminderPhrase(content: string, phrase?: string | null): [string, string | null, string] | null {
  if (!phrase) return null;
  const index = content.toLowerCase().indexOf(phrase.toLowerCase());
  if (index === -1) return null;
  return [content.slice(0, index), phrase, content.slice(index + phrase.length)];
}
