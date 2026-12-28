// Cliente de TMDB: peticiones, cachés en memoria y límite de peticiones simultáneas.
// Lo usan varias features (Mi lista, búsqueda, Próximos), por eso vive en lib/.
import { env } from '@/config/env';
import { PLATFORMS, PROVIDER_REGION, TMDB_PROVIDERS, type PlatformId } from '@/config/platforms';
import type {
  MediaType, TMDBFullDetails, TMDBMovieDetails, TMDBSeasonDetails, TMDBTVDetails, TMDBVideo, TMDBWatchProviders,
} from '@/types/tmdb';

const TMDB_BASE = 'https://api.themoviedb.org/3';
export const TMDB_IMG = 'https://image.tmdb.org/t/p/w300';
export const TMDB_BACKDROP = 'https://image.tmdb.org/t/p/w780';

type Params = Record<string, string>;

// Con el código HTTP, para distinguir "no existe" (404) de un fallo pasajero
export class TMDBError extends Error {
  readonly status: number;
  constructor(status: number) {
    super('Error consultando TMDB');
    this.status = status;
  }
}

export async function tmdbGet<T>(path: string, params: Params = {}, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams({ api_key: env.TMDB_API_KEY, language: 'es-ES', ...params });
  const res = await fetch(`${TMDB_BASE}${path}?${qs}`, { signal });
  if (!res.ok) throw new TMDBError(res.status);
  return res.json() as Promise<T>;
}

// TMDB no siempre tiene la traducción: lo que falte en español se pide en inglés
export const ENGLISH: Params = { language: 'en-US' };

// Para las fichas: la temporada con sus propios vídeos (tráiler de esa temporada)
export const SEASON_WITH_VIDEOS: Params = { append_to_response: 'videos', include_video_language: 'es,en' };

// Cachea la promesa por clave para no repetir la llamada (p. ej. entre abrir el modal y guardar).
// Los errores no se cachean: el siguiente intento vuelve a pedirlo.
function cached<K, T>(cache: Map<K, Promise<T>>, key: K, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key);
  if (!p) {
    p = load();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

// Nota media de TMDB con un decimal, o null si nadie ha votado
export function ratingFrom(r: { vote_average?: number; vote_count?: number } | null | undefined): number | null {
  return r?.vote_count && r.vote_count > 0 ? Math.round((r.vote_average ?? 0) * 10) / 10 : null;
}

// ---- Series ----
const tvDetailsCache = new Map<number, Promise<TMDBTVDetails>>();
export function fetchTVDetails(tmdbId: number): Promise<TMDBTVDetails> {
  return cached(tvDetailsCache, tmdbId, () => tmdbGet<TMDBTVDetails>(`/tv/${tmdbId}`));
}
// "Actualizar" en Próximos: si no, reutilizaría la ficha en memoria
export function forgetTVDetails(tmdbId: number): void {
  tvDetailsCache.delete(tmdbId);
}

export function fetchSeasonDetails(tmdbId: number, seasonNumber: number, params: Params = {}): Promise<TMDBSeasonDetails> {
  return tmdbGet<TMDBSeasonDetails>(`/tv/${tmdbId}/season/${seasonNumber}`, params);
}

// ---- Películas ----
// Cacheado igual que las series: al guardar se usa para la duración y la nota
const movieDetailsCache = new Map<number, Promise<TMDBMovieDetails>>();
export function fetchMovieDetails(tmdbId: number): Promise<TMDBMovieDetails> {
  return cached(movieDetailsCache, tmdbId, () => tmdbGet<TMDBMovieDetails>(`/movie/${tmdbId}`));
}

// ---- Ficha completa: sinopsis, reparto, tráiler… (cacheado por título) ----
const fullDetailsCache = new Map<string, Promise<TMDBFullDetails>>();
export function fetchFullDetails(type: MediaType, tmdbId: number): Promise<TMDBFullDetails> {
  return cached(fullDetailsCache, `${type}:${tmdbId}`, async () => {
    const details = await tmdbGet<TMDBFullDetails>(`/${type}/${tmdbId}`, {
      append_to_response:     'credits,videos',
      include_video_language: 'es,en',
    });
    // Sin sinopsis en español: se usa la inglesa
    if (!details.overview?.trim()) {
      const en = await tmdbGet<TMDBFullDetails>(`/${type}/${tmdbId}`, ENGLISH).catch(() => null);
      if (en?.overview?.trim()) details.overview = en.overview;
    }
    return details;
  });
}

// ---- Plataformas ----
// Donde el título está incluido en la suscripción (o gratis / con anuncios) en España.
// Alquiler y compra no cuentan. Devuelve ids de PLATFORMS, en su orden.
export async function fetchSuggestedPlatforms(type: MediaType, tmdbId: number): Promise<PlatformId[]> {
  const data = await tmdbGet<TMDBWatchProviders>(`/${type}/${tmdbId}/watch/providers`);
  const region = data.results?.[PROVIDER_REGION];
  if (!region) return [];
  const offers = [...(region.flatrate || []), ...(region.ads || []), ...(region.free || [])];
  const ids = new Set(offers.map(o => TMDB_PROVIDERS[o.provider_id]).filter(Boolean));
  return PLATFORMS.map(p => p.id).filter(id => ids.has(id));
}

// ---- Límite de peticiones simultáneas ----
// Con muchas series seguidas, cargar los calendarios supone decenas de llamadas
export function createLimiter(max: number) {
  let active = 0;
  const queue: { fn: () => Promise<unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void }[] = [];
  const next = () => {
    if (active >= max || queue.length === 0) return;
    active++;
    const { fn, resolve, reject } = queue.shift()!;
    fn().then(resolve, reject).finally(() => { active--; next(); });
  };
  return <T,>(fn: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      queue.push({ fn, resolve: v => resolve(v as T), reject });
      next();
    });
}
export const tmdbLimit = createLimiter(6);

// ---- Utilidades ----
export const posterURL = (posterPath: string) => TMDB_IMG + posterPath;

// Duración media de los capítulos de una temporada (en minutos), o null sin datos
export function averageEpisodeRuntime(seasonDetails: TMDBSeasonDetails): number | null {
  const runtimes = (seasonDetails.episodes || [])
    .map(e => e.runtime)
    .filter((r): r is number => typeof r === 'number' && r > 0);
  if (runtimes.length === 0) return null;
  const avg = runtimes.reduce((a, b) => a + b, 0) / runtimes.length;
  return Math.round(avg);
}

// Tráiler de YouTube: preferimos en español y oficial. Devuelve la clave del vídeo o null.
export function findTrailer(details: { videos?: { results: TMDBVideo[] } } | null | undefined): string | null {
  const videos = (details?.videos?.results || [])
    .filter(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
  const score = (v: TMDBVideo) => (v.iso_639_1 === 'es' ? 4 : 0) + (v.type === 'Trailer' ? 2 : 0) + (v.official ? 1 : 0);
  const best = [...videos].sort((a, b) => score(b) - score(a))[0];
  return best?.key ?? null;
}
