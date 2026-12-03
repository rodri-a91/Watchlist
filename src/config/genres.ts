import type { MediaType } from '@/types/tmdb';

// Mapeo de IDs de TMDB a nuestros géneros canónicos. Un ID puede mapearse a 1 o 2.
// Cualquier género que se guarde en BBDD debe estar en el CHECK de la tabla (ver README).
const TMDB_MOVIE_GENRES: Record<number, string[]> = {
  28:    ['Acción'],
  12:    ['Aventura'],
  16:    ['Animación'],
  35:    ['Comedia'],
  80:    ['Crimen'],
  99:    ['Documental'],
  18:    ['Drama'],
  10751: ['Familia'],
  14:    ['Fantasía'],
  36:    ['Historia'],
  27:    ['Terror'],
  10402: ['Música'],
  9648:  ['Misterio'],
  10749: ['Romance'],
  878:   ['Ciencia ficción'],
  53:    ['Suspense'],
  10752: ['Bélica'],
  37:    ['Western'],
  // 10770 "Película de TV" descartado
};

const TMDB_TV_GENRES: Record<number, string[]> = {
  10759: ['Acción', 'Aventura'],            // Action & Adventure -> ambos
  16:    ['Animación'],
  35:    ['Comedia'],
  80:    ['Crimen'],
  99:    ['Documental'],
  18:    ['Drama'],
  10751: ['Familia'],
  10762: ['Familia'],                       // Kids -> Familia
  9648:  ['Misterio'],
  10765: ['Ciencia ficción', 'Fantasía'],   // Sci-Fi & Fantasy -> ambos
  10768: ['Bélica'],                        // War & Politics -> Bélica
  37:    ['Western'],
  // News, Reality, Soap, Talk: descartados por no aplicar a una watchlist
};

export function mapTMDBGenres(genreIds: number[] | undefined, mediaType: MediaType): string[] {
  if (!genreIds || genreIds.length === 0) return [];
  const map = mediaType === 'movie' ? TMDB_MOVIE_GENRES : TMDB_TV_GENRES;
  const result = new Set<string>();
  for (const id of genreIds) {
    const names = map[id];
    if (names) names.forEach(n => result.add(n));
  }
  return Array.from(result);
}
