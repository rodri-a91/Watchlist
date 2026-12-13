import { useEffect, useState } from 'react';
import { DetailExtra } from '@/components/detail/DetailExtra';
import { DetailHero } from '@/components/detail/DetailHero';
import { Trailer } from '@/components/detail/Trailer';
import { fetchFullDetails, TMDB_BACKDROP } from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import type { TMDBFullDetails, TMDBSeasonDetails, TMDBTVDetails } from '@/types/tmdb';
import { fetchSeasonInfo } from '../api/schedule';
import { formatShortDate, todayISO } from '../lib/schedule';
import { episodeCredits, showInfoMeta } from '../utils/showInfo';

type Details = TMDBFullDetails & Partial<TMDBTVDetails>;

// Ficha completa de una serie seguida (misma hoja que el "voy por", con ← para volver)
export function ShowInfo({ row, initialSeason, onBack }: { row: FollowedShow; initialSeason: number | null; onBack: () => void }) {
  const [details, setDetails] = useState<Details | null | 'error'>(null);

  useEffect(() => {
    let active = true;  // se cerró o se volvió atrás mientras tanto
    fetchFullDetails('tv', row.tmdb_id).then(d => { if (active) setDetails(d); }, err => {
      console.error(err);
      if (active) setDetails('error');
    });
    return () => { active = false; };
  }, [row.tmdb_id]);

  const loaded = details && details !== 'error' ? details : null;

  return (
    <>
      <button type="button" className="dialog-close show-back" aria-label="Volver" onClick={onBack}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
      </button>
      <DetailHero item={{ ...row, type: 'tv', year: null, genres: [] }}
                  backdropPath={loaded?.backdrop_path} meta={loaded ? showInfoMeta(loaded) : undefined} />
      {/* id: lo usa styles.css (#show-info-extra) */}
      <div id="show-info-extra" className="show-pad">
        {details === null && <p className="detail-loading">Cargando ficha…</p>}
        {details === 'error' && <p className="detail-loading">No se pudo cargar la ficha de TMDB.</p>}
        {loaded && (
          <>
            <DetailExtra item={{ type: 'tv', title: row.title, season_number: null }} details={loaded} withTrailer={false} />
            <ShowSeasons tmdbId={row.tmdb_id} title={row.title} details={loaded} initialSeason={initialSeason} />
          </>
        )}
      </div>
    </>
  );
}

interface SeasonsProps {
  tmdbId: number;
  title: string;
  details: TMDBFullDetails;
  initialSeason: number | null;
}

// Botones de temporada con sus capítulos. También lo usa la ficha de Mi lista (se lo pasa la app).
export function ShowSeasons({ tmdbId, title, details, initialSeason }: SeasonsProps) {
  const [season, setSeason] = useState(initialSeason);
  const seasons = (('seasons' in details && details.seasons) || []).filter(s => s.season_number > 0);
  // Si la temporada pedida no existe en la ficha, la última
  const current = season != null && seasons.some(s => s.season_number === season)
    ? season : seasons.at(-1)?.season_number ?? null;

  if (seasons.length === 0) return <Trailer title={title} details={details} />;
  return (
    <>
      <h3 className="dialog-section-title">Temporadas</h3>
      <div className="filter-group show-seasons">
        {seasons.map(s => (
          <button key={s.season_number} type="button"
                  className={`chip${s.season_number === current ? ' active' : ''}`}
                  onClick={() => setSeason(s.season_number)}>
            T{s.season_number}
          </button>
        ))}
      </div>
      {current != null && <SeasonInfo key={current} tmdbId={tmdbId} title={title} details={details} number={current} />}
    </>
  );
}

// Sinopsis de la temporada, sus capítulos (desplegables) y su tráiler
function SeasonInfo({ tmdbId, title, details, number }: { tmdbId: number; title: string; details: TMDBFullDetails; number: number }) {
  const [season, setSeason] = useState<TMDBSeasonDetails | null | 'error'>(null);

  useEffect(() => {
    let active = true;
    fetchSeasonInfo(tmdbId, number).then(s => { if (active) setSeason(s); }, err => {
      console.error(err);
      if (active) setSeason('error');
    });
    return () => { active = false; };
  }, [tmdbId, number]);

  if (season === null) return <div id="show-info-season"><p className="detail-loading">Cargando capítulos…</p></div>;
  if (season === 'error') return <div id="show-info-season"><p className="detail-loading">No se pudieron cargar los capítulos.</p></div>;

  const today = todayISO();
  const overview = season.overview?.trim();
  const episodes = season.episodes || [];
  return (
    <div id="show-info-season">
      {overview && <p className="detail-overview show-season-overview">{overview}</p>}
      {episodes.length === 0 ? (
        <p className="detail-loading">TMDB aún no tiene los capítulos de esta temporada.</p>
      ) : (
        // Cada capítulo se despliega con <details>: fotograma, duración, dirección y guion, y sinopsis
        <ol className="episode-list">
          {episodes.map(e => (
            <li key={e.episode_number}>
              <details className="ep-info">
                {/* future: aún sin emitir (o sin fecha), atenuado como en el "voy por" */}
                <summary className={`episode-row${e.air_date && e.air_date <= today ? '' : ' future'}`}>
                  <span className="ep-num">E{e.episode_number}</span>
                  <span className="ep-name">{e.name || `Capítulo ${e.episode_number}`}</span>
                  <span className="ep-date">{e.air_date ? formatShortDate(e.air_date, today) : 'sin fecha'}</span>
                </summary>
                <div className="ep-info-body">
                  {e.still_path && <img className="ep-still" src={TMDB_BACKDROP + e.still_path} alt="" loading="lazy" />}
                  {e.runtime ? <p className="detail-meta">{e.runtime} min</p> : null}
                  {episodeCredits(e).map(c => (
                    <p key={c.label} className="detail-people ep-credit">
                      <span className="ep-credit-label">{c.label}</span> {c.names.join(', ')}
                    </p>
                  ))}
                  <p className="detail-overview">{e.overview?.trim() || <em>Sin sinopsis.</em>}</p>
                </div>
              </details>
            </li>
          ))}
        </ol>
      )}
      <Trailer title={title} details={details} season={season} />
    </div>
  );
}
