import { mapTMDBGenres } from '@/config/genres';
import { ratingFrom, tmdbGet } from '@/lib/tmdb';
import type { MediaType, TMDBSearchResult } from '@/types/tmdb';

// Un resultado de búsqueda con la forma de una fila de la lista
export interface SearchItem {
  tmdb_id: number;
  type: MediaType;
  title: string;
  poster_path: string | null;
  year: number;
  genres: string[];
  rating: number | null;
}

// onlySeries: busca solo series. Filtrarlas después no basta: con un título muy usado
// (p. ej. "batman") las películas ocupan casi toda la página de resultados.
export async function searchTMDB(query: string, onlySeries: boolean, signal?: AbortSignal): Promise<SearchItem[]> {
  const data = await tmdbGet<{ results: TMDBSearchResult[] }>(
    onlySeries ? '/search/tv' : '/search/multi', { query, include_adult: 'false' }, signal);
  return data.results
    .map(r => (onlySeries ? { ...r, media_type: 'tv' as const } : r))  // /search/tv no trae media_type
    .filter(r => r.media_type === 'movie' || r.media_type === 'tv')
    .filter(r => r.poster_path)                       // sin póster, fuera
    .filter(r => r.release_date || r.first_air_date)  // sin año, fuera
    .slice(0, 12)
    .map(normalizeTMDBItem);
}

function normalizeTMDBItem(r: TMDBSearchResult): SearchItem {
  const date = (r.release_date || r.first_air_date)!;
  const type = r.media_type as MediaType;
  return {
    tmdb_id:     r.id,
    type,
    title:       (r.title || r.name)!,
    poster_path: r.poster_path ?? null,
    year:        parseInt(date.slice(0, 4), 10),
    genres:      mapTMDBGenres(r.genre_ids, type),
    rating:      ratingFrom(r),
  };
}
