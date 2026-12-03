import { PLATFORM_MAP } from '@/config/platforms';
import type { FollowedShow } from '@/types/api';
import { airedInSeason, classifyShow, pendingCount, pendingText, statusText } from '../lib/schedule';
import type { Drop, Show, ShowClass } from '../types';

// Un lanzamiento con su serie: lo que pinta cada fila de la agenda y cada chip del calendario
export interface DropEntry {
  drop: Drop;
  row: FollowedShow;
  show: Show;
}

// Sin plataforma, gris: el dorado (--accent) queda para los capítulos vistos
export function showColor(row: FollowedShow): string {
  return PLATFORM_MAP[row.platforms?.[0]]?.color ?? 'var(--text-muted)';
}

// "quedan 3 · te faltan 2"
export function rowStatus(row: FollowedShow, show: Show, today: string): string {
  const parts: string[] = [];
  const cls = classifyShow(show, today);
  if (cls.state === 'airing' && cls.remaining) parts.push(`quedan ${cls.remaining}`);
  const pending = pendingText(pendingCount(show, row.seen_season, row.seen_episode, today));
  if (pending) parts.push(pending.toLowerCase());
  return parts.join(' · ');
}

export type SummaryClass = ShowClass | { state: 'unknown' };
export interface Bar { season: number; aired: number; total: number }

// Qué temporada pintar como cuadrados, o null para dejar solo el texto:
// en emisión, la temporada en curso; en el resto, la del "voy por". Si esa ya está
// terminada, la siguiente cuando ha empezado a emitirse y, si no, ninguna (estás al día)
export function barFor(cls: SummaryClass, row: FollowedShow, show: Show | null, today: string): Bar | null {
  if (cls.state === 'airing') return cls.total ? { season: cls.season, aired: cls.aired, total: cls.total } : null;
  if (cls.state === 'unknown' || !show || row.seen_season == null) return null;
  let season = show.seasons.find(s => s.number === row.seen_season);
  if (!season?.episodeCount) return null;
  if (row.seen_episode! >= season.episodeCount) {
    const next = show.seasons.find(s => s.number === row.seen_season! + 1);
    if (!next?.episodeCount || airedInSeason(show, next, today) === 0) return null;
    season = next;
  }
  return { season: season.number, aired: airedInSeason(show, season, today), total: season.episodeCount };
}

export function barLabel(cls: ShowClass, row: FollowedShow, today: string): string {
  return cls.state === 'airing'
    ? statusText(cls, today)
    : `${statusText(cls, today)} · vas por T${row.seen_season}E${row.seen_episode}`;
}
