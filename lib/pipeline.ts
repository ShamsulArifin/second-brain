import { parseFutureReminder } from './dates';
import { extractUrls } from './links';
import { extractAutoTags, extractManualTags } from './tags';
import { tokensFor } from './tokenizer';
import type { EntryType, Entry, PipelineResult } from './types';

const TASK_IMPERATIVES = /^(?:todo|to\s?do|buy|call|fix|check|send|email|finish|pay|schedule|book|submit|order|renew|review)\b/i;
const CHECKBOX = /^\s*\[([ xX])\]\s*/;
const REFLECTIVE = /\b(i|i'm|im|my|me|myself|today|felt|feel|feeling|reflected|reflect|realized|realised|learned|noticed|grateful|thought about|looking back)\b/i;
const JOURNAL_MIN_LENGTH = 280;

export interface PipelineOptions {
  now?: number;
  source?: Entry['source'];
  existingType?: EntryType;
  typeOverridden?: boolean;
}

export function classifyType(
  content: string,
  options: PipelineOptions = {},
): { type: EntryType; isCompleted: boolean; reminderAt: number | null; reminderPhrase: string | null } {
  if (options.typeOverridden && options.existingType) {
    return {
      type: options.existingType,
      isCompleted: false,
      reminderAt: null,
      reminderPhrase: null,
    };
  }

  const reminder = parseFutureReminder(content, options.now);
  if (reminder) {
    return {
      type: 'reminder',
      isCompleted: false,
      reminderAt: reminder.reminderAt,
      reminderPhrase: reminder.phrase,
    };
  }

  if (TASK_IMPERATIVES.test(content.trim())) {
    return { type: 'task', isCompleted: false, reminderAt: null, reminderPhrase: null };
  }

  if (options.source === 'journal' || (content.length > JOURNAL_MIN_LENGTH && REFLECTIVE.test(content))) {
    return { type: 'journal', isCompleted: false, reminderAt: null, reminderPhrase: null };
  }

  return { type: 'note', isCompleted: false, reminderAt: null, reminderPhrase: null };
}

/** Runs the full deterministic capture -> metadata pipeline on raw text. */
export function runPipeline(raw: string, options: PipelineOptions = {}): PipelineResult {
  let content = raw.trim();
  let checkboxCompleted = false;

  const checkbox = content.match(CHECKBOX);
  if (checkbox) {
    checkboxCompleted = checkbox[1].toLowerCase() === 'x';
    content = content.replace(CHECKBOX, '').trim();
  }

  const classified = classifyType(content, options);
  const manualTags = extractManualTags(content);
  const autoTags = extractAutoTags(content, manualTags);

  return {
    content,
    type: options.typeOverridden && options.existingType ? options.existingType : classified.type,
    reminderAt: classified.reminderAt,
    reminderPhrase: classified.reminderPhrase,
    isCompleted: checkboxCompleted || classified.isCompleted,
    manualTags,
    autoTags,
    links: extractUrls(content),
    tokens: tokensFor(content, manualTags, autoTags),
  };
}
