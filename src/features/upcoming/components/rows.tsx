import { platformColor, PlatformTags } from '@/components/PlatformTag';
import { posterURL } from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import { dropLabel, formatShortDate, isDropSeen } from '../lib/schedule';
import { rowStatus, showColor, type Bar, type DropEntry } from '../utils/rows';

export function Thumb({ row }: { row: FollowedShow }) {
  return <span className="upcoming-thumb"
               style={row.poster_path ? { backgroundImage: `url('${posterURL(row.poster_path)}')` } : undefined} />;
}

// Fila de la agenda (y de la lista del día en el calendario)
export function AgendaRow({ entry, today, onOpen }: { entry: DropEntry; today: string; onOpen: (tmdbId: number) => void }) {
  const { drop, row, show } = entry;
  const tags = [drop.premiere && !drop.fullSeason ? 'estreno' : '', drop.finale && !drop.fullSeason ? 'final' : ''].filter(Boolean);
  const status = rowStatus(row, show, today);
  return (
    <button type="button" className={`agenda-row${isDropSeen(drop, row.seen_season, row.seen_episode) ? ' seen' : ''}`}
            style={platformColor(showColor(row))} onClick={() => onOpen(row.tmdb_id)}>
      <Thumb row={row} />
      <span className="agenda-main">
        <span className="agenda-title">{row.title}</span>
        <span className="agenda-label">{dropLabel(drop)}{tags.map(t => <span key={t} className="drop-tag">{t}</span>)}</span>
        {status && <span className="agenda-status">{status}</span>}
      </span>
      <span className="agenda-side">
        <span className="agenda-date">{formatShortDate(drop.airDate, today)}</span>
        <span className="item-platforms"><PlatformTags platforms={row.platforms} /></span>
      </span>
    </button>
  );
}

// Temporada como cuadrados: dorados los vistos (según "voy por"), en el color de la
// plataforma los emitidos sin ver y vacíos los que faltan por emitir
export function EpisodeBar({ bar, row, text }: { bar: Bar; row: FollowedShow; text: string }) {
  const seenUpTo = row.seen_season == null || row.seen_season < bar.season ? 0
    : row.seen_season > bar.season ? bar.total
    : row.seen_episode!;
  return (
    <span className="episode-bar" role="img" aria-label={text} title={text}>
      <span className="episode-bar-season">T{bar.season}</span>
      {Array.from({ length: bar.total }, (_, i) => {
        const state = i < Math.min(seenUpTo, bar.aired) ? ' seen' : i < bar.aired ? ' aired' : '';
        return <span key={i} className={`ep-square${state}`} />;
      })}
    </span>
  );
}
