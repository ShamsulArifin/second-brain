'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useEntries, useNotifications } from '@/lib/hooks';

export type Theme = 'light' | 'dark' | 'eink';

const THEME_ORDER: Theme[] = ['light', 'dark', 'eink'];

interface AppContextValue {
  selectedId: string | null;
  openInspector: (id: string) => void;
  closeInspector: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  cycleTheme: () => void;
  toast: string | null;
  showToast: (message: string) => void;
  notificationPermission: NotificationPermission;
  requestNotifications: () => Promise<void>;
  mounted: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('second-brain-theme');
    if (saved === 'dark' || saved === 'light' || saved === 'eink') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [toast, setToast] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const entries = useEntries();
  const { permission, requestPermission } = useNotifications(entries);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('eink', theme === 'eink');
    window.localStorage.setItem('second-brain-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openInspector = useCallback((id: string) => setSelectedId(id), []);
  const closeInspector = useCallback(() => setSelectedId(null), []);
  const cycleTheme = useCallback(
    () => setTheme((value) => THEME_ORDER[(THEME_ORDER.indexOf(value) + 1) % THEME_ORDER.length]),
    [],
  );
  const showToast = useCallback((message: string) => setToast(message), []);

  const value = useMemo(
    () => ({
      selectedId,
      openInspector,
      closeInspector,
      theme,
      setTheme,
      cycleTheme,
      toast,
      showToast,
      notificationPermission: permission,
      requestNotifications: requestPermission,
      mounted,
    }),
    [selectedId, openInspector, closeInspector, theme, setTheme, cycleTheme, toast, showToast, permission, requestPermission, mounted],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
