import type { ReactNode } from 'react';
import type { Tab } from '@/lib/prefs';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: 'list',
    label: 'Mi lista',
    // Tira de película
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <rect x="4" y="3" width="16" height="18" rx="1.5" />
        <path d="M8 3v18M16 3v18M4 7.5h4M4 12h4M4 16.5h4M16 7.5h4M16 12h4M16 16.5h4" />
      </svg>
    ),
  },
  {
    id: 'upcoming',
    label: 'Próximos',
    // Televisor
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="m8 3 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export function Tabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tabs" role="tablist" aria-label="Secciones">
      {TABS.map(t => (
        <button key={t.id} type="button" role="tab" title={t.label} aria-label={t.label}
                className={`tab-btn${t.id === tab ? ' active' : ''}`}
                aria-selected={t.id === tab}
                onClick={() => onChange(t.id)}>
          {t.icon}
        </button>
      ))}
    </nav>
  );
}
