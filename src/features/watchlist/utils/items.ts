import type { SortOption } from '@/lib/prefs';
import type { WatchlistItem } from '@/types/api';
import type { MediaType } from '@/types/tmdb';

export type TypeFilter = 'all' | MediaType;

export function itemLabel(item: Pick<WatchlistItem, 'title' | 'season_number'>): string {
  return item.season_number ? `${item.title} (T${item.season_number})` : item.title;
}

export interface Filters {
  type: TypeFilter;
  showWatched: boolean;
  platforms: Set<string>;
  genres: Set<string>;
  // Vistos que se muestran aunque showWatched sea false (los que están animando su salida)
  keep?: ReadonlySet<string>;
}

export function filterItems(items: WatchlistItem[], f: Filters): WatchlistItem[] {
  return items.filter(item => {
    if (f.type !== 'all' && item.type !== f.type) return false;
    if (!f.showWatched && item.watched && !f.keep?.has(item.id)) return false;
    if (f.platforms.size > 0 && !item.platforms?.some(p => f.platforms.has(p))) return false;
    if (f.genres.size > 0 && !item.genres?.some(g => f.genres.has(g))) return false;
    return true;
  });
}

// Los que no tienen el dato (duración, nota) van siempre al final
function nullsLast(a: number | null, b: number | null, compare: (a: number, b: number) => number): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return compare(a, b);
}

// Devuelve una copia ordenada (sort() cambia el array original)
export function sortItems(items: WatchlistItem[], sortBy: SortOption): WatchlistItem[] {
  return [...items].sort((a, b) => {
    switch (sortBy) {
      case 'year_desc':     return b.year - a.year;
      case 'year_asc':      return a.year - b.year;
      case 'duration_desc': return nullsLast(a.duration_minutes, b.duration_minutes, (x, y) => y - x);
      case 'duration_asc':  return nullsLast(a.duration_minutes, b.duration_minutes, (x, y) => x - y);
      case 'rating_desc':   return nullsLast(a.rating, b.rating, (x, y) => y - x);
      case 'added_desc':    return (b.added_at || '').localeCompare(a.added_at || '');
    }
  });
}

// Géneros presentes en la lista, en orden alfabético español
export function presentGenres(items: WatchlistItem[]): string[] {
  const present = new Set<string>();
  items.forEach(item => (item.genres || []).forEach(g => present.add(g)));
  return [...present].sort((a, b) => a.localeCompare(b, 'es'));
}

// Distintivo para un resultado de búsqueda que ya está en la lista, o null.
// Para series con temporadas sueltas indica cuáles: "T1 · T3 en tu lista".
export function inListLabel(items: WatchlistItem[], item: { tmdb_id: number; type: MediaType }): string | null {
  const entries = items.filter(i => i.tmdb_id === item.tmdb_id && i.type === item.type);
  if (entries.length === 0) return null;
  if (entries.some(i => i.season_number == null)) return 'En tu lista';
  const seasons = entries.map(i => i.season_number!).sort((a, b) => a - b);
  return `${seasons.map(n => `T${n}`).join(' · ')} en tu lista`;
}
