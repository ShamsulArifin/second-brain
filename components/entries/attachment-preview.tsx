'use client';

import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { MarkdownContent } from '@/components/entries/markdown-content';
import {
  MAX_DOCX_PREVIEW_BYTES,
  MAX_TEXT_PREVIEW_BYTES,
  classifyAttachment,
  downloadAttachment,
  formatSize,
  openAttachmentInTab,
} from '@/lib/attachments';
import type { Attachment } from '@/lib/types';

export function AttachmentPreview({
  attachment,
  onClose,
}: {
  attachment: Attachment;
  onClose: () => void;
}) {
  const kind = classifyAttachment(attachment);
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(attachment.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [attachment]);

  useEffect(() => {
    // Capture before window-level Escape handlers (e.g. AppProvider closing the inspector).
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setText(null);
    setError(null);

    if (kind === 'text' || kind === 'markdown') {
      if (attachment.data.size > MAX_TEXT_PREVIEW_BYTES) {
        setError(`Preview is limited to ${formatSize(MAX_TEXT_PREVIEW_BYTES)} for text files. Download to view the full file.`);
        return;
      }
      void attachment.data.text().then(
        (value) => {
          if (!cancelled) setText(value);
        },
        () => {
          if (!cancelled) setError('Could not read this file.');
        },
      );
    } else if (kind === 'docx') {
      if (attachment.data.size > MAX_DOCX_PREVIEW_BYTES) {
        setError(`Preview is limited to ${formatSize(MAX_DOCX_PREVIEW_BYTES)} for Word files. Download to view the full file.`);
        return;
      }
      void import('mammoth')
        .then(({ default: mammoth }) => attachment.data.arrayBuffer().then((buffer) => mammoth.extractRawText({ arrayBuffer: buffer })))
        .then(
          (result) => {
            if (!cancelled) setText(result.value);
          },
          () => {
            if (!cancelled) setError('Could not read this Word document. Try downloading it instead.');
          },
        );
    }

    return () => {
      cancelled = true;
    };
  }, [attachment, kind]);

  const fallback = (message: string) => (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <FileText className="h-8 w-8 text-neutral-400" strokeWidth={1.5} />
      <p className="text-sm font-medium">{message}</p>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        You can still download the file or open it in a new tab.
      </p>
    </div>
  );

  const loading = <p className="p-6 text-xs text-neutral-400">Loading preview…</p>;

  const content = (() => {
    switch (kind) {
      case 'pdf':
        return (
          <iframe
            title={attachment.name}
            src={url ?? undefined}
            className="h-full w-full rounded border-0 bg-white"
          />
        );
      case 'image':
        return (
          <div className="flex h-full items-center justify-center p-4">
            <img src={url ?? undefined} alt={attachment.name} className="max-h-full max-w-full object-contain" />
          </div>
        );
      case 'audio':
        return (
          <div className="flex h-full items-center justify-center p-6">
            <audio controls src={url ?? undefined} className="w-full max-w-lg" />
          </div>
        );
      case 'video':
        return (
          <div className="flex h-full items-center justify-center p-4">
            <video controls src={url ?? undefined} className="max-h-full max-w-full" />
          </div>
        );
      case 'markdown':
        if (error) return fallback(error);
        if (text === null) return loading;
        return <div className="mx-auto max-w-3xl p-6"><MarkdownContent content={text} /></div>;
      case 'text':
        if (error) return fallback(error);
        if (text === null) return loading;
        return (
          <pre className="mx-auto max-w-3xl overflow-auto whitespace-pre-wrap break-words p-6 font-mono text-xs leading-5">
            {text}
          </pre>
        );
      case 'docx':
        if (error) return fallback(error);
        if (text === null) return loading;
        return (
          <div className="mx-auto max-w-3xl whitespace-pre-wrap p-6 text-sm leading-6">
            {text || 'This document appears to be empty.'}
          </div>
        );
      default:
        return fallback('Preview is not available for this file type.');
    }
  })();

  return (
    <>
      <button
        type="button"
        className="overlay-backdrop fixed inset-0 z-[60] cursor-default bg-black/40"
        onClick={onClose}
        aria-label="Close preview"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${attachment.name}`}
        className="surface fixed inset-4 z-[70] flex flex-col overflow-hidden rounded-xl shadow-xl sm:inset-8"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold" title={attachment.name}>
              {attachment.name}
            </h2>
            <p className="text-[11px] text-neutral-400">
              {attachment.mimeType || 'Unknown type'} · {formatSize(attachment.size)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => openAttachmentInTab(attachment)}
              className="icon-button h-8 w-8"
              title="Open in new tab"
            >
              <ExternalLink className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => downloadAttachment(attachment)}
              className="icon-button h-8 w-8"
              title="Download"
            >
              <Download className="h-4 w-4" />
            </button>
            <button type="button" onClick={onClose} className="icon-button h-8 w-8" title="Close (Esc)">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-auto">{content}</div>
      </div>
    </>
  );
}
