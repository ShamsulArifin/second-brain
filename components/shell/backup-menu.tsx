'use client';

import { useRef, useState } from 'react';
import { Download, Upload, Sparkles } from 'lucide-react';
import { exportData, importData, seedDemoData } from '@/lib/db';
import { useApp } from '@/components/app-provider';

export function BackupMenu({ compact = false }: { compact?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const { showToast } = useApp();

  const handleExport = async () => {
    const data = await exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `second-brain-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setOpen(false);
    showToast(`Exported ${data.entries.length} entries`);
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const mode = window.confirm('Click OK to merge with existing entries, or Cancel to replace them.')
        ? 'merge'
        : 'replace';
      const count = await importData(text, mode);
      showToast(`Imported ${count} entries`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Import failed');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
      setOpen(false);
    }
  };

  const handleSeed = async () => {
    const count = await seedDemoData();
    showToast(count > 0 ? `Loaded ${count} sample entries` : 'Your library already has entries');
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={
          compact
            ? 'icon-button'
            : 'flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
        }
        title="Backup and sample data"
      >
        <Download className="h-4 w-4" strokeWidth={1.7} />
        {!compact && <span>Data</span>}
      </button>
      {open && (
        <>
          <button className="overlay-backdrop fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} aria-label="Close menu" />
          <div
            className={`surface absolute left-0 z-50 w-52 rounded-lg p-1 shadow-lg ${
              compact ? 'top-full right-0 mt-2' : 'bottom-full left-0 mb-2'
            }`}
          >
            <button
              type="button"
              onClick={() => void handleExport()}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON
            </button>
            <button
              type="button"
              onClick={() => void handleSeed()}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Sparkles className="h-3.5 w-3.5" /> Load sample data
            </button>
          </div>
        </>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImport(file);
        }}
      />
    </div>
  );
}
