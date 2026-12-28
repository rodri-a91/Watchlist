// Calendario de cada serie seguida, sacado de TMDB y guardado en el navegador
import { keysWithPrefix, readJSON, removeKey, writeJSON } from '@/lib/storage';
import {
  ENGLISH, fetchSeasonDetails, fetchTVDetails, forgetTVDetails, SEASON_WITH_VIDEOS, TMDBError, tmdbLimit,
} from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import type { TMDBEpisode, TMDBSeasonDetails } from '@/types/tmdb';
import { keepSeasons, normalizeShow, scheduleTTL, seasonsToFetch, todayISO } from '../lib/schedule';
import type { Show } from '../types';

// ---- Caché de calendarios (por navegador) ----
// La serie ya normalizada. Son datos públicos de TMDB, no hace falta borrarlos al salir.
// Cuánto vale cada una depende de la serie: ver scheduleTTL en lib/schedule.ts.
const SCHEDULE_PREFIX = 'watchlist:schedule:';
const scheduleKey = (tmdbId: number) => `${SCHEDULE_PREFIX}${tmdbId}`;

// También devuelve las caducadas (fresh: false): se pintan mientras llega la versión nueva
export function readScheduleCache(tmdbId: number): { show: Show; fresh: boolean } | null {
  const cached = readJSON<{ fetchedAt: number; show: Show }>(scheduleKey(tmdbId));
  if (!cached?.show?.loaded) return null;
  const fresh = Date.now() - cached.fetchedAt < scheduleTTL(cached.show, todayISO());
  return { show: cached.show, fresh };
}

// fetchedAt 0: se guarda para pintarla, pero cuenta como caducada y se vuelve a pedir
function writeScheduleCache(show: Show, fetchedAt: number): void {
  writeJSON(scheduleKey(show.tmdbId), { fetchedAt, show });
}

// Guarda una serie a la que se le ha añadido una temporada, sin tocar la fecha: el resto
// de sus datos siguen siendo igual de viejos
export function updateScheduleCache(show: Show): void {
  writeScheduleCache(show, readJSON<{ fetchedAt?: number }>(scheduleKey(show.tmdbId))?.fetchedAt ?? 0);
}

export function forgetScheduleCache(tmdbId: number): void {
  removeKey(scheduleKey(tmdbId));
}

// Borra los calendarios de series que ya no sigues (p. ej. dejadas de seguir en otro dispositivo)
export function pruneScheduleCache(followedIds: Set<number>): void {
  for (const key of keysWithPrefix(SCHEDULE_PREFIX)) {
    if (!followedIds.has(Number(key.slice(SCHEDULE_PREFIX.length)))) removeKey(key);
  }
}

// Pide a TMDB el calendario de una serie y lo guarda en la caché.
// previous: la versión que hay en pantalla. Si falla alguna temporada se conservan sus
// capítulos y complete es false: no cuenta como al día y se reintentará.
export async function loadSchedule(
  row: FollowedShow, force: boolean, previous?: Show,
): Promise<{ show: Show; complete: boolean }> {
  // Si no, "Actualizar" (o renovar una caducada) reutilizaría la ficha que hay en memoria
  if (force || previous) forgetTVDetails(row.tmdb_id);
  const details = await tmdbLimit(() => fetchTVDetails(row.tmdb_id));
  const numbers = seasonsToFetch(details, row.seen_season, todayISO());
  const failed: number[] = [];
  const seasons = await Promise.all(numbers.map(n =>
    tmdbLimit(() => fetchSeasonDetails(row.tmdb_id, n)).catch(err => {
      // 404: TMDB no tiene esa temporada (p. ej. la borró). Reintentarlo no serviría de nada
      if (!(err instanceof TMDBError && err.status === 404)) failed.push(n);
      return null;
    })));
  const show = keepSeasons(normalizeShow(details, seasons), previous, failed);
  const complete = failed.length === 0;
  writeScheduleCache(show, complete ? Date.now() : 0);
  return { show, complete };
}

export function fetchSeasonForSchedule(tmdbId: number, seasonNumber: number): Promise<TMDBSeasonDetails> {
  return tmdbLimit(() => fetchSeasonDetails(tmdbId, seasonNumber));
}

// ---- Ficha completa: temporadas con sinopsis, fotos y tráiler ----
// No van a la caché de localStorage: se piden al abrir
const seasonInfoCache = new Map<string, Promise<TMDBSeasonDetails>>();
// Sin traducción, TMDB llama a los capítulos "Episodio 3" (y en inglés, "Episode 3")
const isPlaceholderName = (e: TMDBEpisode, word: string) => !e.name?.trim() || e.name === `${word} ${e.episode_number}`;

// Capítulos sin título o sin sinopsis en español: se rellenan con los ingleses
async function fillEpisodesInEnglish(tmdbId: number, seasonNumber: number, season: TMDBSeasonDetails) {
  const missing = (season.episodes || []).filter(e => !e.overview?.trim() || isPlaceholderName(e, 'Episodio'));
  if (missing.length === 0) return season;
  const en = await tmdbLimit(() => fetchSeasonDetails(tmdbId, seasonNumber, ENGLISH)).catch(() => null);
  const byNumber = new Map((en?.episodes || []).map(e => [e.episode_number, e]));
  for (const e of missing) {
    const enEp = byNumber.get(e.episode_number);
    if (!enEp) continue;
    if (!e.overview?.trim() && enEp.overview?.trim()) e.overview = enEp.overview;
    if (isPlaceholderName(e, 'Episodio') && !isPlaceholderName(enEp, 'Episode')) e.name = enEp.name;
  }
  return season;
}

export function fetchSeasonInfo(tmdbId: number, seasonNumber: number): Promise<TMDBSeasonDetails> {
  const key = `${tmdbId}:${seasonNumber}`;
  let p = seasonInfoCache.get(key);
  if (!p) {
    p = tmdbLimit(() => fetchSeasonDetails(tmdbId, seasonNumber, SEASON_WITH_VIDEOS))
      .then(season => fillEpisodesInEnglish(tmdbId, seasonNumber, season));
    p.catch(() => seasonInfoCache.delete(key));
    seasonInfoCache.set(key, p);
  }
  return p;
}
