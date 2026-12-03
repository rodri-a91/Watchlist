import { useState } from 'react';
import { loadPrefs, savePrefs, type Tab } from '@/lib/prefs';
import { Tabs } from './Tabs';

// La app con sesión iniciada: pestañas, buscador y las dos secciones.
// Las dos secciones se quedan montadas y se ocultan con `hidden`, así al cambiar
// de pestaña no se pierde su estado (filtros, calendario…).
export function AppMain() {
  const [tab, setTab] = useState<Tab>(() => loadPrefs().tab);

  function changeTab(next: Tab) {
    setTab(next);
    savePrefs({ tab: next });
  }

  return (
    <main>
      <Tabs tab={tab} onChange={changeTab} />

      {/* Fase 4: buscador */}

      <section className="watchlist-section" hidden={tab !== 'list'}>
        <p className="loading-state">Mi lista: pendiente de portar (fase 3).</p>
      </section>

      <section className="upcoming-section" hidden={tab !== 'upcoming'}>
        <p className="loading-state">Próximos: pendiente de portar (fase 6).</p>
      </section>
    </main>
  );
}
