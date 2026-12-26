import type { Attachment } from './types';

export type AttachmentKind =
  | 'pdf'
  | 'image'
  | 'text'
  | 'markdown'
  | 'audio'
  | 'video'
  | 'docx'
  | 'unsupported';

export const MAX_TEXT_PREVIEW_BYTES = 2 * 1024 * 1024;
export const MAX_DOCX_PREVIEW_BYTES = 10 * 1024 * 1024;

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv']);
const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'jsonl', 'xml', 'yaml', 'yml', 'toml',
  'log', 'ini', 'cfg', 'conf', 'env', 'js', 'jsx', 'ts', 'tsx', 'css', 'scss', 'html',
  'htm', 'py', 'rb', 'java', 'c', 'cpp', 'h', 'cs', 'go', 'rs', 'php', 'sh', 'sql', 'rtf',
]);

export function attachmentExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Classify from the stored file name and MIME type (IndexedDB Blobs lose their name on reload). */
export function classifyAttachment(attachment: Pick<Attachment, 'name' | 'mimeType'>): AttachmentKind {
  const ext = attachmentExtension(attachment.name);
  const mime = (attachment.mimeType ?? '').toLowerCase();

  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (
    ext === 'docx' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (IMAGE_EXTENSIONS.has(ext) || mime.startsWith('image/')) return 'image';
  if (AUDIO_EXTENSIONS.has(ext) || mime.startsWith('audio/')) return 'audio';
  if (VIDEO_EXTENSIONS.has(ext) || mime.startsWith('video/')) return 'video';
  if (ext === 'md' || ext === 'markdown' || mime === 'text/markdown') return 'markdown';
  if (
    TEXT_EXTENSIONS.has(ext) ||
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('javascript')
  ) {
    return 'text';
  }
  return 'unsupported';
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function downloadAttachment(attachment: Attachment): void {
  const url = URL.createObjectURL(attachment.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.name;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function openAttachmentInTab(attachment: Attachment): void {
  const url = URL.createObjectURL(attachment.data);
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) downloadAttachment(attachment);
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
