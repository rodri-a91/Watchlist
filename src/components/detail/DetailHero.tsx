import { Fragment } from 'react';
import { PlatformTags } from '@/components/PlatformTag';
import type { PlatformId } from '@/config/platforms';
import { posterURL, TMDB_BACKDROP } from '@/lib/tmdb';
import type { MediaType } from '@/types/tmdb';
import { formatDuration, formatEpisodes } from '@/utils/format';

// Lo mínimo para la cabecera: sirve una fila de Mi lista o una serie seguida
export interface HeroItem {
  type: MediaType;
  title: string;
  poster_path: string | null;
  year?: number | null;
  season_number?: number | null;
  episode_count?: number | null;
  duration_minutes?: number | null;
  genres?: string[];
  platforms?: PlatformId[];
}

interface Props {
  item: HeroItem;
  backdropPath?: string | null;  // llega con la ficha de TMDB; el degradado lo funde con el panel
  // Si se pasa, sustituye a la línea de datos calculada. Cada dato va en un span que
  // no se parte: "5 temporadas" nunca queda en dos líneas
  meta?: string[];
}

// Cabecera de las fichas: póster, título, datos, géneros y plataformas sobre el fondo de TMDB
export function DetailHero({ item, backdropPath, meta }: Props) {
  const metaLine = meta
    ? meta.map((m, i) => <Fragment key={i}>{i > 0 && ' · '}<span className="nowrap">{m}</span></Fragment>)
    : defaultMeta(item).join(' · ');
  return (
    <div className="detail-hero"
         style={backdropPath ? { backgroundImage: `url('${TMDB_BACKDROP + backdropPath}')` } : undefined}>
      <div className="detail-poster"
           style={{ backgroundImage: `url('${item.poster_path ? posterURL(item.poster_path) : ''}')` }} />
      <div className="detail-heading">
        <h2 className="detail-title">{item.title}</h2>
        <p className="detail-meta">{metaLine}</p>
        {item.genres?.length ? <p className="detail-genres">{item.genres.join(' · ')}</p> : null}
        {item.platforms?.length ? <div className="item-platforms"><PlatformTags platforms={item.platforms} /></div> : null}
      </div>
    </div>
  );
}

function defaultMeta(item: HeroItem): string[] {
  const meta = [item.type === 'movie' ? 'Película' : 'Serie', String(item.year ?? '—')];
  if (item.season_number) meta.push(`Temporada ${item.season_number}`);
  if (item.episode_count != null) meta.push(formatEpisodes(item.episode_count, true));
  if (item.duration_minutes != null) meta.push(formatDuration(item.duration_minutes, item.type === 'tv'));
  return meta;
}
