import type { TMDBFullDetails, TMDBTVDetails } from '@/types/tmdb';
import { formatDuration, formatEpisodes } from '@/utils/format';

// Años, temporadas, capítulos y duración típica: "Serie · 2019–2023 · 4 temporadas · 36 capítulos · ~50min"
export function showInfoMeta(details: TMDBFullDetails & Partial<TMDBTVDetails>): string[] {
  const first = details.first_air_date?.slice(0, 4);
  const last = details.last_air_date?.slice(0, 4);
  const ended = details.status === 'Ended' || details.status === 'Canceled';
  const meta = ['Serie'];
  if (first) meta.push(!ended ? `${first}–` : last && last !== first ? `${first}–${last}` : first);
  if (details.number_of_seasons) {
    meta.push(`${details.number_of_seasons} ${details.number_of_seasons === 1 ? 'temporada' : 'temporadas'}`);
  }
  if (details.number_of_episodes) meta.push(formatEpisodes(details.number_of_episodes, true));
  const runtime = details.episode_run_time?.[0];
  if (runtime) meta.push(formatDuration(runtime, true));
  return meta;
}
