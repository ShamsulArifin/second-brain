import { describe, expect, it } from 'vitest';
import { attachmentExtension, classifyAttachment, formatSize } from '../lib/attachments';

describe('attachment classification', () => {
  it('uses the file extension when the MIME type is empty', () => {
    expect(classifyAttachment({ name: 'Review Findings.pdf', mimeType: '' })).toBe('pdf');
    expect(classifyAttachment({ name: 'notes.md', mimeType: '' })).toBe('markdown');
    expect(classifyAttachment({ name: 'Report.DOCX', mimeType: '' })).toBe('docx');
    expect(classifyAttachment({ name: 'photo.PNG', mimeType: '' })).toBe('image');
    expect(classifyAttachment({ name: 'data.csv', mimeType: '' })).toBe('text');
    expect(classifyAttachment({ name: 'clip.mp4', mimeType: '' })).toBe('video');
    expect(classifyAttachment({ name: 'voice.wav', mimeType: '' })).toBe('audio');
    expect(classifyAttachment({ name: 'archive.zip', mimeType: '' })).toBe('unsupported');
    expect(classifyAttachment({ name: 'README', mimeType: '' })).toBe('unsupported');
  });

  it('falls back to MIME type when the extension is missing', () => {
    expect(classifyAttachment({ name: 'blob', mimeType: 'application/pdf' })).toBe('pdf');
    expect(classifyAttachment({ name: 'blob', mimeType: 'text/plain' })).toBe('text');
    expect(classifyAttachment({ name: 'blob', mimeType: 'image/jpeg' })).toBe('image');
    expect(
      classifyAttachment({
        name: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    ).toBe('docx');
  });

  it('extracts extensions and formats sizes', () => {
    expect(attachmentExtension('my.file.name.PDF')).toBe('pdf');
    expect(attachmentExtension('noextension')).toBe('');
    expect(formatSize(512)).toBe('512 B');
    expect(formatSize(2048)).toBe('2 KB');
    expect(formatSize(1024 * 1024 * 1.5)).toBe('1.5 MB');
  });
});
