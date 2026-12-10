'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { CornerDownLeft, Hash, Link2, Palette, Paperclip, Plus, Search, X } from 'lucide-react';
import { COLOR_KEYS, ENTRY_COLORS, type EntryColor } from '@/lib/colors';
import { addAttachments, createEntry } from '@/lib/db';
import { isProbablyUrl, normalizeUrl } from '@/lib/links';
import { runPipeline } from '@/lib/pipeline';
import type { EntryType } from '@/lib/types';
import { useApp } from '@/components/app-provider';

const TYPE_LABEL: Record<EntryType, string> = {
  note: 'Note',
  task: 'Task',
  reminder: 'Reminder',
  journal: 'Journal',
};

type Panel = 'tags' | 'links' | 'files' | 'colors' | null;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function QuickCapture() {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [links, setLinks] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [color, setColor] = useState<EntryColor>('default');
  const [panel, setPanel] = useState<Panel>(null);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { showToast, searchMode, setSearchMode, searchQuery, setSearchQuery } = useApp();

  const combined = useMemo(() => [value.trim(), ...tags].filter(Boolean).join(' '), [value, tags]);
  const preview = useMemo(
    () => (combined ? runPipeline(combined, { source: pathname === '/journal' ? 'journal' : 'capture' }) : null),
    [combined, pathname],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable === true;
      const slashShortcut = event.key === '/' && !isEditable && !event.metaKey && !event.ctrlKey;
      const commandShortcut = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey);
      if (slashShortcut || commandShortcut) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 140)}px`;
  }, [value, searchMode, searchQuery]);

  const addTag = () => {
    const clean = draft.trim().replace(/^[#@]+/, '').replace(/\s+/g, '-');
    if (!clean) return;
    const tag = draft.trim().startsWith('@') ? `@${clean}` : `#${clean}`;
    if (!tags.some((item) => item.toLowerCase() === tag.toLowerCase())) setTags([...tags, tag]);
    setDraft('');
  };

  const addLink = () => {
    const url = normalizeUrl(draft);
    if (!isProbablyUrl(url)) {
      showToast('Enter a valid URL, e.g. example.com/article');
      return;
    }
    if (!links.includes(url)) setLinks([...links, url]);
    setDraft('');
  };

  const togglePanel = (next: Exclude<Panel, null>) => {
    setPanel((current) => (current === next ? null : next));
    setDraft('');
  };

  const enterSearch = () => {
    setPanel(null);
    setSearchMode(true);
    if (pathname !== '/') router.push('/');
  };

  const exitSearch = () => {
    setSearchMode(false);
    setSearchQuery('');
  };

  const submit = async () => {
    if (!combined.trim()) return;
    const entry = await createEntry(combined, {
      source: pathname === '/journal' ? 'journal' : 'capture',
      links,
      color,
    });
    if (files.length > 0) await addAttachments(entry.id, files);
    setValue('');
    setTags([]);
    setLinks([]);
    setFiles([]);
    setColor('default');
    setPanel(null);
    setDraft('');
    showToast(`Captured as ${TYPE_LABEL[runPipeline(combined).type].toLowerCase()}`);
    inputRef.current?.focus();
  };

  const panelConfig =
    panel === 'tags'
      ? { placeholder: 'tag name or @person', action: addTag, icon: Hash }
      : panel === 'links'
        ? { placeholder: 'https://example.com/article', action: addLink, icon: Link2 }
        : null;

  return (
    <div className="relative min-w-0 flex-1">
      <div
        className={`flex items-start gap-2 rounded-lg border bg-white px-2.5 py-2 transition-shadow sm:px-3 dark:bg-neutral-900 ${
          focused ? 'border-neutral-400 shadow-sm dark:border-neutral-600' : 'border-neutral-200 dark:border-neutral-800'
        }`}
      >
        {searchMode ? (
          <Search className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.7} />
        ) : (
          <Plus className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" strokeWidth={1.7} />
        )}
        <textarea
          ref={inputRef}
          value={searchMode ? searchQuery : value}
          rows={1}
          placeholder={searchMode ? 'Search all thoughts…' : 'Dump a thought…'}
          onChange={(event) => (searchMode ? setSearchQuery(event.target.value) : setValue(event.target.value))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(event) => {
            if (searchMode) return;
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey || !event.shiftKey)) {
              event.preventDefault();
              void submit();
            }
          }}
          className="max-h-35 min-h-6 w-full resize-none bg-transparent text-sm leading-6 outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-600"
          aria-label={searchMode ? 'Search thoughts' : 'Quick capture'}
        />
        {searchMode ? (
          <button type="button" onClick={exitSearch} className="icon-button h-7 w-7" title="Back to capture">
            <X className="h-4 w-4" />
          </button>
        ) : (
          <>
            <button type="button" onClick={enterSearch} className="icon-button h-7 w-7" title="Search thoughts">
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!combined.trim()}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-600 hover:bg-neutral-100 disabled:opacity-30 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              title="Capture (Enter)"
            >
              <CornerDownLeft className="h-3 w-3" strokeWidth={1.8} />
              <span className="hidden sm:inline">Capture</span>
            </button>
          </>
        )}
      </div>

      {!searchMode && (
        <>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => togglePanel('tags')}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] ${
            panel === 'tags' ? 'border-neutral-700 bg-neutral-100 dark:bg-neutral-800' : 'border-neutral-200 dark:border-neutral-800'
          }`}
          title="Add a tag"
        >
          <Hash className="h-3 w-3" /> Tag
        </button>
        <button
          type="button"
          onClick={() => togglePanel('links')}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] ${
            panel === 'links' ? 'border-neutral-700 bg-neutral-100 dark:bg-neutral-800' : 'border-neutral-200 dark:border-neutral-800'
          }`}
          title="Add a web link"
        >
          <Link2 className="h-3 w-3" /> Link
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-1.5 py-0.5 text-[10px] dark:border-neutral-800"
          title="Attach files"
        >
          <Paperclip className="h-3 w-3" /> Attach
        </button>
        <button
          type="button"
          onClick={() => togglePanel('colors')}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] ${
            panel === 'colors' ? 'border-neutral-700 bg-neutral-100 dark:bg-neutral-800' : 'border-neutral-200 dark:border-neutral-800'
          }`}
          title="Note background color"
        >
          <Palette className="h-3 w-3" /> Color
        </button>

        {tags.map((tag) => (
          <span key={tag} className="chip gap-1 font-semibold">
            {tag}
            <button type="button" onClick={() => setTags(tags.filter((item) => item !== tag))} title={`Remove ${tag}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {links.map((link) => (
          <span key={link} className="chip max-w-40 gap-1">
            <Link2 className="h-3 w-3 shrink-0" />
            <a href={link} target="_blank" rel="noreferrer" className="truncate hover:underline">
              {link.replace(/^https?:\/\//, '')}
            </a>
            <button type="button" onClick={() => setLinks(links.filter((item) => item !== link))} title={`Remove ${link}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {files.map((file, index) => (
          <span key={`${file.name}-${index}`} className="chip max-w-36 gap-1">
            <Paperclip className="h-3 w-3 shrink-0" />
            <span className="truncate">{file.name}</span>
            <span className="shrink-0 opacity-50">{formatSize(file.size)}</span>
            <button
              type="button"
              onClick={() => setFiles(files.filter((_, i) => i !== index))}
              title={`Remove ${file.name}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>

      {panel === 'colors' && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 rounded-md border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900">
          {COLOR_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              title={ENTRY_COLORS[key].label}
              aria-label={`Background ${ENTRY_COLORS[key].label}`}
              onClick={() => setColor(key)}
              className={`color-swatch h-6 w-6 rounded-md border transition-transform ${
                color === key ? 'is-swatch-selected scale-110' : 'hover:scale-110'
              }`}
              style={{ '--swatch': ENTRY_COLORS[key].swatch, borderColor: '#a3a3a3' } as React.CSSProperties}
            />
          ))}
          <span className="ml-1 text-[10px] text-neutral-400">{ENTRY_COLORS[color].label}</span>
        </div>
      )}

      {panelConfig && (
        <div className="mt-1 flex items-center gap-2 rounded-md border border-neutral-200 bg-white px-2 dark:border-neutral-800 dark:bg-neutral-900">
          <panelConfig.icon className="h-3.5 w-3.5 text-neutral-400" />
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                panelConfig.action();
              }
              if (event.key === 'Escape') setPanel(null);
            }}
            placeholder={panelConfig.placeholder}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-xs outline-none"
          />
          <button type="button" onClick={panelConfig.action} className="text-[10px] text-neutral-500">
            Add
          </button>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        multiple
        className="hidden"
        onChange={(event) => {
          const selected = Array.from(event.target.files ?? []);
          setFiles((current) => [
            ...current,
            ...selected.filter((file) => !current.some((item) => item.name === file.name && item.size === file.size)),
          ]);
          event.target.value = '';
        }}
      />

      {preview && (preview.manualTags.length > 0 || preview.autoTags.length > 0 || preview.reminderPhrase) && (
        <div className="absolute top-full left-1 z-40 mt-1 flex flex-wrap items-center gap-1">
          <span className="chip">{TYPE_LABEL[preview.type]}</span>
          {preview.reminderPhrase && <span className="chip">{preview.reminderPhrase}</span>}
          {preview.manualTags.slice(0, 3).map((tag) => (
            <span key={tag} className="chip font-semibold">
              {tag}
            </span>
          ))}
          {preview.autoTags.slice(0, 3).map((tag) => (
            <span key={tag} className="chip italic opacity-70">
              {tag}
            </span>
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
}
