// Preferencias por navegador: vista, orden, "Mostrar vistos", pestaña y vista de Próximos.
// Cada parte de la app guarda solo lo suyo; savePrefs mezcla con lo que ya había.
import { readJSON, writeJSON } from './storage';

const PREFS_KEY = 'watchlist:prefs';

export const SORT_OPTIONS = ['added_desc', 'year_desc', 'year_asc', 'duration_desc', 'duration_asc', 'rating_desc'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
export type ViewMode = 'grid' | 'list';
export type Tab = 'list' | 'upcoming';
export type UpcomingView = 'agenda' | 'calendar';

export interface Prefs {
  viewMode: ViewMode;
  sortBy: SortOption;
  showWatched: boolean;
  tab: Tab;
  upcomingView: UpcomingView;
}

const DEFAULTS: Prefs = {
  viewMode: 'grid',
  sortBy: 'added_desc',
  showWatched: false,
  tab: 'list',
  upcomingView: 'agenda',
};

// Lo guardado puede venir de una versión anterior o estar a medias: se valida campo a campo
export function loadPrefs(): Prefs {
  const p = readJSON<Partial<Record<keyof Prefs, unknown>>>(PREFS_KEY) ?? {};
  return {
    viewMode:     p.viewMode === 'grid' || p.viewMode === 'list' ? p.viewMode : DEFAULTS.viewMode,
    sortBy:       SORT_OPTIONS.includes(p.sortBy as SortOption) ? (p.sortBy as SortOption) : DEFAULTS.sortBy,
    showWatched:  typeof p.showWatched === 'boolean' ? p.showWatched : DEFAULTS.showWatched,
    tab:          p.tab === 'list' || p.tab === 'upcoming' ? p.tab : DEFAULTS.tab,
    upcomingView: p.upcomingView === 'agenda' || p.upcomingView === 'calendar' ? p.upcomingView : DEFAULTS.upcomingView,
  };
}

export function savePrefs(changes: Partial<Prefs>): void {
  writeJSON(PREFS_KEY, { ...loadPrefs(), ...changes });
}
