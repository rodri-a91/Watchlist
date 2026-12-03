import type { MediaType, TMDBFullDetails, TMDBSeasonDetails } from '@/types/tmdb';
import { Trailer } from './Trailer';

interface Props {
  item: { type: MediaType; title: string; season_number?: number | null };
  details: TMDBFullDetails;
  season?: TMDBSeasonDetails | null;
  withTrailer?: boolean;   // false: la ficha de serie seguida pone el tráiler dentro de cada temporada
}

// Nota, frase, sinopsis, dirección o creación, reparto y tráiler
export function DetailExtra({ item, details, season, withTrailer = true }: Props) {
  // Si es una temporada concreta y tiene sinopsis propia, se usa esa
  const seasonOverview = season?.overview?.trim();
  const overview = seasonOverview || details.overview?.trim();
  const people = item.type === 'movie'
    ? { label: 'Dirección', names: (details.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name) }
    : { label: 'Creación',  names: (details.created_by || []).map(c => c.name) };
  const cast = (details.credits?.cast || []).slice(0, 8);

  return (
    <>
      {details.vote_count! > 0 && (
        <p className="detail-rating"><span className="star">★</span> {details.vote_average!.toFixed(1)}{' '}
          <span className="detail-votes">({details.vote_count!.toLocaleString('es-ES')} votos en TMDB)</span></p>
      )}
      {details.tagline && <p className="detail-tagline">{details.tagline}</p>}

      <h3 className="dialog-section-title">{seasonOverview ? `Sinopsis · Temporada ${item.season_number}` : 'Sinopsis'}</h3>
      <p className="detail-overview">{overview || <em>Sin sinopsis.</em>}</p>

      {people.names.length > 0 && (
        <>
          <h3 className="dialog-section-title">{people.label}</h3>
          <p className="detail-people">{people.names.join(', ')}</p>
        </>
      )}
      {cast.length > 0 && (
        <>
          <h3 className="dialog-section-title">Reparto</h3>
          <p className="detail-people">{cast.map(c => c.name).join(', ')}</p>
        </>
      )}
      {withTrailer && (
        <Trailer title={item.title} details={details} season={season} />
      )}
    </>
  );
}
