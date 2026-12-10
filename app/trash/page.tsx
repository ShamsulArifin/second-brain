'use client';

import { Trash2 } from 'lucide-react';
import { EntryCard } from '@/components/entries/entry-card';
import { EmptyState } from '@/components/entries/entry-list';
import { PageHeader } from '@/components/shell/page-header';
import { useApp } from '@/components/app-provider';
import { emptyTrash } from '@/lib/db';
import { useTrashedEntries } from '@/lib/hooks';

export default function TrashPage() {
  const entries = useTrashedEntries();
  const { showToast } = useApp();
  return (
    <div>
      <PageHeader
        title="Trash"
        subtitle="Deleted entries stay here until you empty the trash."
        action={
          entries.length > 0 ? (
            <button
              type="button"
              className="primary-button"
              onClick={() => void emptyTrash().then(() => showToast('Trash emptied'))}
            >
              <Trash2 className="h-3.5 w-3.5" /> Empty trash
            </button>
          ) : undefined
        }
      />
      {entries.length === 0 ? (
        <EmptyState
          title="Trash is empty"
          description="Deleted entries land here first. Restore them or empty the trash when you are ready."
          actionLabel={null}
        />
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <EntryCard key={entry.id} entry={entry} mode="trash" />
          ))}
        </div>
      )}
    </div>
  );
}
