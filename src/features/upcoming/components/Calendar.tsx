import type { KeyboardEvent } from 'react';
import { platformColor } from '@/components/PlatformTag';
import { dropLabel, dropShortLabel, formatShortDate, isDropSeen, monthGrid, monthTitle } from '../lib/schedule';
import { showColor, type DropEntry } from '../utils/rows';
import { AgendaRow } from './rows';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

interface Props {
  drops: DropEntry[];
  today: string;
  month: string;               // 'YYYY-MM'
  selectedDay: string | null;
  loading: boolean;
  onNav: (nav: 'prev' | 'next' | 'today') => void;
  onSelectDay: (iso: string) => void;
  onOpen: (tmdbId: number) => void;
}

// Vista mensual. En el móvil las celdas solo llevan puntos y, al tocar un día,
// sus lanzamientos salen debajo.
export function Calendar({ drops, today, month, selectedDay, loading, onNav, onSelectDay, onOpen }: Props) {
  const byDate = new Map<string, DropEntry[]>();
  for (const d of drops) {
    const list = byDate.get(d.drop.airDate);
    if (list) list.push(d);
    else byDate.set(d.drop.airDate, [d]);
  }
  const selected = selectedDay?.startsWith(month) ? selectedDay : today.startsWith(month) ? today : null;
  const dayDropsOf = (iso: string) => byDate.get(iso) || [];

  // El día es role="button": que también responda a Enter/Espacio (solo el propio día, no sus chips)
  const onDayKey = (e: KeyboardEvent<HTMLDivElement>, iso: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    onSelectDay(iso);
  };

  return (
    <>
      <div className="cal-nav">
        <button type="button" className="view-btn" aria-label="Mes anterior" onClick={() => onNav('prev')}>‹</button>
        <h3 className="cal-title">{monthTitle(month)}</h3>
        <button type="button" className="view-btn" aria-label="Mes siguiente" onClick={() => onNav('next')}>›</button>
        <button type="button" className="btn-logout" onClick={() => onNav('today')}>Hoy</button>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map(d => <span key={d} className="cal-weekday">{d}</span>)}
        {monthGrid(month).map(({ iso, inMonth }) => {
          const dayDrops = dayDropsOf(iso);
          const classes = ['cal-day', inMonth ? '' : 'other-month', iso === today ? 'today' : '',
            iso === selected ? 'selected' : '', dayDrops.length ? 'has-drops' : ''].filter(Boolean).join(' ');
          return (
            <div key={iso} className={classes} role="button" tabIndex={0}
                 aria-label={`${formatShortDate(iso)}${dayDrops.length ? `, ${dayDrops.length} lanzamientos` : ''}`}
                 onClick={() => onSelectDay(iso)} onKeyDown={e => onDayKey(e, iso)}>
              <span className="cal-num">{Number(iso.slice(8))}</span>
              <div className="cal-chips">
                {/* Estreno de temporada: estrella. Final: bandera (en móvil, un aro alrededor del punto).
                    Una temporada que sale entera el mismo día lleva las dos. */}
                {dayDrops.map(({ drop, row }) => (
                  <button key={`${row.tmdb_id}|${drop.season}`} type="button"
                          className={['cal-chip', drop.premiere || drop.finale ? 'has-icons' : '', drop.finale ? 'finale' : '',
                            isDropSeen(drop, row.seen_season, row.seen_episode) ? 'seen' : ''].filter(Boolean).join(' ')}
                          style={platformColor(showColor(row))}
                          title={`${row.title} · ${dropLabel(drop)}${drop.premiere && !drop.announced ? ' · estreno de temporada' : ''}${drop.finale ? ' · final de temporada' : ''}`}
                          // El chip abre la serie; sin stopPropagation el clic llegaría también al día
                          onClick={e => { e.stopPropagation(); onOpen(row.tmdb_id); }}>
                    <span className="cal-chip-text">{row.title} <b>{dropShortLabel(drop)}</b></span>
                    {drop.premiere && <span className="cal-icon" aria-label="estreno de temporada">★</span>}
                    {drop.finale && <span className="cal-icon" aria-label="final de temporada">⚑</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {loading && drops.length === 0 && <p className="cal-empty">Cargando calendario…</p>}
      {selected && (
        <>
          <h3 className="dialog-section-title upcoming-heading">{formatShortDate(selected, today)}</h3>
          {dayDropsOf(selected).length ? (
            <div className="agenda-list">
              {dayDropsOf(selected).map(d => (
                <AgendaRow key={`${d.row.tmdb_id}|${d.drop.season}`} entry={d} today={today} onOpen={onOpen} />
              ))}
            </div>
          ) : (
            <p className="cal-empty">Nada este día.</p>
          )}
        </>
      )}
    </>
  );
}
