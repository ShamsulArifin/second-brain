'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useEntries, useNotifications } from '@/lib/hooks';

export type Theme = 'light' | 'dark' | 'eink' | 'eink-dark';

const THEME_ORDER: Theme[] = ['light', 'dark', 'eink', 'eink-dark'];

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
  searchMode: boolean;
  setSearchMode: (value: boolean) => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('second-brain-theme');
    if (saved === 'dark' || saved === 'light' || saved === 'eink' || saved === 'eink-dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [toast, setToast] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const entries = useEntries();
  const { permission, requestPermission } = useNotifications(entries);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark' || theme === 'eink-dark');
    document.documentElement.classList.toggle('eink', theme === 'eink');
    document.documentElement.classList.toggle('eink-dark', theme === 'eink-dark');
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
      searchMode,
      setSearchMode,
      searchQuery,
      setSearchQuery,
    }),
    [selectedId, openInspector, closeInspector, theme, setTheme, cycleTheme, toast, showToast, permission, requestPermission, mounted, searchMode, searchQuery],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedId(null);
        setSearchMode(false);
        setSearchQuery('');
      }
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
