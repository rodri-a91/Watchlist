import type { TMDBTVDetails } from '@/types/tmdb';

export interface SeasonOption {
  number: number;
  year: number;
  episodeCount: number | undefined;
}

// Temporadas elegibles: sin especiales (season 0) ni temporadas sin fecha de estreno
export function normalizeSeasons(tvDetails: TMDBTVDetails | null | undefined): SeasonOption[] {
  if (!tvDetails?.seasons) return [];
  return tvDetails.seasons
    .filter(s => s.season_number > 0)
    .filter(s => s.air_date)
    .map(s => ({
      number:       s.season_number,
      year:         parseInt(s.air_date!.slice(0, 4), 10),
      episodeCount: s.episode_count,
    }))
    .sort((a, b) => a.number - b.number);
}
