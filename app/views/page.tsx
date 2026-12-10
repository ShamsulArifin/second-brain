'use client';

import { Suspense } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { ViewsBrowser } from '@/components/views/views-browser';
import { useEntries } from '@/lib/hooks';

function ViewsContent() {
  const entries = useEntries();
  return (
    <div>
      <PageHeader title="Views" subtitle="The same local entries, arranged the way you think: board, calendar, table, or gallery." />
      <ViewsBrowser entries={entries} />
    </div>
  );
}

export default function ViewsPage() {
  return (
    <Suspense fallback={<p className="text-xs text-neutral-400">Loading views…</p>}>
      <ViewsContent />
    </Suspense>
  );
}
