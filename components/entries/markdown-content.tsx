'use client';

import type { ReactNode } from 'react';

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+)/g;

function renderInline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let index = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > lastIndex) nodes.push(text.slice(lastIndex, at));
    const token = match[0];
    const childKey = `${key}-i${index++}`;
    if (token.startsWith('**')) {
      nodes.push(<strong key={childKey}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      nodes.push(<em key={childKey}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={childKey} className="rounded bg-neutral-100 px-1 py-0.5 text-[0.9em] dark:bg-neutral-800">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const divider = token.indexOf('](');
      const label = token.slice(1, divider);
      const url = token.slice(divider + 2, -1);
      nodes.push(
        <a key={childKey} href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          {label}
        </a>,
      );
    } else {
      nodes.push(
        <a key={childKey} href={token} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          {token}
        </a>,
      );
    }
    lastIndex = at + token.length;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

/** Small, dependency-free markdown renderer that produces React nodes (no raw HTML injection). */
export function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={blocks.length}
          className="my-2 overflow-x-auto rounded-md bg-neutral-100 p-2 text-xs dark:bg-neutral-800"
        >
          <code>{code.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = renderInline(heading[2], `h${blocks.length}`);
      blocks.push(
        level === 1 ? (
          <h3 key={blocks.length} className="my-2 text-base font-semibold">{text}</h3>
        ) : level === 2 ? (
          <h4 key={blocks.length} className="my-1.5 text-sm font-semibold">{text}</h4>
        ) : (
          <h5 key={blocks.length} className="my-1 text-sm font-medium">{text}</h5>
        ),
      );
      i += 1;
      continue;
    }

    const listMatch = line.match(/^\s*(?:([-*+]|\d+\.)\s+)(.*)$/);
    if (listMatch) {
      const ordered = /\d+\./.test(listMatch[1]);
      const items: ReactNode[] = [];
      while (i < lines.length) {
        const item = lines[i].match(/^\s*(?:([-*+]|\d+\.)\s+)(.*)$/);
        if (!item) break;
        const checkbox = item[2].match(/^\[([ xX])\]\s*(.*)$/);
        items.push(
          <li key={items.length} className="ml-4 list-disc">
            {checkbox ? (
              <span>
                <span className="mr-1">{checkbox[1].toLowerCase() === 'x' ? '☑' : '☐'}</span>
                {renderInline(checkbox[2], `li${items.length}`)}
              </span>
            ) : (
              renderInline(item[2], `li${items.length}`)
            )}
          </li>,
        );
        i += 1;
      }
      blocks.push(
        ordered ? (
          <ol key={blocks.length} className="my-2 space-y-0.5">{items}</ol>
        ) : (
          <ul key={blocks.length} className="my-2 space-y-0.5">{items}</ul>
        ),
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote key={blocks.length} className="my-2 border-l-2 border-neutral-300 pl-2 italic dark:border-neutral-600">
          {renderInline(quote.join(' '), `q${blocks.length}`)}
        </blockquote>,
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,3})\s/.test(lines[i]) &&
      !/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i])
    ) {
      paragraph.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={blocks.length} className="my-1 whitespace-pre-wrap">
        {renderInline(paragraph.join('\n'), `p${blocks.length}`)}
      </p>,
    );
  }

  return <div className="text-sm leading-6">{blocks}</div>;
}
