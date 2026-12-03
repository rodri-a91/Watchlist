import { useState } from 'react';
import { WatchlistProvider } from '@/features/watchlist/components/WatchlistProvider';
import { WatchlistSection } from '@/features/watchlist/components/WatchlistSection';
import { loadPrefs, savePrefs, type Tab } from '@/lib/prefs';
import { Tabs } from './Tabs';

// La app con sesión iniciada: pestañas, buscador y las dos secciones.
// WatchlistProvider carga la lista una vez y la comparte con todo lo de dentro.
// Las dos secciones se quedan montadas y se ocultan con `hidden`, así al cambiar
// de pestaña no se pierde su estado (filtros, calendario…).
export function AppMain() {
  const [tab, setTab] = useState<Tab>(() => loadPrefs().tab);

  function changeTab(next: Tab) {
    setTab(next);
    savePrefs({ tab: next });
  }

  return (
    <WatchlistProvider>
      <main>
        <Tabs tab={tab} onChange={changeTab} />

        {/* Fase 4: buscador */}

        <WatchlistSection hidden={tab !== 'list'} />

        <section className="upcoming-section" hidden={tab !== 'upcoming'}>
          <p className="loading-state">Próximos: pendiente de portar (fase 6).</p>
        </section>
      </main>
    </WatchlistProvider>
  );
}
