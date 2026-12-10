'use client';

import { EntryCard } from '@/components/entries/entry-card';
import { EmptyState } from '@/components/entries/entry-list';
import { PageHeader } from '@/components/shell/page-header';
import { useEntries } from '@/lib/hooks';

export default function TasksPage() {
  const entries = useEntries();
  const tasks = entries.filter((entry) => entry.type === 'task');
  const active = tasks.filter((entry) => !entry.isCompleted);
  const completed = tasks.filter((entry) => entry.isCompleted);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        subtitle={`${active.length} active · ${completed.length} completed · detected from imperatives and [ ] checkboxes`}
      />
      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          description="Start a thought with todo, buy, call, fix, or a [ ] checkbox and it becomes a task automatically."
        />
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
              Active
            </h2>
            {active.length > 0 ? (
              active.map((entry) => <EntryCard key={entry.id} entry={entry} />)
            ) : (
              <p className="text-xs text-neutral-400">Nothing active. Nice.</p>
            )}
          </section>
          <section className="space-y-2">
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
              Completed
            </h2>
            {completed.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </section>
        </>
      )}
    </div>
  );
}
