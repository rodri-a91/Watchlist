import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { PlatformTags } from '@/components/PlatformTag';
import { useScrollbarWidth } from '@/hooks/useScrollbarWidth';
import { posterURL } from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import { useFollowed } from '../hooks/useFollowed';
import {
  classifyShow, formatShortDate, pendingCount, pendingText, STATUS_LABELS, statusText, todayISO,
} from '../lib/schedule';
import { ShowInfo } from './ShowInfo';

type View = 'pointer' | 'info';   // fijar "voy por" | ficha completa

// Hoja de una serie seguida: capítulos por temporada para marcar por dónde vas
export function ShowDialog({ row, onClose }: { row: FollowedShow; onClose: () => void }) {
  const { schedules, schedulesLoading, ensureSeasonLoaded, setSeenPointer, unfollowShow } = useFollowed();
  const show = schedules.get(row.tmdb_id);
  const [view, setView] = useState<View>('pointer');
  // Temporada que enseña la lista: la del "voy por", la última emitida o la última
  const [season, setSeason] = useState<number | null>(
    () => row.seen_season ?? show?.lastAired?.season ?? show?.seasons.at(-1)?.number ?? null);
  const contentRef = useRef<HTMLDivElement>(null);
  useScrollbarWidth(contentRef);

  useEffect(() => { ensureSeasonLoaded(row.tmdb_id, season); }, [ensureSeasonLoaded, row.tmdb_id, season]);

  function changeView(next: View) {
    setView(next);
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }

  async function unfollow() {
    if (await unfollowShow(row.tmdb_id)) onClose();
  }

  return (
    <Dialog className="dialog show-dialog" ariaLabel="Ficha de la serie" onClose={onClose} closeOnBackdrop>
      <div ref={contentRef} className="dialog-content show-content">
        <button type="button" className="dialog-close detail-close" aria-label="Cerrar" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div>
          {view === 'info' ? (
            <ShowInfo row={row} initialSeason={season} onBack={() => changeView('pointer')} />
          ) : (
            <>
              <ShowHeader row={row} meta={show ? [show.network, STATUS_LABELS[show.status ?? ''] ?? show.status] : []}
                          onInfo={() => changeView('info')} />
              {show ? (
                <PointerBody row={row} season={season} onSeason={setSeason}
                             onEpisode={ep => setSeenPointer(row.tmdb_id, season, ep)} />
              ) : (
                <p className="detail-loading show-pad">
                  {schedulesLoading ? 'Cargando capítulos…' : 'No se pudieron cargar los datos de TMDB.'}
                </p>
              )}
              <div className="detail-actions">
                {row.seen_season != null && (
                  <button type="button" className="btn-ghost" onClick={() => setSeenPointer(row.tmdb_id, null, null)}>
                    Quitar marca
                  </button>
                )}
                <button type="button" className="btn-ghost btn-danger" onClick={unfollow}>Dejar de seguir</button>
              </div>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}

// Póster y título abren la ficha completa
function ShowHeader({ row, meta, onInfo }: { row: FollowedShow; meta: (string | null)[]; onInfo: () => void }) {
  const parts = meta.filter(Boolean);
  return (
    <div className="show-header">
      <button type="button" className="mini-poster show-info-link" tabIndex={-1} aria-hidden="true" onClick={onInfo}
              style={{ backgroundImage: `url('${row.poster_path ? posterURL(row.poster_path) : ''}')` }} />
      <div className="show-heading">
        <h2 className="detail-title">
          <button type="button" className="show-info-link" aria-label={`Ver la ficha de ${row.title}`} onClick={onInfo}>
            {row.title} <span className="show-info-arrow">›</span>
          </button>
        </h2>
        {parts.length > 0 && <p className="detail-meta">{parts.join(' · ')}</p>}
        <div className="item-platforms"><PlatformTags platforms={row.platforms} /></div>
      </div>
    </div>
  );
}

interface PointerProps {
  row: FollowedShow;
  season: number | null;
  onSeason: (n: number) => void;
  onEpisode: (episode: number) => void;
}

function PointerBody({ row, season, onSeason, onEpisode }: PointerProps) {
  const { schedules } = useFollowed();
  const show = schedules.get(row.tmdb_id)!;
  const today = todayISO();
  const pending = pendingCount(show, row.seen_season, row.seen_episode, today);
  const episodes = show.episodes.filter(e => e.season === season);

  let list;
  if (season == null || !show.loaded.includes(season)) {
    list = <p className="detail-loading">Cargando capítulos…</p>;
  } else if (episodes.length === 0) {
    list = <p className="detail-loading">TMDB aún no tiene los capítulos de esta temporada.</p>;
  } else {
    list = (
      <ol className="episode-list">
        {episodes.map(e => {
          const aired = !!e.airDate && e.airDate <= today;
          const seen = row.seen_season != null && (e.season < row.seen_season
            || (e.season === row.seen_season && e.episode <= row.seen_episode!));
          const current = e.season === row.seen_season && e.episode === row.seen_episode;
          const tag = e.type === 'finale' ? 'final' : e.type === 'mid_season' ? 'mitad de temporada' : '';
          const cls = ['episode-row', aired ? 'aired' : 'future', seen ? 'seen' : '', current ? 'current' : ''].filter(Boolean).join(' ');
          return (
            <li key={e.episode}>
              <button type="button" className={cls} disabled={!aired} onClick={() => onEpisode(e.episode)}>
                <span className="ep-num">E{e.episode}</span>
                <span className="ep-name">{e.name || `Capítulo ${e.episode}`}{tag && <span className="drop-tag">{tag}</span>}</span>
                <span className="ep-date">{e.airDate ? formatShortDate(e.airDate, today) : 'sin fecha'}</span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div className="show-pad">
      <p className="show-status">{statusText(classifyShow(show, today), today)}</p>
      {row.seen_season != null && (
        <p className="show-pointer">
          Vas por <strong>T{row.seen_season}E{row.seen_episode}</strong> · {pendingText(pending)}
        </p>
      )}
      <div className="filter-group show-seasons">
        {show.seasons.map(s => (
          <button key={s.number} type="button" className={`chip${s.number === season ? ' active' : ''}`}
                  onClick={() => onSeason(s.number)}>
            T{s.number}
          </button>
        ))}
      </div>
      {list}
    </div>
  );
}
