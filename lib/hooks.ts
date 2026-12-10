'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getArchivedEntries, getAllEntries, getAttachments, getSavedViews, getTrashedEntries } from './db';
import type { Attachment, Entry, SavedView } from './types';

export function useEntries(): Entry[] {
  const entries = useLiveQuery(() => getAllEntries(), [], []);
  return entries;
}

export function useEntry(id: string | null): Entry | undefined {
  const entry = useLiveQuery<Entry | undefined, undefined>(
    () => (id ? db.entries.get(id) : Promise.resolve(undefined)),
    [id],
    undefined,
  );
  return entry;
}

const FIRED_KEY = 'second-brain-fired-reminders';

function readFired(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set<string>();
  }
}

export function useArchivedEntries(): Entry[] {
  const entries = useLiveQuery(() => getArchivedEntries(), [], []);
  return entries;
}

export function useTrashedEntries(): Entry[] {
  const entries = useLiveQuery(() => getTrashedEntries(), [], []);
  return entries;
}

export function useSavedViews(): SavedView[] {
  const views = useLiveQuery(() => getSavedViews(), [], []);
  return views;
}

export function useAttachments(entryId: string | null): Attachment[] {
  const attachments = useLiveQuery<Attachment[], Attachment[]>(
    () => (entryId ? getAttachments(entryId) : Promise.resolve([])),
    [entryId],
    [],
  );
  return attachments;
}

export function useNotifications(entries: Entry[]) {
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if (typeof Notification !== 'undefined') setPermission(Notification.permission);
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setPermission(result);
  }, []);

  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const check = () => {
      const now = Date.now();
      const fired = readFired();
      let changed = false;
      for (const entry of entries) {
        if (entry.type !== 'reminder' || entry.isCompleted || !entry.reminderAt) continue;
        if (entry.reminderAt > now) continue;
        const key = `${entry.id}-${entry.reminderAt}`;
        if (fired.has(key)) continue;
        const notification = new Notification('Second Brain reminder', {
          body: entry.content.slice(0, 180),
          tag: `second-brain-${entry.id}`,
        });
        notification.onclick = () => window.focus();
        fired.add(key);
        changed = true;
      }
      if (changed) window.localStorage.setItem(FIRED_KEY, JSON.stringify([...fired]));
    };

    check();
    const timer = window.setInterval(check, 60_000);
    return () => window.clearInterval(timer);
  }, [entries]);

  return { permission, requestPermission };
}
