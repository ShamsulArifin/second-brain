import Dexie, { type EntityTable } from 'dexie';
import { extractUrls, normalizeUrl } from './links';
import { nextOccurrence } from './recurrence';
import { runPipeline, type PipelineOptions } from './pipeline';
import { tokensFor } from './tokenizer';
import type { Attachment, Backup, BackupAttachment, Entry, EntryType, MetaRow, SavedView } from './types';

class SecondBrainDB extends Dexie {
  entries!: EntityTable<Entry, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;
  attachments!: EntityTable<Attachment, 'id'>;
  views!: EntityTable<SavedView, 'id'>;

  constructor() {
    super('second-brain');
    this.version(1).stores({
      entries: 'id, createdAt, updatedAt, type, reminderAt, isCompleted',
      meta: 'key',
    });
    this.version(2).stores({
      attachments: 'id, entryId, createdAt',
    });
    this.version(3).stores({
      entries: 'id, createdAt, updatedAt, type, reminderAt, isCompleted, deletedAt, archivedAt',
      views: 'id, createdAt',
    });
  }
}

export const db = new SecondBrainDB();

/** Active entries only: archived and trashed items live in their own views. */
export async function getAllEntries(): Promise<Entry[]> {
  const entries = await db.entries.orderBy('createdAt').reverse().toArray();
  return entries.filter((entry) => !entry.deletedAt && !entry.archivedAt);
}

export async function getArchivedEntries(): Promise<Entry[]> {
  const entries = await db.entries.orderBy('updatedAt').reverse().toArray();
  return entries.filter((entry) => entry.archivedAt && !entry.deletedAt);
}

export async function getTrashedEntries(): Promise<Entry[]> {
  const entries = await db.entries.orderBy('updatedAt').reverse().toArray();
  return entries.filter((entry) => entry.deletedAt);
}

import type { EntryColor } from './colors';

export interface CreateOptions extends PipelineOptions {
  links?: string[];
  color?: EntryColor;
}

export async function createEntry(raw: string, options: CreateOptions = {}): Promise<Entry> {
  const result = runPipeline(raw, options);
  const now = Date.now();
  const entry: Entry = {
    id: crypto.randomUUID(),
    content: result.content,
    type: result.type,
    createdAt: now,
    updatedAt: now,
    reminderAt: result.reminderAt,
    reminderPhrase: result.reminderPhrase,
    recurrenceRule: result.recurrenceRule,
    isCompleted: result.isCompleted,
    isPinned: false,
    archivedAt: null,
    deletedAt: null,
    manualTags: result.manualTags,
    autoTags: result.autoTags,
    links: [...new Set([...result.links, ...(options.links ?? []).map(normalizeUrl)])],
    tokens: result.tokens,
    linkedIds: [],
    typeOverridden: false,
    source: options.source ?? 'capture',
    color: options.color ?? 'default',
  };
  await db.entries.add(entry);
  return entry;
}

export async function updateEntry(id: string, patch: Partial<Entry>): Promise<void> {
  const existing = await db.entries.get(id);
  if (!existing) return;
  const next: Entry = { ...existing, ...patch, id, updatedAt: Date.now() };
  next.tokens = tokensFor(next.content, next.manualTags, next.autoTags);
  next.links = patch.links
    ? [...new Set(patch.links.map(normalizeUrl))]
    : [...new Set([...(next.links ?? []), ...extractUrls(next.content)])];
  await db.entries.put(next);
}

export async function setEntryType(id: string, type: EntryType): Promise<void> {
  await db.entries.update(id, { type, typeOverridden: true, updatedAt: Date.now() });
}

/** Re-runs the deterministic pipeline, preserving user overrides and completion state. */
export async function reparseEntry(id: string): Promise<void> {
  const existing = await db.entries.get(id);
  if (!existing) return;
  const result = runPipeline(existing.content, {
    source: existing.source,
    existingType: existing.type,
    typeOverridden: existing.typeOverridden,
  });
  const manualTags = [...new Set([...existing.manualTags, ...result.manualTags])];
  const links = [...new Set([...(existing.links ?? []), ...result.links])];
  await db.entries.update(id, {
    type: result.type,
    reminderAt: result.reminderAt,
    reminderPhrase: result.reminderPhrase,
    recurrenceRule: result.recurrenceRule,
    isCompleted: existing.isCompleted || result.isCompleted,
    manualTags,
    autoTags: result.autoTags,
    links,
    tokens: tokensFor(existing.content, manualTags, result.autoTags),
    updatedAt: Date.now(),
  });
}

export async function toggleComplete(id: string): Promise<void> {
  const existing = await db.entries.get(id);
  if (!existing) return;

  if (!existing.isCompleted && existing.type === 'reminder' && existing.recurrenceRule) {
    const next = nextOccurrence(existing.recurrenceRule, existing.reminderAt ?? Date.now()) ?? Date.now() + 86400000;
    await db.entries.update(id, { reminderAt: next, isCompleted: false, updatedAt: Date.now() });
    return;
  }

  await db.entries.update(id, { isCompleted: !existing.isCompleted, updatedAt: Date.now() });
}

export async function togglePin(id: string): Promise<void> {
  const existing = await db.entries.get(id);
  if (!existing) return;
  await db.entries.update(id, { isPinned: !existing.isPinned, updatedAt: Date.now() });
}

export async function setArchived(id: string, archived: boolean): Promise<void> {
  await db.entries.update(id, {
    archivedAt: archived ? Date.now() : null,
    isPinned: archived ? false : undefined,
    updatedAt: Date.now(),
  });
}

export async function trashEntry(id: string): Promise<void> {
  await db.entries.update(id, { deletedAt: Date.now(), isPinned: false, updatedAt: Date.now() });
}

export async function restoreEntry(id: string): Promise<void> {
  await db.entries.update(id, { deletedAt: null, updatedAt: Date.now() });
}

export async function emptyTrash(): Promise<void> {
  const trashed = await getTrashedEntries();
  const ids = trashed.map((entry) => entry.id);
  await db.transaction('rw', db.entries, db.attachments, async () => {
    await db.entries.bulkDelete(ids);
    await db.attachments.where('entryId').anyOf(ids).delete();
  });
}

export async function getSavedViews(): Promise<SavedView[]> {
  return db.views.orderBy('createdAt').reverse().toArray();
}

export async function saveView(name: string, query: string): Promise<SavedView> {
  const view: SavedView = { id: crypto.randomUUID(), name, query, createdAt: Date.now() };
  await db.views.add(view);
  return view;
}

export async function deleteView(id: string): Promise<void> {
  await db.views.delete(id);
}

export async function snoozeReminder(id: string, deltaMs: number): Promise<void> {
  const existing = await db.entries.get(id);
  if (!existing) return;
  const base = existing.reminderAt && existing.reminderAt > Date.now() ? existing.reminderAt : Date.now();
  await db.entries.update(id, { reminderAt: base + deltaMs, isCompleted: false, updatedAt: Date.now() });
}

export async function toggleLink(a: string, b: string): Promise<void> {
  if (a === b) return;
  const [first, second] = await Promise.all([db.entries.get(a), db.entries.get(b)]);
  if (!first || !second) return;

  const firstLinked = first.linkedIds.includes(b);
  await Promise.all([
    db.entries.update(a, {
      linkedIds: firstLinked ? first.linkedIds.filter((id) => id !== b) : [...first.linkedIds, b],
      updatedAt: Date.now(),
    }),
    db.entries.update(b, {
      linkedIds: second.linkedIds.includes(a)
        ? second.linkedIds.filter((id) => id !== a)
        : [...second.linkedIds, a],
      updatedAt: Date.now(),
    }),
  ]);
}

export async function deleteEntry(id: string): Promise<void> {
  const entry = await db.entries.get(id);
  if (!entry) return;
  await db.transaction('rw', db.entries, db.attachments, async () => {
    await db.entries.delete(id);
    await db.attachments.where('entryId').equals(id).delete();
    for (const otherId of entry.linkedIds) {
      const other = await db.entries.get(otherId);
      if (other) {
        await db.entries.update(otherId, { linkedIds: other.linkedIds.filter((linked) => linked !== id) });
      }
    }
  });
}

export async function addAttachments(entryId: string, files: File[]): Promise<Attachment[]> {
  const attachments: Attachment[] = files.map((file) => ({
    id: crypto.randomUUID(),
    entryId,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    createdAt: Date.now(),
    data: file,
  }));
  if (attachments.length > 0) await db.attachments.bulkAdd(attachments);
  return attachments;
}

export async function getAttachments(entryId: string): Promise<Attachment[]> {
  return db.attachments.where('entryId').equals(entryId).toArray();
}

export async function deleteAttachment(id: string): Promise<void> {
  await db.attachments.delete(id);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(data: string, mimeType: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

export async function exportData(): Promise<Backup> {
  const entries = await getAllEntries();
  const stored = await db.attachments.toArray();
  const attachments: BackupAttachment[] = [];
  for (const item of stored) {
    attachments.push({ ...item, data: await blobToBase64(item.data) });
  }
  return { format: 'second-brain', version: 2, exportedAt: Date.now(), entries, attachments };
}

export async function importData(raw: string, mode: 'merge' | 'replace' = 'merge'): Promise<number> {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup file');
  const backup = parsed as Partial<Backup>;
  if (backup.format !== 'second-brain' || !Array.isArray(backup.entries)) {
    throw new Error('Unrecognized backup format');
  }
  const entries = backup.entries.filter(
    (entry): entry is Entry =>
      typeof entry?.id === 'string' &&
      typeof entry?.content === 'string' &&
      typeof entry?.createdAt === 'number' &&
      Array.isArray(entry?.tokens),
  );
  const attachments: Attachment[] = (backup.attachments ?? []).flatMap((item) => {
    if (!item || typeof item.id !== 'string' || typeof item.entryId !== 'string' || typeof item.data !== 'string') {
      return [];
    }
    return [{
      id: item.id,
      entryId: item.entryId,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size,
      createdAt: item.createdAt,
      data: base64ToBlob(item.data, item.mimeType),
    }];
  });

  await db.transaction('rw', db.entries, db.attachments, async () => {
    if (mode === 'replace') {
      await db.entries.clear();
      await db.attachments.clear();
    }
    await db.entries.bulkPut(entries);
    await db.attachments.bulkPut(attachments);
  });
  return entries.length;
}

export async function getMeta(key: string): Promise<string | null> {
  const row = await db.meta.get(key);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}

const DEMO_ENTRIES: Array<{ text: string; ageMs: number; source?: Entry['source'] }> = [
  { text: 'Sketching a new shader compile pipeline for the renderer #graphics', ageMs: 86400000 * 3 },
  { text: 'The shader compile step still takes 4 seconds. Need to cache compiled artifacts between runs #graphics', ageMs: 86400000 * 2 },
  { text: 'Call mom this weekend @family', ageMs: 86400000 * 2 },
  { text: 'todo fix the shader compile error in the offline build #graphics', ageMs: 86400000 },
  { text: 'Today I felt like the renderer work finally clicked. I realized that caching artifacts between runs removes most of the stall, and I felt relieved after a week of chasing it.', ageMs: 86400000, source: 'journal' },
  { text: 'Pay internet bill tomorrow at 5pm', ageMs: 3600000 },
  { text: 'Team standup every weekday at 9am', ageMs: 900000 },
  { text: 'Idea: a deterministic similarity engine should never call an external API. TF-IDF plus tag overlap is enough for related thoughts.', ageMs: 1800000 },
];

/** Optional sample data so a fresh install is immediately explorable. */
export async function seedDemoData(): Promise<number> {
  const count = await db.entries.count();
  if (count > 0) return 0;
  const now = Date.now();
  const entries: Entry[] = [];
  for (const demo of DEMO_ENTRIES) {
    const result = runPipeline(demo.text, { now, source: demo.source });
    const createdAt = now - demo.ageMs;
    entries.push({
      id: crypto.randomUUID(),
      content: result.content,
      type: result.type,
      createdAt,
      updatedAt: createdAt,
      reminderAt: result.reminderAt,
      reminderPhrase: result.reminderPhrase,
      recurrenceRule: result.recurrenceRule,
      isCompleted: result.isCompleted,
      isPinned: false,
      archivedAt: null,
      deletedAt: null,
      manualTags: result.manualTags,
      autoTags: result.autoTags,
      links: result.links,
      tokens: result.tokens,
      linkedIds: [],
      source: demo.source ?? 'capture',
    });
  }
  await db.entries.bulkAdd(entries);
  return entries.length;
}
