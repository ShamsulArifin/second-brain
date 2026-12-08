import type { Metadata } from 'next';
import { Lexend } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/components/app-provider';
import { AppShell } from '@/components/shell/app-shell';

const lexend = Lexend({
  subsets: ['latin'],
  variable: '--font-lexend',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Second Brain',
  description: 'Deterministic, offline-first capture for notes, tasks, reminders and journal entries.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={lexend.variable} suppressHydrationWarning>
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
