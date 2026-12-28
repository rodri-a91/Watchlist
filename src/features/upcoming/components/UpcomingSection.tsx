import { useMemo, useState } from 'react';
import { useToday } from '@/hooks/useToday';
import { loadPrefs, savePrefs, type UpcomingView } from '@/lib/prefs';
import { useFollowed } from '../hooks/useFollowed';
import { groupDrops, shiftMonth, todayISO } from '../lib/schedule';
import type { DropEntry } from '../utils/rows';
import { Agenda, type GroupsState } from './Agenda';
import { Calendar } from './Calendar';

export function UpcomingSection({ hidden }: { hidden: boolean }) {
  const { followed, status, schedules, schedulesLoading, refreshSchedules, openShowDialog } = useFollowed();
  const [view, setView] = useState<UpcomingView>(() => loadPrefs().upcomingView);
  const [calMonth, setCalMonth] = useState<string | null>(null);   // null = el mes actual
  const [calDay, setCalDay] = useState<string | null>(null);       // día seleccionado
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());

  const groups: GroupsState = {
    isOpen: g => openGroups.has(g),
    setOpen: (g, open) => setOpenGroups(prev => {
      if (prev.has(g) === open) return prev;
      const next = new Set(prev);
      if (open) next.add(g);
      else next.delete(g);
      return next;
    }),
  };

  const today = useToday(todayISO);
  const entries = useMemo(
    () => followed.map(row => ({ row, show: schedules.get(row.tmdb_id) ?? null })),
    [followed, schedules],
  );
  const drops = useMemo<DropEntry[]>(
    () => entries.flatMap(e => (e.show ? groupDrops(e.show).map(drop => ({ drop, row: e.row, show: e.show! })) : [])),
    [entries],
  );
  const month = calMonth ?? today.slice(0, 7);

  function changeView(next: UpcomingView) {
    setView(next);
    savePrefs({ upcomingView: next });
  }

  function onNav(nav: 'prev' | 'next' | 'today') {
    setCalMonth(nav === 'today' ? null : shiftMonth(month, nav === 'next' ? 1 : -1));
    setCalDay(null);
  }

  function selectDay(iso: string) {
    setCalDay(iso);
    // Un día gris (del mes anterior o siguiente) lleva a su mes
    if (iso.slice(0, 7) !== month) setCalMonth(iso.slice(0, 7));
  }

  let body;
  if (status === 'loading') body = <p className="loading-state">Cargando series…</p>;
  else if (status === 'error') body = <p className="loading-state">No se pudieron cargar tus series. Recarga la página para reintentarlo.</p>;
  else if (followed.length === 0) body = <p className="empty-state">No sigues ninguna serie. Búscala arriba para seguirla.</p>;
  else if (view === 'calendar') {
    body = <Calendar drops={drops} today={today} month={month} selectedDay={calDay} loading={schedulesLoading}
                     onNav={onNav} onSelectDay={selectDay} onOpen={openShowDialog} />;
  } else {
    body = <Agenda entries={entries} drops={drops} today={today} loading={schedulesLoading}
                   groups={groups} onOpen={openShowDialog} />;
  }

  return (
    <section className="upcoming-section" hidden={hidden}>
      <div className="filters upcoming-controls">
        <div className="view-toggle upcoming-views" role="group" aria-label="Vista de próximos">
          <button type="button" className={`view-btn${view === 'agenda' ? ' active' : ''}`} onClick={() => changeView('agenda')}>Agenda</button>
          <button type="button" className={`view-btn${view === 'calendar' ? ' active' : ''}`} onClick={() => changeView('calendar')}>Calendario</button>
        </div>
        {/* id: lo usa styles.css (#upcoming-refresh) */}
        <button type="button" className="btn-logout" id="upcoming-refresh" disabled={schedulesLoading}
                onClick={() => refreshSchedules(true)}>
          {schedulesLoading ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
      {/* id: lo usa styles.css (#upcoming-body) */}
      <div id="upcoming-body">{body}</div>
    </section>
  );
}
