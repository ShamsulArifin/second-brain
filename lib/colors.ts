export type EntryColor = 'default' | 'sand' | 'sage' | 'sky' | 'lilac' | 'rose' | 'slate';

export const ENTRY_COLORS: Record<EntryColor, { label: string; swatch: string; card: string }> = {
  default: {
    label: 'Default',
    swatch: '#ffffff',
    card: 'bg-white border-neutral-200 dark:bg-neutral-900 dark:border-neutral-800',
  },
  sand: {
    label: 'Sand',
    swatch: '#f3e4cd',
    card: 'bg-[#f8efe2] border-[#e9d9c2] dark:bg-[#3a3126] dark:border-[#514537]',
  },
  sage: {
    label: 'Sage',
    swatch: '#dcebda',
    card: 'bg-[#e9f1e6] border-[#d2e1cc] dark:bg-[#27362a] dark:border-[#3a4d3e]',
  },
  sky: {
    label: 'Sky',
    swatch: '#d8e8f4',
    card: 'bg-[#e7f0f7] border-[#cedfec] dark:bg-[#25333e] dark:border-[#364b5a]',
  },
  lilac: {
    label: 'Lilac',
    swatch: '#e7ddf3',
    card: 'bg-[#f0eaf7] border-[#ded2ec] dark:bg-[#322b3e] dark:border-[#483d57]',
  },
  rose: {
    label: 'Rose',
    swatch: '#f5dede',
    card: 'bg-[#f9e9e9] border-[#eed3d3] dark:bg-[#3f2b2b] dark:border-[#593c3c]',
  },
  slate: {
    label: 'Slate',
    swatch: '#dfe5e9',
    card: 'bg-[#eceff1] border-[#d7dde1] dark:bg-[#2b3034] dark:border-[#3f484e]',
  },
};

export const COLOR_KEYS = Object.keys(ENTRY_COLORS) as EntryColor[];
