// Calendario de cada serie seguida, sacado de TMDB y guardado en el navegador
import { readJSON, writeJSON } from '@/lib/storage';
import {
  ENGLISH, fetchSeasonDetails, fetchTVDetails, forgetTVDetails, SEASON_WITH_VIDEOS, tmdbLimit,
} from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import type { TMDBEpisode, TMDBSeasonDetails } from '@/types/tmdb';
import { normalizeShow, seasonsToFetch, todayISO } from '../lib/schedule';
import type { Show } from '../types';

// ---- Caché de calendarios (por navegador) ----
// La serie ya normalizada, 12 h. Son datos públicos de TMDB, no hace falta borrarlos al salir.
const SCHEDULE_TTL = 12 * 60 * 60 * 1000;
const scheduleKey = (tmdbId: number) => `watchlist:schedule:${tmdbId}`;

export function readScheduleCache(tmdbId: number): Show | null {
  const cached = readJSON<{ fetchedAt: number; show: Show }>(scheduleKey(tmdbId));
  if (cached?.show?.loaded && Date.now() - cached.fetchedAt < SCHEDULE_TTL) return cached.show;
  return null;
}

export function writeScheduleCache(show: Show): void {
  writeJSON(scheduleKey(show.tmdbId), { fetchedAt: Date.now(), show });
}

// force: ignora la caché ("Actualizar")
export async function loadSchedule(row: FollowedShow, force: boolean): Promise<Show> {
  if (!force) {
    const cached = readScheduleCache(row.tmdb_id);
    if (cached) return cached;
  } else {
    forgetTVDetails(row.tmdb_id);  // si no, "Actualizar" reutilizaría la ficha en memoria
  }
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
