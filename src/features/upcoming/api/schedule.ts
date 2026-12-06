// Calendario de cada serie seguida, sacado de TMDB y guardado en el navegador
import { keysWithPrefix, readJSON, removeKey, writeJSON } from '@/lib/storage';
import {
  ENGLISH, fetchSeasonDetails, fetchTVDetails, forgetTVDetails, SEASON_WITH_VIDEOS, tmdbLimit,
} from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import type { TMDBEpisode, TMDBSeasonDetails } from '@/types/tmdb';
import { normalizeShow, scheduleTTL, seasonsToFetch, todayISO } from '../lib/schedule';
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

export function writeScheduleCache(show: Show): void {
  writeJSON(scheduleKey(show.tmdbId), { fetchedAt: Date.now(), show });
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
// force: "Actualizar", olvida también la ficha que hubiera en memoria
export async function loadSchedule(row: FollowedShow, force: boolean): Promise<Show> {
  if (force) forgetTVDetails(row.tmdb_id);
  const details = await tmdbLimit(() => fetchTVDetails(row.tmdb_id));
  const numbers = seasonsToFetch(details, row.seen_season, todayISO());
  const seasons = await Promise.all(numbers.map(n =>
    tmdbLimit(() => fetchSeasonDetails(row.tmdb_id, n)).catch(() => null)));
  const show = normalizeShow(details, seasons);
  writeScheduleCache(show);
  return show;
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
