import { Fragment } from 'react';
import type { FollowedShow } from '@/types/api';
import { bucketFor, classifyShow, pendingCount, pendingText, statusText } from '../lib/schedule';
import type { Bucket, Show } from '../types';
import { platformColor } from '@/components/PlatformTag';
import { barFor, barLabel, showColor, type DropEntry, type SummaryClass } from '../utils/rows';
import { AgendaRow, EpisodeBar, Thumb } from './rows';

const AGENDA_BUCKETS: [Bucket, string][] = [
  ['past', 'Últimos 7 días'],
  ['today', 'Hoy'],
  ['tomorrow', 'Mañana'],
  ['week', 'Esta semana'],
  ['later', 'Más adelante'],
];
const SUMMARY_GROUPS: [SummaryClass['state'], string][] = [
  ['airing', 'En emisión'],
  ['premiere', 'Próximos estrenos'],
  ['waiting', 'Renovadas'],
  ['unknown', 'Sin datos de TMDB'],
  ['ended', 'Finalizadas'],
];

export interface Entry {
  row: FollowedShow;
  show: Show | null;
}

// Desplegables ("Más adelante", "Finalizadas"): su estado vive en la sección para
// conservarse al cambiar de vista o al marcar "voy por"
export interface GroupsState {
  isOpen: (group: string) => boolean;
  setOpen: (group: string, open: boolean) => void;
}

interface Props {
  entries: Entry[];
  drops: DropEntry[];
  today: string;
  loading: boolean;
  groups: GroupsState;
  onOpen: (tmdbId: number) => void;
}

export function Agenda({ entries, drops, today, loading, groups, onOpen }: Props) {
  const buckets = new Map<Bucket, DropEntry[]>();
  for (const d of drops) {
    const b = bucketFor(d.drop.airDate, today);
    if (!b) continue;
    const list = buckets.get(b);
    if (list) list.push(d);
    else buckets.set(b, [d]);
  }
  const sections = AGENDA_BUCKETS.filter(([key]) => buckets.has(key)).map(([key, label]) => {
    const list = buckets.get(key)!.sort((a, b) => a.drop.airDate.localeCompare(b.drop.airDate));
    const rows = (
      <div className="agenda-list">
        {list.map(d => <AgendaRow key={`${d.row.tmdb_id}|${d.drop.season}|${d.drop.airDate}`} entry={d} today={today} onOpen={onOpen} />)}
      </div>
    );
    // "Más adelante" crece mucho con muchas series: va plegado
    if (key === 'later') {
      return (
        <details key={key} className="summary-group" open={groups.isOpen('later')}
                 onToggle={e => groups.setOpen('later', e.currentTarget.open)}>
          <summary className="dialog-section-title upcoming-heading">{label} <span className="summary-count">{list.length}</span></summary>
          {rows}
        </details>
      );
    }
    return (
      // Fragment: el título y la lista van sueltos dentro de #upcoming-body, como antes
      // (el CSS usa #upcoming-body > .upcoming-heading:first-child)
      <Fragment key={key}>
        <h3 className="dialog-section-title upcoming-heading">{label}</h3>
        {rows}
      </Fragment>
    );
  });

  return (
    <>
      {sections.length > 0 ? sections : (
        <p className="empty-state">
          {loading && drops.length === 0 ? 'Cargando calendario…' : 'Nada en los últimos 7 días ni por delante con fecha.'}
        </p>
      )}
      <Summary entries={entries} today={today} loading={loading} groups={groups} onOpen={onOpen} />
    </>
  );
}

// Resumen por serie, debajo de la agenda
function Summary({ entries, today, loading, groups: openGroups, onOpen }: Omit<Props, 'drops'>) {
  type Item = { row: FollowedShow; show: Show | null; cls: SummaryClass };
  const groups = new Map<SummaryClass['state'], Item[]>();
  for (const { row, show } of entries) {
    if (!show && loading) continue;  // aún cargando
    const cls: SummaryClass = show ? classifyShow(show, today) : { state: 'unknown' };
    const list = groups.get(cls.state);
    if (list) list.push({ row, show, cls });
    else groups.set(cls.state, [{ row, show, cls }]);
  }
  const airDate = (i: Item) => (i.cls.state === 'premiere' ? i.cls.airDate : '');
  groups.get('premiere')?.sort((a, b) => airDate(a).localeCompare(airDate(b)));
  // Renovadas y finalizadas: primero las que tienen menos capítulos pendientes,
  // luego las no empezadas (sin "voy por") y al final las que estoy al día, por orden alfabético
  const pendingOf = ({ row, show }: Item) => pendingCount(show!, row.seen_season, row.seen_episode, today);
  const tier = (n: number | null) => (n == null ? 1 : n === 0 ? 2 : 0);
  const byPending = (a: Item, b: Item) => {
    const pa = pendingOf(a), pb = pendingOf(b);
    return tier(pa) - tier(pb) || (pa ?? 0) - (pb ?? 0)
      || (tier(pa) === 2 ? a.row.title.localeCompare(b.row.title, 'es', { sensitivity: 'base' }) : 0);
  };
  groups.get('waiting')?.sort(byPending);
  groups.get('ended')?.sort(byPending);

  return SUMMARY_GROUPS.filter(([key]) => groups.has(key)).map(([key, label]) => {
    const list = groups.get(key)!;
    const rows = list.map(({ row, show, cls }) => {
      const count = show ? pendingCount(show, row.seen_season, row.seen_episode, today) : null;
      const pending = show && pendingText(count);
      const bar = barFor(cls, row, show, today);
      // En renovadas y finalizadas, las que estoy al día van difuminadas
      const upToDate = (key === 'waiting' || key === 'ended') && count === 0;
      const showText = !bar || cls.state === 'premiere' || cls.state === 'waiting';
      return (
        <button key={row.tmdb_id} type="button" className={`summary-row${upToDate ? ' seen' : ''}`}
                style={platformColor(showColor(row))} onClick={() => onOpen(row.tmdb_id)}>
          <Thumb row={row} />
          <span className="agenda-main">
            <span className="agenda-title">{row.title}</span>
            {showText && <span className="agenda-label">{cls.state === 'unknown' ? '' : statusText(cls, today)}</span>}
            {bar && cls.state !== 'unknown' && <EpisodeBar bar={bar} row={row} text={barLabel(cls, row, today)} />}
          </span>
          {pending && <span className="pending-badge">{pending}</span>}
        </button>
      );
    });
    const title = <>{label} <span className="summary-count">{list.length}</span></>;
    return key === 'ended' ? (
      <details key={key} className="summary-group" open={openGroups.isOpen('ended')}
               onToggle={e => openGroups.setOpen('ended', e.currentTarget.open)}>
        <summary className="dialog-section-title upcoming-heading">{title}</summary>
        <div className="agenda-list">{rows}</div>
      </details>
    ) : (
      <div key={key} className="summary-group">
        <h3 className="dialog-section-title upcoming-heading">{title}</h3>
        <div className="agenda-list">{rows}</div>
      </div>
    );
  });
}
