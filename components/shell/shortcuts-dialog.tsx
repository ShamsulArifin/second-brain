'use client';

import { useEffect, useState } from 'react';
import { Keyboard, X } from 'lucide-react';

const SHORTCUTS = [
  { keys: '⌘ / Ctrl + K', action: 'Focus quick capture' },
  { keys: '/', action: 'Focus quick capture' },
  { keys: 'Enter', action: 'Capture the current thought' },
  { keys: 'Shift + Enter', action: 'New line while composing' },
  { keys: '⌘ / Ctrl + Enter', action: 'Capture from multiple lines' },
  { keys: '?', action: 'Show this shortcut list' },
  { keys: 'Esc', action: 'Close inspector or dialog' },
];

export function ShortcutsDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editable =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable === true;
      if (event.key === '?' && !editable) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="icon-button" title="Keyboard shortcuts (?)">
        <Keyboard className="h-4 w-4" />
      </button>
      {open && (
        <>
          <button className="overlay-backdrop fixed inset-0 z-[60] cursor-default bg-black/30" onClick={() => setOpen(false)} aria-label="Close shortcuts" />
          <div className="surface fixed top-1/2 left-1/2 z-[70] w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-xl p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Keyboard className="h-4 w-4" /> Keyboard shortcuts
              </h2>
              <button type="button" className="icon-button" onClick={() => setOpen(false)} title="Close (Esc)">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="space-y-2">
              {SHORTCUTS.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-4 text-xs">
                  <dt className="text-neutral-500 dark:text-neutral-400">{item.action}</dt>
                  <dd className="chip shrink-0 font-mono text-[10px]">{item.keys}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}
    </>
  );
}
