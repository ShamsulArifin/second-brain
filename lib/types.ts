import type { EntryColor } from './colors';

export type EntryType = 'note' | 'task' | 'reminder' | 'journal';

export interface Entry {
  id: string;
  content: string;
  type: EntryType;
  createdAt: number;
  updatedAt: number;
  reminderAt?: number | null;
  isCompleted?: boolean;
  manualTags: string[];
  autoTags: string[];
  tokens: string[];
  linkedIds: string[];
  /** Web URLs extracted from the text or added by the user. */
  links?: string[];
  /** Preserves a user-chosen type when the pipeline is re-run. */
  typeOverridden?: boolean;
  /** Match of the parsed time phrase, used to highlight it in the UI. */
  reminderPhrase?: string | null;
  /** Where the entry was captured, used for journal classification. */
  source?: 'capture' | 'journal';
  /** Google Keep-style background color for the card. */
  color?: EntryColor;
  /** RRULE-like recurrence for repeating reminders (e.g. FREQ=WEEKLY;BYDAY=MO). */
  recurrenceRule?: string | null;
  isPinned?: boolean;
  archivedAt?: number | null;
  deletedAt?: number | null;
}

export interface PipelineResult {
  content: string;
  type: EntryType;
  reminderAt: number | null;
  reminderPhrase: string | null;
  recurrenceRule: string | null;
  isCompleted: boolean;
  manualTags: string[];
  autoTags: string[];
  links: string[];
  tokens: string[];
}

export interface Connection {
  entryId: string;
  score: number;
  cosine: number;
  jaccard: number;
  sharedTokens: string[];
  sharedTags: string[];
}

export interface UnlinkedMention {
  entryId: string;
  phrase: string;
}

export interface SimilarityResult {
  connections: Connection[];
  unlinkedMentions: UnlinkedMention[];
}

/** Blob payloads are base64 strings inside JSON backups. */
export interface Attachment {
  id: string;
  entryId: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
  data: Blob;
}

export interface BackupAttachment {
  id: string;
  entryId: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: number;
  data: string;
}

export interface Backup {
  format: 'second-brain';
  version: 2;
  exportedAt: number;
  entries: Entry[];
  attachments?: BackupAttachment[];
}

export interface MetaRow {
  key: string;
  value: string;
}

export interface SavedView {
  id: string;
  name: string;
  query: string;
  createdAt: number;
}
