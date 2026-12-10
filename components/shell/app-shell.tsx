'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Archive, Bell, CheckSquare, Contrast, Keyboard, LayoutGrid, Moon, Network, NotebookPen, Sun, ListFilter, Trash2 } from 'lucide-react';
import type { Theme } from '@/components/app-provider';
import { BrandMark } from '@/components/shell/brand';
import { QuickCapture } from '@/components/capture/quick-capture';
import { BackupMenu } from '@/components/shell/backup-menu';
import { ShortcutsDialog } from '@/components/shell/shortcuts-dialog';
import { InspectorDrawer } from '@/components/inspector/inspector-drawer';
import { useApp } from '@/components/app-provider';
import { useSavedViews } from '@/lib/hooks';

const NAV = [
  { href: '/', label: 'All', icon: ListFilter },
  { href: '/views', label: 'Views', icon: LayoutGrid },
  { href: '/reminders', label: 'Reminders', icon: Bell },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/journal', label: 'Journal', icon: NotebookPen },
  { href: '/graph', label: 'Graph', icon: Network },
];

const LIBRARY = [
  { href: '/archive', label: 'Archive', icon: Archive },
  { href: '/trash', label: 'Trash', icon: Trash2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, setTheme, cycleTheme, toast, notificationPermission, requestNotifications, mounted } = useApp();
  const savedViews = useSavedViews();

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-neutral-200 bg-white px-3 py-4 dark:border-neutral-800 dark:bg-neutral-950 lg:flex">
        <Link href="/" className="mb-6 flex items-center gap-2 px-2">
          <BrandMark className="h-6 w-6" />
          <span className="text-sm font-semibold tracking-tight">Second Brain</span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                  active ? 'is-selected' : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.7} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mb-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          <p className="px-3 pb-1 text-[10px] tracking-wide text-neutral-400 uppercase">Library</p>
          {LIBRARY.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
                pathname === href
                  ? 'is-selected'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.7} />
              {label}
            </Link>
          ))}
          {savedViews.length > 0 && (
            <div className="px-3 pt-2">
              <p className="pb-1 text-[10px] tracking-wide text-neutral-400 uppercase">Views</p>
              <div className="space-y-0.5">
                {savedViews.slice(0, 6).map((view) => (
                  <Link
                    key={view.id}
                    href={`/?q=${encodeURIComponent(view.query)}`}
                    title={view.query}
                    className="block truncate rounded-md px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900"
                  >
                    {view.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          {mounted && notificationPermission === 'default' && typeof Notification !== 'undefined' && (
            <button
              type="button"
              onClick={() => void requestNotifications()}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900"
            >
              <Bell className="h-4 w-4" strokeWidth={1.7} />
              Enable alerts
            </button>
          )}
          <p className="px-3 pt-2 text-[10px] tracking-wide text-neutral-400 uppercase">Theme</p>
          <div className="grid grid-cols-4 gap-1 px-2">
            {(['light', 'dark', 'eink', 'eink-dark'] as Theme[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTheme(option)}
                className={`min-h-7 whitespace-nowrap rounded-md border px-0.5 py-1.5 text-[9px] ${
                  mounted && theme === option
                    ? 'is-selected'
                    : 'border-neutral-200 text-neutral-500 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900'
                }`}
              >
                {option === 'eink' ? 'E-Ink' : option === 'eink-dark' ? 'E-Dark' : option[0].toUpperCase() + option.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <div className="flex-1"><BackupMenu /></div>
            <ShortcutsDialog />
          </div>
          <p className="px-3 pt-2 text-[10px] leading-4 text-neutral-400 dark:text-neutral-600">
            Offline-first · No AI · Local data
          </p>
        </div>
      </aside>

      <div className="lg:pl-56">
        <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/85 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/85">
          <div className="mx-auto max-w-4xl px-3 py-2 sm:px-4 sm:py-3">
            <div className="flex items-center gap-2">
              <Link href="/" className="flex items-center gap-2 lg:hidden" title="Home">
                <BrandMark className="h-5 w-5 shrink-0" />
              </Link>
              <QuickCapture />
            </div>
            <div className="mt-2 flex items-center justify-end gap-1 lg:hidden">
              <button type="button" onClick={cycleTheme} className="icon-button" title="Cycle theme">
                {mounted && theme === 'dark' ? <Contrast className="h-4 w-4" /> : mounted && (theme === 'eink' || theme === 'eink-dark') ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <ShortcutsDialog />
              <Link href="/archive" className="icon-button" title="Archive">
                <Archive className="h-4 w-4" />
              </Link>
              <Link href="/trash" className="icon-button" title="Trash">
                <Trash2 className="h-4 w-4" />
              </Link>
              <BackupMenu compact />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl px-3 py-4 pb-32 sm:px-4 sm:py-6 lg:pb-12">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-neutral-200 bg-white/95 px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95 lg:hidden">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 rounded-md px-1 py-1 text-[9px] sm:px-2 sm:text-[10px] ${
                  active ? 'font-semibold text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.7} />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      <InspectorDrawer />
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-md bg-neutral-900 px-3 py-2 text-xs text-white shadow-lg lg:bottom-6 dark:bg-neutral-100 dark:text-neutral-900">
          {toast}
        </div>
      )}
    </div>
  );
}
