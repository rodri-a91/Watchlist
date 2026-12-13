import { type ComponentType, useEffect, useRef, useState } from 'react';
import { DetailExtra } from '@/components/detail/DetailExtra';
import { DetailHero } from '@/components/detail/DetailHero';
import { Dialog } from '@/components/Dialog';
import { useScrollbarWidth } from '@/hooks/useScrollbarWidth';
import { fetchFullDetails, fetchSeasonDetails, SEASON_WITH_VIDEOS } from '@/lib/tmdb';
import type { WatchlistItem } from '@/types/api';
import type { TMDBFullDetails, TMDBSeasonDetails } from '@/types/tmdb';
import { useWatchlist } from '../hooks/useWatchlist';

// Seguir en Próximos es de otra feature: la app pasa cómo saberlo y cómo cambiarlo
export interface FollowControl {
  isFollowing: (tmdbId: number) => boolean;
  toggle: (item: WatchlistItem) => Promise<unknown>;
}

// Temporadas y capítulos de una serie: también son de Próximos, así que los pasa la app
export type SeasonsView = ComponentType<{
  tmdbId: number;
  title: string;
  details: TMDBFullDetails;
  initialSeason: number | null;
}>;

type Loaded =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; details: TMDBFullDetails; season: TMDBSeasonDetails | null };

interface Props {
  item: WatchlistItem;
  follow?: FollowControl;
  Seasons?: SeasonsView;
  onClose: () => void;
}

export function DetailDialog({ item, follow, Seasons, onClose }: Props) {
  const { toggleWatched, openEditDialog } = useWatchlist();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const contentRef = useRef<HTMLDivElement>(null);
  useScrollbarWidth(contentRef);

  // Primero se pinta lo que ya hay en local; sinopsis, reparto, etc. llegan después
  const { type, tmdb_id, season_number } = item;
  // Serie con bloque de temporadas: la sinopsis y el tráiler de la temporada ya van en él
  const withSeasons = type === 'tv' && !!Seasons;
  useEffect(() => {
    let active = true;  // se cerró o se abrió otro título: la respuesta se descarta
    Promise.all([
      fetchFullDetails(type, tmdb_id),
      season_number != null && !withSeasons
        ? fetchSeasonDetails(tmdb_id, season_number, SEASON_WITH_VIDEOS).catch(() => null)
        : null,
    ]).then(([details, season]) => {
      if (active) setLoaded({ state: 'ready', details, season });
    }, err => {
      console.error(err);
      if (active) setLoaded({ state: 'error' });
    });
    return () => { active = false; };
  }, [type, tmdb_id, season_number, withSeasons]);

  return (
    <Dialog className="dialog detail-dialog" ariaLabel="Ficha del título" onClose={onClose} closeOnBackdrop>
      <div ref={contentRef} className="dialog-content detail-content">
        <button type="button" className="dialog-close detail-close" aria-label="Cerrar" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor"
               strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div>
          <DetailHero item={item} backdropPath={loaded.state === 'ready' ? loaded.details.backdrop_path : null} />
          {/* id: lo usa styles.css (#detail-extra) */}
          <div id="detail-extra">
            {loaded.state === 'loading' && <p className="detail-loading">Cargando ficha…</p>}
            {loaded.state === 'error' && <p className="detail-loading">No se pudo cargar la ficha de TMDB.</p>}
            {loaded.state === 'ready' && (withSeasons ? (
              <>
                <DetailExtra item={item} details={loaded.details} withTrailer={false} />
                <Seasons tmdbId={tmdb_id} title={item.title} details={loaded.details} initialSeason={season_number} />
              </>
            ) : (
              <DetailExtra item={item} details={loaded.details} season={loaded.season} />
            ))}
          </div>
          <div className="detail-actions">
            {item.type === 'tv' && follow && (
              <button type="button" className="btn-ghost" onClick={() => follow.toggle(item)}>
                {follow.isFollowing(item.tmdb_id) ? 'Dejar de seguir' : '+ Seguir en Próximos'}
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={() => toggleWatched(item.id)}>
              {item.watched ? '↺ Marcar como no visto' : '✓ Marcar como visto'}
            </button>
            <button type="button" className="btn-primary" onClick={() => { onClose(); openEditDialog(item.id); }}>
              Editar
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
