'use client';

import { useMemo, useRef, useState } from 'react';
import { Archive, Download, Eye, Link2, Paperclip, Pin, Plus, Repeat, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { AttachmentPreview } from '@/components/entries/attachment-preview';
import { downloadAttachment, formatSize } from '@/lib/attachments';
import { COLOR_KEYS, ENTRY_COLORS, type EntryColor } from '@/lib/colors';
import { addAttachments, deleteAttachment, deleteEntry, restoreEntry, setArchived, setEntryType, toggleLink, togglePin, trashEntry, updateEntry } from '@/lib/db';
import { formatDateTime, formatTime } from '@/lib/format';
import { useAttachments, useEntries, useEntry } from '@/lib/hooks';
import { isProbablyUrl, linkLabel, normalizeUrl } from '@/lib/links';
import { describeRule } from '@/lib/recurrence';
import { computeSimilarity } from '@/lib/similarity';
import type { Attachment, EntryType } from '@/lib/types';

const TYPES: EntryType[] = ['note', 'task', 'reminder', 'journal'];

function toDateTimeLocal(timestamp: number): string {
  const date = new Date(timestamp - new Date(timestamp).getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

export function InspectorDrawer() {
  const { selectedId, openInspector, closeInspector, showToast } = useApp();
  const entry = useEntry(selectedId);
  const entries = useEntries();
  const [tagDraft, setTagDraft] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [linkQuery, setLinkQuery] = useState('');
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const attachments = useAttachments(selectedId);

  const similarity = useMemo(
    () => (entry ? computeSimilarity(entry, entries) : null),
    [entry, entries],
  );

  if (!selectedId || !entry) return null;

  const byId = new Map(entries.map((item) => [item.id, item]));
  const linkResults = entries
    .filter((item) => item.id !== entry.id)
    .filter((item) => item.content.toLowerCase().includes(linkQuery.toLowerCase()) || item.manualTags.some((tag) => tag.toLowerCase().includes(linkQuery.toLowerCase())))
    .slice(0, 30);

  const addTag = () => {
    const raw = tagDraft.trim().replace(/^[#@]+/, '');
    if (!raw) return;
    const value = `#${raw}`;
    if (!entry.manualTags.some((tag) => tag.toLowerCase() === value.toLowerCase())) {
      void updateEntry(entry.id, { manualTags: [...entry.manualTags, value] });
    }
    setTagDraft('');
  };

  return (
    <>
      <button
        className="overlay-backdrop fixed inset-0 z-40 cursor-default bg-black/20 dark:bg-black/50"
        onClick={closeInspector}
        aria-label="Close inspector"
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-neutral-200 bg-white shadow-xl sm:max-w-md dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4" strokeWidth={1.7} />
            <h2 className="text-sm font-semibold">Inspector</h2>
          </div>
          <button type="button" onClick={closeInspector} className="icon-button" title="Close (Esc)">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Entry</h3>
            <p className="text-sm leading-6 whitespace-pre-wrap break-words">{entry.content}</p>
            <p className="mt-2 text-[11px] text-neutral-400">
              Created {formatDateTime(entry.createdAt)} · Updated {formatDateTime(entry.updatedAt)}
            </p>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Type override</h3>
            <div className="flex flex-wrap gap-1">
              {TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => void setEntryType(entry.id, type)}
                  className={`rounded-md border px-2 py-1 text-xs capitalize transition-colors ${
                    entry.type === type ? 'is-selected' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Background</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {COLOR_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  title={ENTRY_COLORS[key].label}
                  aria-label={`Background ${ENTRY_COLORS[key].label}`}
                  onClick={() => void updateEntry(entry.id, { color: key as EntryColor })}
                  className={`color-swatch h-7 w-7 rounded-md border transition-transform hover:scale-110 ${
                    (entry.color ?? 'default') === key ? 'is-swatch-selected scale-110' : ''
                  }`}
                  style={{ '--swatch': ENTRY_COLORS[key].swatch, borderColor: '#a3a3a3' } as React.CSSProperties}
                />
              ))}
              <span className="ml-1 text-[10px] text-neutral-400">{ENTRY_COLORS[entry.color ?? 'default'].label}</span>
            </div>
          </section>

          {entry.type === 'reminder' && (
            <section>
              <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Reminder time</h3>
              <div className="flex items-center gap-2">
                <input
                  type="datetime-local"
                  value={entry.reminderAt ? toDateTimeLocal(entry.reminderAt) : ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    void updateEntry(entry.id, {
                      reminderAt: value ? new Date(value).getTime() : null,
                      type: 'reminder',
                    });
                  }}
                  className="w-full rounded-md border border-neutral-200 bg-transparent px-2 py-1.5 text-xs outline-none dark:border-neutral-700"
                />
                {entry.reminderAt && (
                  <button
                    type="button"
                    className="icon-button"
                    title="Clear reminder"
                    onClick={() => void updateEntry(entry.id, { reminderAt: null })}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </section>
          )}

          {entry.type === 'reminder' && (
            <section>
              <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Recurrence</h3>
              <div className="flex flex-wrap gap-1">
                {[
                  { label: 'Never', rule: null },
                  { label: 'Daily', rule: 'FREQ=DAILY;INTERVAL=1' },
                  { label: 'Weekdays', rule: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE,TH,FR' },
                  { label: 'Weekly', rule: 'FREQ=WEEKLY;INTERVAL=1' },
                  { label: 'Monthly', rule: 'FREQ=MONTHLY;INTERVAL=1' },
                  { label: 'Yearly', rule: 'FREQ=YEARLY;INTERVAL=1' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => void updateEntry(entry.id, { recurrenceRule: preset.rule })}
                    className={`rounded-md border px-2 py-1 text-[11px] ${
                      (entry.recurrenceRule ?? null) === preset.rule
                        ? 'is-selected'
                        : 'border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {entry.recurrenceRule && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-neutral-500">
                  <Repeat className="h-3 w-3" /> {describeRule(entry.recurrenceRule)} · completing advances the due date
                </p>
              )}
            </section>
          )}

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Manual tags</h3>
            <div className="flex flex-wrap gap-1">
              {entry.manualTags.map((tag) => (
                <span key={tag} className="chip gap-1">
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      void updateEntry(entry.id, { manualTags: entry.manualTags.filter((value) => value !== tag) })
                    }
                    title={`Remove ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {entry.manualTags.length === 0 && <span className="text-xs text-neutral-400">None</span>}
            </div>
            <div className="mt-2 flex gap-1">
              <input
                value={tagDraft}
                onChange={(event) => setTagDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Add #tag or @person"
                className="min-w-0 flex-1 rounded-md border border-neutral-200 bg-transparent px-2 py-1.5 text-xs outline-none dark:border-neutral-700"
              />
              <button type="button" onClick={addTag} className="icon-button" title="Add tag">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Links</h3>
            <div className="flex flex-wrap gap-1">
              {(entry.links ?? []).map((link) => (
                <span key={link} className="chip max-w-full gap-1">
                  <a href={link} target="_blank" rel="noreferrer" className="truncate hover:underline" title={link}>
                    {linkLabel(link)}
                  </a>
                  <button
                    type="button"
                    title={`Remove ${link}`}
                    onClick={() => void updateEntry(entry.id, { links: (entry.links ?? []).filter((value) => value !== link) })}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {(entry.links ?? []).length === 0 && <span className="text-xs text-neutral-400">None</span>}
            </div>
            <div className="mt-2 flex gap-1">
              <input
                value={urlDraft}
                onChange={(event) => setUrlDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  const url = normalizeUrl(urlDraft);
                  if (!isProbablyUrl(url)) {
                    showToast('Enter a valid URL');
                    return;
                  }
                  void updateEntry(entry.id, { links: [...new Set([...(entry.links ?? []), url])] });
                  setUrlDraft('');
                }}
                placeholder="Add https://example.com"
                className="min-w-0 flex-1 rounded-md border border-neutral-200 bg-transparent px-2 py-1.5 text-xs outline-none dark:border-neutral-700"
              />
              <button
                type="button"
                className="icon-button"
                title="Add link"
                onClick={() => {
                  const url = normalizeUrl(urlDraft);
                  if (!isProbablyUrl(url)) {
                    showToast('Enter a valid URL');
                    return;
                  }
                  void updateEntry(entry.id, { links: [...new Set([...(entry.links ?? []), url])] });
                  setUrlDraft('');
                }}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Attachments</h3>
            <div className="space-y-1">
              {attachments.map((attachment) => (
                <div key={attachment.id} className="flex items-center gap-1 rounded-md border border-neutral-200 p-1.5 dark:border-neutral-800">
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(attachment)}
                    className="flex min-w-0 flex-1 items-center gap-1 text-left text-xs hover:underline"
                    title={`Preview ${attachment.name}`}
                  >
                    <Eye className="h-3 w-3 shrink-0" />
                    <span className="truncate">{attachment.name}</span>
                    <span className="shrink-0 text-[10px] text-neutral-400">{formatSize(attachment.size)}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-button h-6 w-6 shrink-0"
                    title={`Download ${attachment.name}`}
                    onClick={() => downloadAttachment(attachment)}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="icon-button h-6 w-6 shrink-0"
                    title="Remove attachment"
                    onClick={() => void deleteAttachment(attachment.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {attachments.length === 0 && <p className="text-xs text-neutral-400">No files attached.</p>}
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                const selected = Array.from(event.target.files ?? []);
                if (selected.length > 0) {
                  void addAttachments(entry.id, selected).then(() => showToast(`Attached ${selected.length} file(s)`));
                }
                event.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-2 inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-[11px] hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              <Paperclip className="h-3 w-3" /> Attach files
            </button>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">
              Auto-detected keywords
            </h3>
            <div className="flex flex-wrap gap-1">
              {entry.autoTags.length > 0 ? (
                entry.autoTags.map((tag) => (
                  <span key={tag} className="chip italic opacity-70">
                    {tag}
                  </span>
                ))
              ) : (
                <span className="text-xs text-neutral-400">None detected</span>
              )}
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">
                Connected entries
              </h3>
              <span className="text-[10px] text-neutral-400">TF-IDF + Jaccard</span>
            </div>
            {similarity && similarity.connections.length > 0 ? (
              <div className="space-y-2">
                {similarity.connections.map((connection) => {
                  const connected = byId.get(connection.entryId);
                  if (!connected) return null;
                  return (
                    <button
                      key={connection.entryId}
                      type="button"
                      onClick={() => openInspector(connection.entryId)}
                      className="w-full rounded-md border border-neutral-200 p-2 text-left hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900"
                      title="Open entry"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="line-clamp-2 text-xs text-neutral-700 dark:text-neutral-300">
                          {connected.content}
                        </span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums">
                          {Math.round(connection.score * 100)}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 w-full rounded-full bg-neutral-100 dark:bg-neutral-800">
                        <div
                          className="h-1 rounded-full bg-neutral-500 dark:bg-neutral-400"
                          style={{ width: `${Math.round(connection.score * 100)}%` }}
                        />
                      </div>
                      {(connection.sharedTokens.length > 0 || connection.sharedTags.length > 0) && (
                        <p className="mt-1.5 text-[10px] text-neutral-400">
                          Shared: {[...connection.sharedTags, ...connection.sharedTokens].slice(0, 5).join(', ')}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-neutral-400">No entries above the 22% threshold.</p>
            )}
          </section>

          {similarity && similarity.unlinkedMentions.length > 0 && (
            <section>
              <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">
                Unlinked mentions
              </h3>
              <div className="space-y-2">
                {similarity.unlinkedMentions.map((mention) => {
                  const target = byId.get(mention.entryId);
                  if (!target) return null;
                  return (
                    <div
                      key={mention.entryId}
                      className="flex items-center justify-between gap-2 rounded-md border border-dashed border-neutral-300 p-2 dark:border-neutral-700"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs">“{mention.phrase}”</p>
                        <p className="truncate text-[10px] text-neutral-400">{target.content}</p>
                      </div>
                      <button
                        type="button"
                        className="primary-button shrink-0"
                        onClick={() => void toggleLink(entry.id, mention.entryId)}
                      >
                        Link
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Link picker</h3>
            <div className="mb-2 flex items-center gap-2 rounded-md border border-neutral-200 px-2 dark:border-neutral-700">
              <Search className="h-3.5 w-3.5 text-neutral-400" />
              <input
                value={linkQuery}
                onChange={(event) => setLinkQuery(event.target.value)}
                placeholder="Find an entry to link…"
                className="w-full bg-transparent py-1.5 text-xs outline-none"
              />
            </div>
            <div className="space-y-1">
              {linkResults.map((item) => {
                const linked = entry.linkedIds.includes(item.id);
                return (
                  <div key={item.id} className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-neutral-50 dark:hover:bg-neutral-900">
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left text-xs text-neutral-600 dark:text-neutral-300"
                      onClick={() => openInspector(item.id)}
                    >
                      {item.content}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleLink(entry.id, item.id)}
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] ${
                        linked ? 'is-selected' : 'border-neutral-200 dark:border-neutral-700'
                      }`}
                    >
                      {linked ? 'Linked' : 'Link'}
                    </button>
                  </div>
                );
              })}
              {entry.linkedIds.length > 0 && (
                <p className="pt-1 text-[10px] text-neutral-400">
                  {entry.linkedIds.length} explicit link{entry.linkedIds.length > 1 ? 's' : ''}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-neutral-200 px-4 py-3 dark:border-neutral-800">
          <div className="flex items-center gap-1">
            {!entry.deletedAt && (
              <button
                type="button"
                title={entry.isPinned ? 'Unpin' : 'Pin to top'}
                onClick={() => void togglePin(entry.id)}
                className="icon-button h-7 w-7"
              >
                <Pin className={`h-3.5 w-3.5 ${entry.isPinned ? 'fill-current' : ''}`} />
              </button>
            )}
            {entry.deletedAt ? (
              <>
                <button
                  type="button"
                  title="Restore"
                  onClick={() => void restoreEntry(entry.id).then(() => showToast('Entry restored'))}
                  className="icon-button h-7 w-7"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete permanently"
                  onClick={() => {
                    void deleteEntry(entry.id).then(() => {
                      closeInspector();
                      showToast('Deleted permanently');
                    });
                  }}
                  className="icon-button h-7 w-7 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  title={entry.archivedAt ? 'Unarchive' : 'Archive'}
                  onClick={() =>
                    void setArchived(entry.id, !entry.archivedAt).then(() =>
                      showToast(entry.archivedAt ? 'Entry restored' : 'Entry archived'),
                    )
                  }
                  className="icon-button h-7 w-7"
                >
                  {entry.archivedAt ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  title="Move to trash"
                  onClick={() =>
                    void trashEntry(entry.id).then(() => {
                      closeInspector();
                      showToast('Moved to trash');
                    })
                  }
                  className="icon-button h-7 w-7 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
          <span className="text-[10px] text-neutral-400">Last edit {formatTime(entry.updatedAt)}</span>
        </div>
      </aside>
      {previewAttachment && (
        <AttachmentPreview attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} />
      )}
    </>
  );
}
