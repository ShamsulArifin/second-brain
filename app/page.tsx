'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bookmark, Pin, X } from 'lucide-react';
import { EntryCard } from '@/components/entries/entry-card';
import { EmptyState, EntryList } from '@/components/entries/entry-list';
import { PageHeader } from '@/components/shell/page-header';
import { useApp } from '@/components/app-provider';
import { db, deleteView, saveView } from '@/lib/db';
import { dayKey } from '@/lib/format';
import { useEntries, useSavedViews } from '@/lib/hooks';
import { parseSearchQuery, searchEntries } from '@/lib/search';

function HomeContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { showToast, searchMode, setSearchMode, searchQuery, setSearchQuery } = useApp();
  const entries = useEntries();
  const views = useSavedViews();
  const attachments = useLiveQuery(() => db.attachments.toArray(), [], []);
  const [viewName, setViewName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const q = params.get('q');
    if (q !== null) {
      setSearchMode(true);
      setSearchQuery(q);
    }
  }, [params, setSearchMode, setSearchQuery]);

  useEffect(() => {
    if (!searchMode) return;
    const target = searchQuery.trim() ? `/?q=${encodeURIComponent(searchQuery)}` : '/';
    if (`${window.location.pathname}${window.location.search}` !== target) router.replace(target);
  }, [searchMode, searchQuery, router]);

  const parsed = useMemo(() => parseSearchQuery(searchQuery), [searchQuery]);
  const results = useMemo(
    () => searchEntries(entries, searchQuery, new Set(attachments.map((item) => item.entryId))),
    [entries, searchQuery, attachments],
  );
  const searching = searchMode && searchQuery.trim().length > 0;
  const pinned = entries.filter((entry) => entry.isPinned);
  const rest = entries.filter((entry) => !entry.isPinned);

  const handleSave = () => {
    const name = viewName.trim();
    if (!name || !searchQuery.trim()) return;
    void saveView(name, searchQuery).then(() => {
      setViewName('');
      setSaving(false);
      showToast('View saved');
    });
  };

  return (
    <div>
      <PageHeader
        title={searchMode ? 'Search' : 'All thoughts'}
        subtitle={
          searching
            ? `${results.length} ${results.length === 1 ? 'result' : 'results'} · local search`
            : `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} · stored locally on this device`
        }
      />

      {searchMode && (
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSaving((value) => !value)}
            disabled={!searching}
            className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:underline disabled:opacity-40"
          >
            <Bookmark className="h-3 w-3" /> Save search
          </button>
          {views.map((view) => (
            <span key={view.id} className="chip max-w-56 gap-1">
              <Link href={`/?q=${encodeURIComponent(view.query)}`} title={view.query} className="truncate hover:underline">
                {view.name}
              </Link>
              <button type="button" title={`Delete ${view.name}`} onClick={() => void deleteView(view.id)}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {searchMode && saving && (
        <div className="mb-5 flex gap-1">
          <input
            value={viewName}
            onChange={(event) => setViewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleSave();
            }}
            placeholder="View name"
            className="min-w-0 flex-1 rounded-md border border-neutral-200 bg-transparent px-2 py-1.5 text-xs outline-none dark:border-neutral-700"
          />
          <button type="button" className="primary-button" onClick={handleSave}>Save</button>
        </div>
      )}

      {searching && (
        <div className="mb-4 flex flex-wrap gap-1">
          {parsed.filters.types.map((type) => <span key={type} className="chip">type:{type}</span>)}
          {parsed.filters.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}
          {parsed.filters.pinnedOnly && <span className="chip">is:pinned</span>}
          {parsed.filters.hasLink && <span className="chip">has:link</span>}
          {parsed.filters.hasAttachment && <span className="chip">has:file</span>}
        </div>
      )}

      {searching ? (
        results.length === 0 ? (
          <EmptyState
            title="No matches"
            description="Try a shorter word, remove a modifier, or search by #tag."
            actionLabel={null}
          />
        ) : (
          <div className="space-y-2">
            {results.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )
      ) : (
        <>
          {!searchMode && (
            <section className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: 'Today', value: entries.filter((entry) => dayKey(entry.createdAt) === dayKey(Date.now())).length },
                { label: 'Open tasks', value: entries.filter((entry) => entry.type === 'task' && !entry.isCompleted).length },
                {
                  label: 'Due reminders',
                  value: entries.filter(
                    (entry) => entry.type === 'reminder' && !entry.isCompleted && entry.reminderAt && entry.reminderAt <= Date.now() + 86400000,
                  ).length,
                },
                { label: 'Pinned', value: pinned.length },
              ].map((stat) => (
                <div key={stat.label} className="surface rounded-lg px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-neutral-400">{stat.label}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums">{stat.value}</p>
                </div>
              ))}
            </section>
          )}

          {pinned.length > 0 && (
            <section className="mb-6 space-y-2">
              <div className="mb-2 flex items-center gap-2">
                <Pin className="h-3.5 w-3.5 text-neutral-500" />
                <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
                  Pinned
                </h2>
              </div>
              {pinned.map((entry) => (
                <EntryCard key={entry.id} entry={entry} />
              ))}
            </section>
          )}
          <EntryList entries={rest} />
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<p className="text-xs text-neutral-400">Loading…</p>}>
      <HomeContent />
    </Suspense>
  );
}
