'use client';

import { useState } from 'react';
import { Archive, Bell, Check, Clock3, Download, Eye, FileText, Link2, NotebookPen, Pencil, Pin, Repeat, RotateCcw, SquareCheck, Trash2 } from 'lucide-react';
import { ENTRY_COLORS } from '@/lib/colors';
import { splitReminderPhrase } from '@/lib/dates';
import { formatDateTime, formatTime } from '@/lib/format';
import { deleteEntry, reparseEntry, restoreEntry, setArchived, snoozeReminder, toggleComplete, togglePin, trashEntry, updateEntry } from '@/lib/db';
import { useAttachments } from '@/lib/hooks';
import { linkLabel } from '@/lib/links';
import { describeRule } from '@/lib/recurrence';
import type { Attachment, Entry, EntryType } from '@/lib/types';
import { useApp } from '@/components/app-provider';
import { MarkdownContent } from './markdown-content';

const TYPE_META: Record<EntryType, { label: string; icon: typeof FileText }> = {
  note: { label: 'Note', icon: FileText },
  task: { label: 'Task', icon: SquareCheck },
  reminder: { label: 'Reminder', icon: Bell },
  journal: { label: 'Journal', icon: NotebookPen },
};

function Content({ entry }: { entry: Entry }) {
  const parts = splitReminderPhrase(entry.content, entry.reminderPhrase);
  if (!parts) return <>{entry.content}</>;
  const [before, phrase, after] = parts;
  return (
    <>
      {before}
      <mark className="rounded bg-neutral-200 px-0.5 text-neutral-900 dark:bg-neutral-700 dark:text-neutral-100">
        {phrase}
      </mark>
      {after}
    </>
  );
}

function downloadAttachment(attachment: Attachment) {
  const url = URL.createObjectURL(attachment.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function EntryCard({
  entry,
  mode = 'active',
  compact = false,
}: {
  entry: Entry;
  mode?: 'active' | 'archived' | 'trash';
  compact?: boolean;
}) {
  const { openInspector, showToast } = useApp();
  const attachments = useAttachments(entry.id);
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [draft, setDraft] = useState(entry.content);
  const meta = TYPE_META[entry.type];
  const Icon = meta.icon;
  const checkable = entry.type === 'task' || entry.type === 'reminder';

  const startEdit = () => {
    setDraft(entry.content);
    setEditing(true);
  };

  const saveEdit = async () => {
    const text = draft.trim();
    if (text && text !== entry.content) {
      await updateEntry(entry.id, { content: text });
      await reparseEntry(entry.id);
    }
    setEditing(false);
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => !editing && openInspector(entry.id)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openInspector(entry.id);
        }
      }}
      className={`group cursor-pointer rounded-lg border px-2.5 py-2.5 transition-all hover:-translate-y-px hover:shadow-sm sm:px-3 ${
        ENTRY_COLORS[entry.color ?? 'default'].card
      }`}
    >
      <div className="flex items-start gap-2.5">
        {checkable && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void toggleComplete(entry.id);
            }}
            className={`mt-0.5 shrink-0 rounded border transition-colors ${
              entry.isCompleted
                ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900'
                : 'border-neutral-300 text-transparent hover:border-neutral-500 dark:border-neutral-600'
            }`}
            title={entry.isCompleted ? 'Mark as active' : 'Mark complete'}
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </button>
        )}

        <div className="min-w-0 flex-1">
          {editing ? (
            <div onClick={(event) => event.stopPropagation()}>
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                autoFocus
                rows={Math.max(2, Math.min(8, draft.split('\n').length))}
                className="w-full resize-none rounded-md border border-neutral-300 bg-transparent p-2 text-sm outline-none dark:border-neutral-700"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    void saveEdit();
                  }
                  if (event.key === 'Escape') setEditing(false);
                }}
              />
              <div className="mt-1 flex gap-2">
                <button type="button" className="primary-button" onClick={() => void saveEdit()}>
                  Save
                </button>
                <button
                  type="button"
                  className="rounded-md px-3 py-1.5 text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`text-sm leading-6 break-words ${
                entry.isCompleted ? 'text-neutral-400 line-through dark:text-neutral-600' : 'text-neutral-800 dark:text-neutral-200'
              }`}
            >
              {preview ? <MarkdownContent content={entry.content} /> : <p className="whitespace-pre-wrap"><Content entry={entry} /></p>}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="chip gap-1">
              <Icon className="h-3 w-3" strokeWidth={1.8} />
              {meta.label}
            </span>
            {entry.reminderAt && (
              <span className="chip gap-1" title={`Reminder: ${formatDateTime(entry.reminderAt)}`}>
                <Clock3 className="h-3 w-3" strokeWidth={1.8} />
                {formatDateTime(entry.reminderAt)}
              </span>
            )}
            {entry.recurrenceRule && (
              <span className="chip gap-1" title={`Repeats: ${entry.recurrenceRule}`}>
                <Repeat className="h-3 w-3" strokeWidth={1.8} />
                {describeRule(entry.recurrenceRule)}
              </span>
            )}
            {entry.isPinned && (
              <span className="chip gap-1" title="Pinned">
                <Pin className="h-3 w-3" strokeWidth={1.8} />
                Pinned
              </span>
            )}
            {entry.manualTags.slice(0, compact ? 2 : undefined).map((tag) => (
              <span
                key={tag}
                className={`chip ${tag.startsWith('#') ? 'font-semibold' : 'font-normal'}`}
              >
                {tag}
              </span>
            ))}
            {entry.autoTags.slice(0, compact ? 2 : 4).map((tag) => (
              <span key={tag} className="chip italic opacity-60" title="Auto-detected keyword">
                {tag}
              </span>
            ))}
            {entry.linkedIds.length > 0 && (
              <span className="chip gap-1" title={`${entry.linkedIds.length} linked entries`}>
                <Link2 className="h-3 w-3" strokeWidth={1.8} />
                {entry.linkedIds.length}
              </span>
            )}
            {(entry.links ?? []).slice(0, compact ? 1 : undefined).map((link) => (
              <a
                key={link}
                href={link}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => event.stopPropagation()}
                className="chip max-w-45 gap-1 hover:underline"
                title={link}
              >
                <Link2 className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                <span className="truncate">{linkLabel(link)}</span>
              </a>
            ))}
            {attachments.slice(0, compact ? 1 : undefined).map((attachment) => (
              <button
                key={attachment.id}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  downloadAttachment(attachment);
                }}
                className="chip max-w-45 gap-1 hover:underline"
                title={`Download ${attachment.name}`}
              >
                <Download className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                <span className="truncate">{attachment.name}</span>
                <span className="shrink-0 opacity-50">{formatSize(attachment.size)}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          className={`flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 ${
            compact ? 'hidden' : ''
          }`}
        >
          {!editing && (
            <button
              type="button"
              className="icon-button h-7 w-7"
              onClick={(event) => {
                event.stopPropagation();
                startEdit();
              }}
              title="Edit entry"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          )}
          {!editing && (
            <button
              type="button"
              className="icon-button h-7 w-7"
              onClick={(event) => {
                event.stopPropagation();
                setPreview((value) => !value);
              }}
              title={preview ? 'Show raw text' : 'Show markdown preview'}
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          )}
          {mode === 'active' && (
            <>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void togglePin(entry.id);
                }}
                title={entry.isPinned ? 'Unpin' : 'Pin to top'}
              >
                <Pin className={`h-3.5 w-3.5 ${entry.isPinned ? 'fill-current' : ''}`} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void setArchived(entry.id, true).then(() => showToast('Entry archived'));
                }}
                title="Archive"
              >
                <Archive className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void trashEntry(entry.id).then(() => showToast('Moved to trash'));
                }}
                title="Move to trash"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </>
          )}
          {mode === 'archived' && (
            <>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void setArchived(entry.id, false).then(() => showToast('Entry restored'));
                }}
                title="Unarchive"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void trashEntry(entry.id).then(() => showToast('Moved to trash'));
                }}
                title="Move to trash"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </>
          )}
          {mode === 'trash' && (
            <>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void restoreEntry(entry.id).then(() => showToast('Entry restored'));
                }}
                title="Restore"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void deleteEntry(entry.id).then(() => showToast('Deleted permanently'));
                }}
                title="Delete permanently"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </>
          )}
          {entry.type === 'reminder' && !entry.isCompleted && (
            <>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void snoozeReminder(entry.id, 60 * 60 * 1000);
                }}
                title="Snooze 1 hour"
              >
                <Clock3 className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                className="icon-button h-7 w-7"
                onClick={(event) => {
                  event.stopPropagation();
                  void snoozeReminder(entry.id, 24 * 60 * 60 * 1000);
                }}
                title="Snooze 1 day"
              >
                <span className="text-[10px] font-semibold">1d</span>
              </button>
            </>
          )}
          <span className="ml-1 hidden text-[10px] tabular-nums text-neutral-400 sm:inline dark:text-neutral-600">
            {formatTime(entry.createdAt)}
          </span>
        </div>
      </div>
    </article>
  );
}
