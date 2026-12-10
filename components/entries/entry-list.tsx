'use client';

import { Sparkles } from 'lucide-react';
import { EntryCard } from './entry-card';
import { groupByDay, monthDayLabel } from '@/lib/format';
import { seedDemoData } from '@/lib/db';
import type { Entry } from '@/lib/types';

export function EmptyState({
  title = 'Nothing captured yet',
  description = 'Use the bar above or press ⌘/Ctrl + K. Everything is parsed locally — no AI, no network.',
  actionLabel = 'Load sample entries',
  onAction,
}: {
  title?: string;
  description?: string;
  actionLabel?: string | null;
  onAction?: () => void | Promise<unknown>;
}) {
  const action = onAction ?? (() => seedDemoData());
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 px-4 py-14 text-center dark:border-neutral-700">
      <Sparkles className="mb-3 h-6 w-6 text-neutral-400" strokeWidth={1.5} />
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-neutral-500 dark:text-neutral-400">{description}</p>
      {actionLabel !== null && (
        <button
          type="button"
          onClick={() => void action()}
          className="mt-4 rounded-md border border-neutral-300 px-3 py-1.5 text-xs hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function EntryList({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) return <EmptyState />;
  const groups = groupByDay(entries);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.key}>
          <div className="mb-2 flex items-center gap-3">
            <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
              {group.label === 'Today' || group.label === 'Yesterday'
                ? group.label
                : monthDayLabel(group.entries[0].createdAt)}
            </h2>
            <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
            <span className="text-[11px] tabular-nums text-neutral-400">{group.entries.length}</span>
          </div>
          <div className="space-y-2">
            {group.entries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
