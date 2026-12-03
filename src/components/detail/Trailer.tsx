import { findTrailer } from '@/lib/tmdb';
import type { TMDBVideo } from '@/types/tmdb';

type WithVideos = { videos?: { results: TMDBVideo[] } } | null | undefined;

interface Props {
  title: string;
  details: WithVideos;
  season?: (WithVideos & { season_number: number }) | null;  // si tiene tráiler propio, se usa ese
}

export function Trailer({ title, details, season }: Props) {
  const seasonKey = season ? findTrailer(season) : null;
  const key = seasonKey || findTrailer(details);
  if (!key) return null;
  return (
    <>
      <h3 className="dialog-section-title">{seasonKey ? `Tráiler · Temporada ${season!.season_number}` : 'Tráiler'}</h3>
      <div className="detail-trailer">
        {/* youtube-nocookie: no deja cookies hasta que se da a reproducir.
            YouTube rechaza embeds sin Referer, de ahí el referrerPolicy. */}
        <iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?rel=0`}
                title={`Tráiler de ${title}`} loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
    </>
  );
}
