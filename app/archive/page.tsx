'use client';

import { EntryCard } from '@/components/entries/entry-card';
import { EmptyState } from '@/components/entries/entry-list';
import { PageHeader } from '@/components/shell/page-header';
import { useArchivedEntries } from '@/lib/hooks';

export default function ArchivePage() {
  const entries = useArchivedEntries();
  return (
    <div>
      <PageHeader title="Archive" subtitle="Entries you have set aside but want to keep." />
      {entries.length === 0 ? (
        <EmptyState
          title="Nothing archived"
          description="Archive an entry from its card or inspector to keep it out of the main stream without deleting it."
          actionLabel={null}
        />
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <EntryCard key={entry.id} entry={entry} mode="archived" />
          ))}
        </div>
      )}
    </div>
  );
}
