'use client';

import { EntryList } from '@/components/entries/entry-list';
import { PageHeader } from '@/components/shell/page-header';
import { useEntries } from '@/lib/hooks';

export default function HomePage() {
  const entries = useEntries();
  return (
    <div>
      <PageHeader
        title="All thoughts"
        subtitle={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} · stored locally on this device`}
      />
      <EntryList entries={entries} />
    </div>
  );
}
