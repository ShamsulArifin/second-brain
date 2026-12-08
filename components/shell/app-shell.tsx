'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, BrainCircuit, CheckSquare, Contrast, Moon, Network, NotebookPen, Sun, ListFilter } from 'lucide-react';
import type { Theme } from '@/components/app-provider';
import { QuickCapture } from '@/components/capture/quick-capture';
import { BackupMenu } from '@/components/shell/backup-menu';
import { InspectorDrawer } from '@/components/inspector/inspector-drawer';
import { useApp } from '@/components/app-provider';

const NAV = [
  { href: '/', label: 'All', icon: ListFilter },
  { href: '/reminders', label: 'Reminders', icon: Bell },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/journal', label: 'Journal', icon: NotebookPen },
  { href: '/graph', label: 'Graph', icon: Network },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, setTheme, cycleTheme, toast, notificationPermission, requestNotifications, mounted } = useApp();

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-neutral-200 bg-white px-3 py-4 dark:border-neutral-800 dark:bg-neutral-950 lg:flex">
        <Link href="/" className="mb-6 flex items-center gap-2 px-2">
          <BrainCircuit className="h-5 w-5" strokeWidth={1.6} />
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
                  active
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                    : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.7} />
                {label}
              </Link>
            );
          })}
        </nav>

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
          <div className="grid grid-cols-3 gap-1 px-2">
            {(['light', 'dark', 'eink'] as Theme[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTheme(option)}
                className={`rounded-md border px-1 py-1.5 text-[10px] ${
                  mounted && theme === option
                    ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900'
                    : 'border-neutral-200 text-neutral-500 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900'
                }`}
              >
                {option === 'eink' ? 'E-ink' : option[0].toUpperCase() + option.slice(1)}
              </button>
            ))}
          </div>
          <BackupMenu />
          <p className="px-3 pt-2 text-[10px] leading-4 text-neutral-400 dark:text-neutral-600">
            Offline-first · No AI · Local data
          </p>
        </div>
      </aside>

      <div className="lg:pl-56">
        <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/85 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/85">
          <div className="mx-auto flex max-w-4xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
            <Link href="/" className="flex items-center gap-2 lg:hidden" title="Home">
              <BrainCircuit className="h-5 w-5 shrink-0" strokeWidth={1.6} />
            </Link>
            <QuickCapture />
            <div className="flex shrink-0 items-center gap-1 lg:hidden">
              <button type="button" onClick={cycleTheme} className="icon-button" title="Cycle theme">
                {mounted && theme === 'dark' ? <Contrast className="h-4 w-4" /> : mounted && theme === 'eink' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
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
                className={`flex flex-col items-center gap-0.5 rounded-md px-2 py-1 text-[10px] sm:px-3 ${
                  active ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'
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
