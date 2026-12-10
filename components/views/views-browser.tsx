'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, Columns3, LayoutGrid, ListFilter, Table2 } from 'lucide-react';
import { EntryCard } from '@/components/entries/entry-card';
import { useApp } from '@/components/app-provider';
import { ENTRY_COLORS } from '@/lib/colors';
import { setEntryType } from '@/lib/db';
import { dayKey, formatDateTime, formatTime } from '@/lib/format';
import type { Entry, EntryType } from '@/lib/types';

type ViewMode = 'board' | 'calendar' | 'table' | 'gallery';
const MODES: ViewMode[] = ['board', 'calendar', 'table', 'gallery'];
const TYPES: EntryType[] = ['note', 'task', 'reminder', 'journal'];

const MODE_META: Record<ViewMode, { label: string; icon: typeof Columns3 }> = {
  board: { label: 'Board', icon: Columns3 },
  calendar: { label: 'Calendar', icon: CalendarDays },
  table: { label: 'Table', icon: Table2 },
  gallery: { label: 'Gallery', icon: LayoutGrid },
};

function firstLine(entry: Entry): string {
  return entry.content.split('\n')[0].replace(/[#@][\p{L}\p{N}_-]+/gu, '').trim().slice(0, 90) || '(untitled)';
}

function BoardView({ entries }: { entries: Entry[] }) {
  const [dragging, setDragging] = useState<string | null>(null);
  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {TYPES.map((type) => {
        const items = entries.filter((entry) => entry.type === type);
        return (
          <section
            key={type}
            className="flex w-80 shrink-0 flex-col rounded-lg border border-neutral-200 bg-neutral-50/60 p-2 dark:border-neutral-800 dark:bg-neutral-900/50"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (dragging) void setEntryType(dragging, type);
              setDragging(null);
            }}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold capitalize">{type}</h3>
              <span className="text-[10px] tabular-nums text-neutral-400">{items.length}</span>
            </div>
            <div className="space-y-2">
              {items.map((entry) => (
                <div
                  key={entry.id}
                  draggable
                  onDragStart={() => setDragging(entry.id)}
                  onDragEnd={() => setDragging(null)}
                  className="cursor-grab active:cursor-grabbing"
                >
                  <EntryCard entry={entry} compact />
                </div>
              ))}
              {items.length === 0 && <p className="px-1 py-4 text-[11px] text-neutral-400">Drop entries here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function CalendarView({ entries }: { entries: Entry[] }) {
  const { openInspector } = useApp();
  const [cursor, setCursor] = useState<Date | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    setCursor(new Date());
  }, []);

  const cells = useMemo(() => {
    if (!cursor) return [];
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const offset = new Date(year, month, 1).getDay();
    const total = new Date(year, month + 1, 0).getDate();
    const result: Array<Date | null> = Array.from({ length: offset }, () => null);
    for (let day = 1; day <= total; day += 1) result.push(new Date(year, month, day));
    return result;
  }, [cursor]);

  if (!cursor) return <p className="text-xs text-neutral-400">Loading calendar…</p>;

  const eventsOn = (date: Date) =>
    entries.filter((entry) => {
      const timestamp = entry.type === 'reminder' && entry.reminderAt ? entry.reminderAt : entry.createdAt;
      return dayKey(timestamp) === dayKey(date.getTime());
    });

  const selectedDate = cells.find((date) => date && selected === dayKey(date.getTime()));
  const selectedEntries = selectedDate ? eventsOn(selectedDate) : [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <button
          type="button"
          className="w-8 rounded-md border border-neutral-200 py-1 text-xs dark:border-neutral-700"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
        >
          ←
        </button>
        <h3 className="text-center text-sm font-semibold">
          {cursor.toLocaleDateString([], { month: 'long', year: 'numeric' })}
        </h3>
        <button
          type="button"
          className="w-8 rounded-md border border-neutral-200 py-1 text-xs dark:border-neutral-700"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
        >
          →
        </button>
      </div>

      <div className="grid w-full grid-cols-7 gap-1">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label) => (
          <div key={label} className="min-w-0 pb-1 text-center text-[10px] text-neutral-400">{label}</div>
        ))}
        {cells.map((date, index) => {
          if (!date) {
            return (
              <div
                key={`empty-${index}`}
                className="min-h-20 min-w-0 rounded-md border border-dashed border-neutral-100 bg-neutral-50/40 dark:border-neutral-900 dark:bg-neutral-950/40"
              />
            );
          }
          const key = dayKey(date.getTime());
          const events = eventsOn(date);
          const isToday = key === dayKey(Date.now());
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key === selected ? null : key)}
              className={`flex min-h-20 min-w-0 flex-col items-start justify-start gap-0.5 overflow-hidden rounded-md border p-1 text-left text-[10px] ${
                key === selected
                  ? 'border-neutral-900 dark:border-neutral-100'
                  : 'border-neutral-200 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900'
              }`}
            >
              <span className={`block text-xs ${isToday ? 'font-bold' : 'text-neutral-500'}`}>{date.getDate()}</span>
              {events.slice(0, 2).map((entry) => (
                <span key={entry.id} className="flex w-full items-center gap-1 truncate">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${ENTRY_COLORS[entry.color ?? 'default'].card.split(' ')[0]}`} />
                  <span className="min-w-0 truncate">{firstLine(entry)}</span>
                </span>
              ))}
              {events.length > 2 && <span className="text-neutral-400">+{events.length - 2} more</span>}
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-neutral-500">
            {selectedDate.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
          </h3>
          {selectedEntries.length === 0 ? (
            <p className="text-xs text-neutral-400">Nothing on this day.</p>
          ) : (
            <div className="space-y-2">
              {selectedEntries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => openInspector(entry.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-neutral-200 px-2 py-1.5 text-left text-xs dark:border-neutral-800"
                >
                  <span className="truncate">{firstLine(entry)}</span>
                  <span className="shrink-0 text-[10px] text-neutral-400">{formatTime(entry.createdAt)}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function TableView({ entries }: { entries: Entry[] }) {
  const { openInspector } = useApp();
  const [sort, setSort] = useState<{ key: 'content' | 'type' | 'createdAt'; dir: 'asc' | 'desc' }>({
    key: 'createdAt',
    dir: 'desc',
  });
  const sorted = useMemo(
    () =>
      [...entries].sort((a, b) => {
        const value =
          sort.key === 'content'
            ? firstLine(a).localeCompare(firstLine(b))
            : sort.key === 'type'
              ? a.type.localeCompare(b.type)
              : a.createdAt - b.createdAt;
        return sort.dir === 'asc' ? value : -value;
      }),
    [entries, sort],
  );
  const toggleSort = (key: typeof sort.key) =>
    setSort((current) => ({ key, dir: current.key === key && current.dir === 'desc' ? 'asc' : 'desc' }));

  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-800">
      <table className="w-full min-w-140 text-left text-xs">
        <thead className="border-b border-neutral-200 text-[10px] uppercase text-neutral-400 dark:border-neutral-800">
          <tr>
            <th className="px-3 py-2"><button type="button" onClick={() => toggleSort('content')}>Name</button></th>
            <th className="px-3 py-2"><button type="button" onClick={() => toggleSort('type')}>Type</button></th>
            <th className="px-3 py-2">Tags</th>
            <th className="px-3 py-2"><button type="button" onClick={() => toggleSort('createdAt')}>When</button></th>
            <th className="px-3 py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((entry) => (
            <tr
              key={entry.id}
              onClick={() => openInspector(entry.id)}
              className="cursor-pointer border-b border-neutral-100 last:border-0 hover:bg-neutral-50 dark:border-neutral-900 dark:hover:bg-neutral-900"
            >
              <td className="max-w-64 truncate px-3 py-2 font-medium">{firstLine(entry)}</td>
              <td className="px-3 py-2 capitalize text-neutral-500">{entry.type}</td>
              <td className="max-w-48 truncate px-3 py-2 text-neutral-500">{entry.manualTags.join(' ')}</td>
              <td className="px-3 py-2 text-neutral-500">{formatDateTime(entry.createdAt)}</td>
              <td className="px-3 py-2 text-neutral-500">
                {entry.isCompleted ? 'Completed' : entry.isPinned ? 'Pinned' : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GalleryView({ entries }: { entries: Entry[] }) {
  const { openInspector } = useApp();
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry) => (
        <button
          key={entry.id}
          type="button"
          onClick={() => openInspector(entry.id)}
          className={`min-h-32 rounded-lg border p-3 text-left transition-shadow hover:shadow-md ${ENTRY_COLORS[entry.color ?? 'default'].card}`}
        >
          <p className="line-clamp-3 text-sm font-medium leading-6">{firstLine(entry)}</p>
          <div className="mt-3 flex flex-wrap gap-1">
            <span className="chip capitalize">{entry.type}</span>
            {entry.manualTags.slice(0, 2).map((tag) => (
              <span key={tag} className="chip">{tag}</span>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-neutral-500">{formatDateTime(entry.createdAt)}</p>
        </button>
      ))}
    </div>
  );
}

export function ViewsBrowser({ entries }: { entries: Entry[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const requested = params.get('view') as ViewMode | null;
  const mode: ViewMode = requested && MODES.includes(requested) ? requested : 'board';

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-2 dark:border-neutral-800">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {MODES.map((key) => {
          const { label, icon: Icon } = MODE_META[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => router.replace(`/views?view=${key}`)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs ${
                mode === key
                  ? 'is-selected'
                  : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          );
        })}
        </div>
        <span className="hidden shrink-0 text-[10px] text-neutral-400 sm:inline">
          <ListFilter className="mr-1 inline h-3 w-3" />{entries.length}
        </span>
      </div>

      {mode === 'board' && <BoardView entries={entries} />}
      {mode === 'calendar' && <CalendarView entries={entries} />}
      {mode === 'table' && <TableView entries={entries} />}
      {mode === 'gallery' && <GalleryView entries={entries} />}
    </div>
  );
}
