'use client';

import { Bell } from 'lucide-react';
import { EntryCard } from '@/components/entries/entry-card';
import { EmptyState } from '@/components/entries/entry-list';
import { PageHeader } from '@/components/shell/page-header';
import { useApp } from '@/components/app-provider';
import { useEntries } from '@/lib/hooks';
import type { Entry } from '@/lib/types';

function Section({ title, entries, note }: { title: string; entries: Entry[]; note?: string }) {
  if (entries.length === 0) return null;
  return (
    <section className="space-y-2">
      <div className="mb-2 flex items-center gap-3">
        <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          {title}
        </h2>
        <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
        <span className="text-[11px] tabular-nums text-neutral-400">{entries.length}</span>
      </div>
      {note && <p className="text-[11px] text-neutral-400">{note}</p>}
      {entries.map((entry) => (
        <EntryCard key={entry.id} entry={entry} />
      ))}
    </section>
  );
}

export default function RemindersPage() {
  const entries = useEntries();
  const { notificationPermission, requestNotifications, mounted } = useApp();
  const now = Date.now();
  const reminders = entries
    .filter((entry) => entry.type === 'reminder')
    .sort((a, b) => (a.reminderAt ?? Infinity) - (b.reminderAt ?? Infinity));

  const overdue = reminders.filter((entry) => !entry.isCompleted && entry.reminderAt && entry.reminderAt < now);
  const upcoming = reminders.filter((entry) => !entry.isCompleted && (!entry.reminderAt || entry.reminderAt >= now));
  const completed = reminders.filter((entry) => entry.isCompleted);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reminders"
        subtitle="Dates parsed locally with chrono-node. Sorted by when they are due."
        action={
          mounted && notificationPermission === 'default' && typeof Notification !== 'undefined' ? (
            <button type="button" className="primary-button" onClick={() => void requestNotifications()}>
              <Bell className="h-3.5 w-3.5" /> Enable alerts
            </button>
          ) : undefined
        }
      />

      {notificationPermission === 'granted' && (
        <p className="rounded-md border border-neutral-200 px-3 py-2 text-[11px] text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
          Browser alerts are on. Due reminders notify once per entry.
        </p>
      )}

      {reminders.length === 0 ? (
        <EmptyState
          title="No reminders yet"
          description="Type something like 'Pay the bill tomorrow at 5pm' and the date will be extracted locally."
        />
      ) : (
        <>
          <Section title="Overdue" entries={overdue} note="Past due but still active." />
          <Section title="Upcoming" entries={upcoming} />
          <Section title="Completed" entries={completed} />
        </>
      )}
    </div>
  );
}
