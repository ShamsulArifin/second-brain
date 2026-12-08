import type { Entry } from './types';

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (isSameDay(date, now)) return `Today, ${formatTime(timestamp)}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return `Yesterday, ${formatTime(timestamp)}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${formatTime(timestamp)}`;
}

export function formatDayLabel(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (isSameDay(date, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'long', year: 'numeric', day: 'numeric' });
}

export interface DateGroup {
  key: string;
  label: string;
  entries: Entry[];
}

/** Groups entries by calendar day, preserving the given (reverse-chronological) order. */
export function groupByDay(entries: Entry[]): DateGroup[] {
  const groups: DateGroup[] = [];
  for (const entry of entries) {
    const key = dayKey(entry.createdAt);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, label: formatDayLabel(entry.createdAt), entries: [] };
      groups.push(group);
    }
    group.entries.push(entry);
  }
  return groups;
}

/** Month label used in stream headers when the day differs from today/yesterday. */
export function monthDayLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString([], { month: 'long', day: 'numeric' });
}
