'use client';

import { SimilarityGraph } from '@/components/graph/similarity-graph';
import { PageHeader } from '@/components/shell/page-header';
import { useEntries } from '@/lib/hooks';

export default function GraphPage() {
  const entries = useEntries();
  return (
    <div>
      <PageHeader
        title="Connections"
        subtitle="Deterministic clusters from shared tags and TF-IDF similarity. Click a node to inspect it."
      />
      <SimilarityGraph entries={entries} />
    </div>
  );
}
