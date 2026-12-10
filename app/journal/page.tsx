'use client';

import { EntryCard } from '@/components/entries/entry-card';
import { EmptyState } from '@/components/entries/entry-list';
import { JournalHeatmap } from '@/components/journal/heatmap';
import { PageHeader } from '@/components/shell/page-header';
import { groupByDay } from '@/lib/format';
import { useEntries } from '@/lib/hooks';

export default function JournalPage() {
  const entries = useEntries();
  const journals = entries
    .filter((entry) => entry.type === 'journal')
    .sort((a, b) => b.createdAt - a.createdAt);
  const groups = groupByDay(journals);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Journal"
        subtitle="Reflective, first-person entries. Anything captured here is journaled automatically."
      />
      <JournalHeatmap entries={entries} />
      {journals.length === 0 ? (
        <EmptyState
          title="No journal entries yet"
          description="Capture from this tab or write a longer first-person reflection anywhere — the pipeline will file it as a journal entry."
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.key}>
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
                {group.label}
              </h2>
              <div className="space-y-2">
                {group.entries.map((entry) => (
                  <EntryCard key={entry.id} entry={entry} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
