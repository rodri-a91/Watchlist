// Datos de TMDB que se guardan con cada título: duración, capítulos y nota.
// Todas devuelven null si TMDB no tiene el dato o falla.
import { averageEpisodeRuntime, fetchMovieDetails, fetchSeasonDetails, fetchTVDetails, ratingFrom } from '@/lib/tmdb';
import type { MediaType } from '@/types/tmdb';

interface ItemRef {
  type: MediaType;
  tmdb_id: number;
}

// Duración en minutos según el tipo y la temporada
export async function resolveDuration(item: ItemRef, seasonNumber: number | null): Promise<number | null> {
  try {
    if (item.type === 'movie') {
      const details = await fetchMovieDetails(item.tmdb_id);
      return details.runtime || null;
    }

    // Serie: si hay temporada concreta, la media real de esa temporada
    if (seasonNumber != null) {
      const avg = averageEpisodeRuntime(await fetchSeasonDetails(item.tmdb_id, seasonNumber));
      if (avg != null) return avg;
    }

    // Serie completa, o temporada sin episodios con runtime: media general de la serie
    const tvDetails = await fetchTVDetails(item.tmdb_id);
    const generalRuntime = tvDetails.episode_run_time;
    if (Array.isArray(generalRuntime) && generalRuntime.length > 0) return generalRuntime[0];

    // TMDB suele dejar episode_run_time vacío: la media de la última temporada
    // emitida (si no es la que ya se ha consultado arriba)
    const lastSeason = tvDetails.last_episode_to_air?.season_number;
    if (lastSeason != null && lastSeason !== seasonNumber) {
      const avg = averageEpisodeRuntime(await fetchSeasonDetails(item.tmdb_id, lastSeason));
      if (avg != null) return avg;
    }
    return null;
  } catch (err) {
    console.error('Error obteniendo duración:', err);
    return null;
  }
}

// Capítulos de la temporada elegida, o de toda la serie. null para películas
// o si TMDB no lo sabe (las temporadas anunciadas vienen con 0).
export async function resolveEpisodeCount(item: ItemRef, seasonNumber: number | null): Promise<number | null> {
  if (item.type !== 'tv') return null;
  try {
    const tvDetails = await fetchTVDetails(item.tmdb_id);
    if (seasonNumber != null) {
      return tvDetails.seasons?.find(s => s.season_number === seasonNumber)?.episode_count || null;
    }
    return tvDetails.number_of_episodes || null;
  } catch (err) {
    console.error('Error obteniendo capítulos:', err);
    return null;
  }
}

// Nota media actual en TMDB (detalles cacheados)
export async function resolveRating(item: ItemRef): Promise<number | null> {
  try {
    const details = item.type === 'movie'
      ? await fetchMovieDetails(item.tmdb_id)
      : await fetchTVDetails(item.tmdb_id);
    return ratingFrom(details);
  } catch (err) {
    console.error('Error obteniendo nota:', err);
    return null;
  }
}
