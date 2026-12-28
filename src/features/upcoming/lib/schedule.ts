// ==========================================
// Próximos — lógica pura del calendario de series seguidas
// Sin DOM ni red: lo importan los componentes de Próximos y los tests (npm test)
// ==========================================

import type { TMDBEpisodeRef, TMDBSeasonDetails, TMDBTVDetails } from '@/types/tmdb';
import type { Bucket, Drop, Episode, EpisodeRef, MonthCell, SeasonInfo, Show, ShowClass } from '../types';

// Las fechas van siempre como texto 'YYYY-MM-DD'. En ese formato el orden
// alfabético coincide con el cronológico, así que se comparan con < y >.

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG  = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
                      'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ---- Fechas ----

// Fecha local de hoy. toISOString() daría la fecha en UTC, que en España
// entre medianoche y la 1-2 de la mañana todavía es "ayer".
export function todayISO(now: Date = new Date()): string {
  return toISO(now);
}

function toISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);  // medianoche local
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

// "12 mar"; con el año solo si no es el de hoy: "12 mar 2027"
export function formatShortDate(iso: string, today?: string | null): string {
  const [y, m, d] = iso.split('-').map(Number);
  const base = `${d} ${MONTHS_SHORT[m - 1]}`;
  return today && today.slice(0, 4) === iso.slice(0, 4) ? base : `${base} ${y}`;
}

// ---- Calendario mensual ----

// Celdas de semanas completas (lunes a domingo) que cubren el mes 'YYYY-MM'
export function monthGrid(ym: string): MonthCell[] {
  const [y, m] = ym.split('-').map(Number);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;  // lunes = 0
  const daysInMonth = new Date(y, m, 0).getDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(y, m - 1, 1 - offset + i);
    return { iso: toISO(d), inMonth: d.getMonth() === m - 1 };
  });
}

export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  return toISO(new Date(y, m - 1 + n, 1)).slice(0, 7);
}

export function monthTitle(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}

// ---- Datos de TMDB ----

// Temporadas que hay que pedir a TMDB: la del último capítulo emitido, la del
// próximo, la del puntero "voy por" y las que tienen estreno futuro. Nunca la 0 (especiales).
export function seasonsToFetch(
  details: TMDBTVDetails, seenSeason: number | null | undefined, today: string,
): number[] {
  const nums = new Set<number>();
  const candidates = [
    details.last_episode_to_air?.season_number,
    details.next_episode_to_air?.season_number,
    seenSeason,
  ];
  candidates.forEach(n => { if (n != null && n > 0) nums.add(n); });
  (details.seasons || []).forEach(s => {
    if (s.season_number > 0 && s.air_date && s.air_date > today) nums.add(s.season_number);
  });
  return [...nums].sort((a, b) => a - b);
}

// Serie normalizada a partir de /tv/{id} y de las temporadas pedidas (/tv/{id}/season/{n}).
// `loaded` dice qué temporadas tienen sus capítulos en `episodes`.
export function normalizeShow(
  details: TMDBTVDetails, seasonDetails: (TMDBSeasonDetails | null | undefined)[] = [],
): Show {
  const show: Show = {
    tmdbId:    details.id,
    title:     details.name,
    poster:    details.poster_path ?? null,
    status:    details.status ?? null,
    network:   details.networks?.[0]?.name ?? null,
    seasons:   (details.seasons || [])
      .filter(s => s.season_number > 0)
      .map(s => ({ number: s.season_number, airDate: s.air_date || null, episodeCount: s.episode_count || 0 }))
      .sort((a, b) => a.number - b.number),
    lastAired: episodeRef(details.last_episode_to_air),
    nextToAir: episodeRef(details.next_episode_to_air),
    episodes:  [],
    loaded:    [],
  };
  return seasonDetails
    .filter((s): s is TMDBSeasonDetails => !!s)
    .reduce(mergeSeason, show);
}

function episodeRef(e: TMDBEpisodeRef | null | undefined): EpisodeRef | null {
  return e ? { season: e.season_number, episode: e.episode_number, airDate: e.air_date || null } : null;
}

// Añade (o sustituye) los capítulos de una temporada. Devuelve una serie nueva.
export function mergeSeason(show: Show, seasonDetail: TMDBSeasonDetails): Show {
  const number = seasonDetail.season_number;
  const episodes: Episode[] = (seasonDetail.episodes || []).map(e => ({
    season:  number,
    episode: e.episode_number,
    name:    e.name || '',
    airDate: e.air_date || null,
    type:    e.episode_type || 'standard',  // 'finale' | 'mid_season' | 'standard'
  }));
  return {
    ...show,
    episodes: [...show.episodes.filter(e => e.season !== number), ...episodes]
      .sort((a, b) => a.season - b.season || a.episode - b.episode),
    loaded: [...new Set([...show.loaded, number])].sort((a, b) => a - b),
  };
}

// Recupera de la versión anterior las temporadas que TMDB no ha devuelto esta vez, para que
// un fallo pasajero no vacíe la agenda. Devuelve una serie nueva.
export function keepSeasons(show: Show, previous: Show | undefined, numbers: number[]): Show {
  const kept = numbers.filter(n => previous?.loaded.includes(n) && !show.loaded.includes(n));
  if (!previous || kept.length === 0) return show;
  return {
    ...show,
    episodes: [...show.episodes, ...previous.episodes.filter(e => kept.includes(e.season))]
      .sort((a, b) => a.season - b.season || a.episode - b.episode),
    loaded: [...show.loaded, ...kept].sort((a, b) => a - b),
  };
}

// ---- Lanzamientos ----

// Agrupa los capítulos de una serie que salen el mismo día en un "lanzamiento".
// Así una temporada de Netflix (todos los capítulos a la vez) es un único bloque.
export function groupDrops(show: Show): Drop[] {
  const seasonInfo = new Map(show.seasons.map(s => [s.number, s]));
  const groups = new Map<string, Episode[]>();
  for (const e of show.episodes) {
    if (!e.airDate) continue;
    const key = `${e.season}|${e.airDate}`;
    const group = groups.get(key);
    if (group) group.push(e);
    else groups.set(key, [e]);
  }

  const drops: Drop[] = [...groups.values()].map(eps => {
    const first = eps[0];
    const last = eps[eps.length - 1];
    const total = seasonInfo.get(first.season)?.episodeCount || 0;
    return {
      tmdbId:     show.tmdbId,
      airDate:    first.airDate!,  // solo se agrupan capítulos con fecha
      season:     first.season,
      from:       first.episode,
      to:         last.episode,
      count:      eps.length,
      name:       eps.length === 1 ? first.name : null,
      fullSeason: eps.length > 1 && first.episode === 1 && eps.length >= total,
      premiere:   first.episode === 1,
      finale:     eps.some(e => e.type === 'finale') || (total > 0 && last.episode === total),
      announced:  false,
    };
  });

  // Temporadas aún no emitidas con fecha pero sin capítulos fechados en TMDB:
  // se muestra el estreno igualmente, sin detalle de capítulos
  const dated = new Set(show.episodes.filter(e => e.airDate).map(e => e.season));
  const lastSeason = show.lastAired?.season ?? 0;
  for (const s of show.seasons) {
    if (!s.airDate || dated.has(s.number) || s.number <= lastSeason) continue;
    drops.push({
      tmdbId: show.tmdbId, airDate: s.airDate, season: s.number, from: 1, to: null,
      count: s.episodeCount, name: null, fullSeason: false, premiere: true, finale: false, announced: true,
    });
  }

  return drops.sort((a, b) => a.airDate.localeCompare(b.airDate) || a.season - b.season);
}

const caps = (n: number) => `${n} ${n === 1 ? 'cap' : 'caps'}`;

// Etiqueta larga (agenda): "T2 completa · 8 caps", "T2 · E1–E3", "T2E5 · Título"
export function dropLabel(drop: Drop): string {
  const t = `T${drop.season}`;
  if (drop.announced) return drop.count ? `${t} · estreno · ${caps(drop.count)}` : `${t} · estreno`;
  if (drop.fullSeason) return `${t} completa · ${caps(drop.count)}`;
  if (drop.count > 1) return `${t} · E${drop.from}–E${drop.to}`;
  return drop.name ? `${t}E${drop.from} · ${drop.name}` : `${t}E${drop.from}`;
}

// Etiqueta corta (chips del calendario): "T2 ▣ 8", "T2 E1–3", "T2E5", "T3".
// El estreno (★) y el final (⚑) no van aquí: el calendario los pinta como iconos aparte
export function dropShortLabel(drop: Drop): string {
  const t = `T${drop.season}`;
  if (drop.announced) return t;
  if (drop.fullSeason) return `${t} ▣ ${drop.count}`;
  if (drop.count > 1) return `${t} E${drop.from}–${drop.to}`;
  return `${t}E${drop.from}`;
}

// Bloque de la agenda para una fecha, o null si queda fuera (más de 7 días atrás)
export function bucketFor(iso: string, today: string): Bucket | null {
  if (iso < addDays(today, -7)) return null;
  if (iso < today) return 'past';
  if (iso === today) return 'today';
  if (iso === addDays(today, 1)) return 'tomorrow';
  const daysToSunday = 6 - (fromISO(today).getDay() + 6) % 7;
  if (iso <= addDays(today, daysToSunday)) return 'week';
  return 'later';
}

// ---- Estado de la serie ----

const ENDED_STATUSES = ['Ended', 'Canceled'];

export const STATUS_LABELS: Record<string, string> = {
  'Returning Series': 'En curso',
  'In Production':    'En producción',
  'Planned':          'Planeada',
  'Pilot':            'Piloto',
  'Ended':            'Finalizada',
  'Canceled':         'Cancelada',
};

// Último capítulo emitido de una temporada (su número), con los capítulos cargados
// si los hay y, si no, con lo que dice la ficha de la serie.
export function airedInSeason(
  show: Show, season: Pick<SeasonInfo, 'number' | 'episodeCount'>, today: string,
): number {
  if (show.loaded.includes(season.number)) {
    return show.episodes
      .filter(e => e.season === season.number && e.airDate != null && e.airDate <= today)
      .reduce((max, e) => Math.max(max, e.episode), 0);
  }
  const last = show.lastAired;
  if (!last || season.number > last.season) return 0;
  if (season.number < last.season) return season.episodeCount;
  return last.episode;
}

// airing:   temporada en curso         { season, aired, total, remaining }
// premiere: próxima temporada con fecha { season, airDate }
// waiting:  renovada, sin fecha
// ended:    finalizada o cancelada
export function classifyShow(show: Show, today: string): ShowClass {
  const last = show.lastAired;
  const next = show.nextToAir;

  if (next && last && next.season === last.season) {
    const season = show.seasons.find(s => s.number === last.season)
      ?? { number: last.season, episodeCount: 0 };
    const aired = airedInSeason(show, season, today);
    const total = season.episodeCount || null;
    const remaining = total != null && total > aired ? total - aired : null;
    return { state: 'airing', season: last.season, aired, total, remaining };
  }
  if (next?.airDate) {
    return { state: 'premiere', season: next.season, airDate: next.airDate };
  }
  const upcoming = show.seasons.find(s => s.airDate && s.airDate > today);
  if (upcoming) {
    return { state: 'premiere', season: upcoming.number, airDate: upcoming.airDate! };
  }
  if (show.status && ENDED_STATUSES.includes(show.status)) return { state: 'ended' };
  return { state: 'waiting' };
}

// ---- Caducidad de la caché de calendarios ----

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Cuánto vale el calendario guardado de una serie. Se calcula al leer la caché (no al
// guardarla), así una serie cuyo estreno se acerca pasa sola a refrescarse más a menudo.
// - Algo sale en las próximas 2 semanas (o TMDB tiene un próximo capítulo ya pasado): 12 h
// - Finalizada o cancelada: 14 días (casi nunca cambia)
// - El resto (renovada sin fecha, estreno lejano): 3 días
export function scheduleTTL(show: Show, today: string): number {
  const soon = addDays(today, 14);
  const nextDate = show.nextToAir?.airDate;
  const seasonSoon = show.seasons.some(s => s.airDate && s.airDate >= today && s.airDate <= soon);
  if ((nextDate && nextDate <= soon) || seasonSoon) return 12 * HOUR;
  if (show.status && ENDED_STATUSES.includes(show.status)) return 14 * DAY;
  return 3 * DAY;
}

// Si el "voy por" cubre todos los capítulos del lanzamiento (si cae a mitad, aún queda algo por ver)
export function isDropSeen(
  drop: Pick<Drop, 'season' | 'to'>, seenSeason: number | null | undefined, seenEpisode: number | null | undefined,
): boolean {
  if (seenSeason == null || seenEpisode == null) return false;
  if (seenSeason !== drop.season) return seenSeason > drop.season;
  return drop.to != null && seenEpisode >= drop.to;
}

// Capítulos ya emitidos después del puntero "voy por". null si no hay puntero.
export function pendingCount(
  show: Show, seenSeason: number | null | undefined, seenEpisode: number | null | undefined, today: string,
): number | null {
  if (seenSeason == null || seenEpisode == null) return null;
  let total = 0;
  for (const s of show.seasons) {
    if (s.number < seenSeason) continue;
    const aired = airedInSeason(show, s, today);
    total += s.number === seenSeason ? Math.max(0, aired - seenEpisode) : aired;
  }
  return total;
}

// "T1 · 5/8 episodios", "T3 · 12 mar", "Renovada", "Finalizada"
export function statusText(cls: ShowClass, today: string): string {
  switch (cls.state) {
    case 'airing': {
      if (cls.total) return `T${cls.season} · ${cls.aired}/${cls.total} episodios`;
      return `T${cls.season} · ${cls.aired} ${cls.aired === 1 ? 'episodio' : 'episodios'}`;
    }
    case 'premiere': return `T${cls.season} · ${formatShortDate(cls.airDate, today)}`;
    case 'waiting':  return 'Renovada';
    case 'ended':    return 'Finalizada';
  }
}

// null sin puntero: en ese caso no se muestra nada
export function pendingText(n: number | null): string | null {
  if (n == null) return null;
  if (n === 0) return 'Al día';
  return n === 1 ? 'Te falta 1' : `Te faltan ${n}`;
}
