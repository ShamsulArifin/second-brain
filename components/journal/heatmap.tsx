'use client';

import { useMemo } from 'react';
import { dayKey } from '@/lib/format';
import type { Entry } from '@/lib/types';

const WEEKS = 12;

export function JournalHeatmap({ entries }: { entries: Entry[] }) {
  const days = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - (WEEKS * 7 - 1));
    start.setDate(start.getDate() - start.getDay());

    const counts = new Map<string, number>();
    for (const entry of entries) {
      if (entry.type !== 'journal') continue;
      const key = dayKey(entry.createdAt);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const result: Array<{ key: string; date: Date; count: number }> = [];
    for (let i = 0; i < WEEKS * 7; i += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      result.push({ key: dayKey(date.getTime()), date, count: counts.get(dayKey(date.getTime())) ?? 0 });
    }
    return result;
  }, [entries]);

  const shade = (count: number) => {
    if (count === 0) return 'bg-neutral-100 dark:bg-neutral-800';
    if (count === 1) return 'bg-neutral-300 dark:bg-neutral-600';
    if (count === 2) return 'bg-neutral-500 dark:bg-neutral-400';
    return 'bg-neutral-800 dark:bg-neutral-200';
  };

  return (
    <div className="surface rounded-lg p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Journal activity</h3>
        <span className="text-[10px] text-neutral-400">last 12 weeks</span>
      </div>
      <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto">
        {days.map((day) => (
          <div
            key={day.key}
            className={`h-2.5 w-2.5 rounded-[2px] ${shade(day.count)}`}
            title={`${day.date.toLocaleDateString()} · ${day.count} ${day.count === 1 ? 'entry' : 'entries'}`}
          />
        ))}
      </div>
    </div>
  );
}
