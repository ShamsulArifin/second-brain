import { parseFutureReminder } from './dates';
import { extractUrls } from './links';
import { nextOccurrence, parseRecurrence, ruleToString } from './recurrence';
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

type Classification = {
  type: EntryType;
  isCompleted: boolean;
  reminderAt: number | null;
  reminderPhrase: string | null;
  recurrenceRule: string | null;
};

const plain = (type: EntryType): Classification => ({
  type,
  isCompleted: false,
  reminderAt: null,
  reminderPhrase: null,
  recurrenceRule: null,
});

export function classifyType(content: string, options: PipelineOptions = {}): Classification {
  if (options.typeOverridden && options.existingType) return plain(options.existingType);

  const now = options.now ?? Date.now();
  const recurrence = parseRecurrence(content);
  const reminder = parseFutureReminder(content, now);

  if (reminder || recurrence) {
    const rule = recurrence ? ruleToString(recurrence) : null;
    let reminderAt = reminder?.reminderAt ?? null;
    if (reminderAt === null && rule) reminderAt = nextOccurrence(rule, now);
    if (reminderAt !== null && reminderAt <= now && rule) reminderAt = nextOccurrence(rule, now);
    return {
      type: 'reminder',
      isCompleted: false,
      reminderAt,
      reminderPhrase: reminder?.phrase ?? null,
      recurrenceRule: rule,
    };
  }

  if (TASK_IMPERATIVES.test(content.trim())) return plain('task');

  if (options.source === 'journal' || (content.length > JOURNAL_MIN_LENGTH && REFLECTIVE.test(content))) {
    return plain('journal');
  }

  return plain('note');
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
    recurrenceRule: classified.recurrenceRule,
    isCompleted: checkboxCompleted || classified.isCompleted,
    manualTags,
    autoTags,
    links: extractUrls(content),
    tokens: tokensFor(content, manualTags, autoTags),
  };
}
