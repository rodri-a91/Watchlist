import { PLATFORMS } from '@/config/platforms';
import { platformColor } from '@/components/PlatformTag';
import { SORT_OPTIONS, type SortOption, type ViewMode } from '@/lib/prefs';
import type { TypeFilter } from '../utils/items';

const TYPE_OPTIONS: { id: TypeFilter; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'movie', label: 'Películas' },
  { id: 'tv', label: 'Series' },
];

const SORT_LABELS: Record<SortOption, string> = {
  added_desc:    'Recientes',
  year_desc:     'Año ↓',
  year_asc:      'Año ↑',
  duration_desc: 'Duración ↓',
  duration_asc:  'Duración ↑',
  rating_desc:   'Puntuación ↓',
};

interface Props {
  type: TypeFilter;
  onTypeChange: (type: TypeFilter) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  showWatched: boolean;
  onShowWatchedChange: (show: boolean) => void;
  platforms: Set<string>;
  onTogglePlatform: (id: string) => void;
  genres: string[];               // los presentes en la lista
  activeGenres: Set<string>;
  onToggleGenre: (genre: string) => void;
}

export function Filters(p: Props) {
  return (
    <div className="filters">
      <div className="filter-row">
        <div className="filter-group type-filters" role="group" aria-label="Tipo">
          {TYPE_OPTIONS.map(t => (
            <button key={t.id} className={`chip${p.type === t.id ? ' active' : ''}`}
                    aria-pressed={p.type === t.id} onClick={() => p.onTypeChange(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="right-controls">
          <div className="view-toggle" role="group" aria-label="Vista">
            <button type="button" className={`view-btn${p.viewMode === 'grid' ? ' active' : ''}`}
                    title="Vista rejilla" aria-label="Vista rejilla" onClick={() => p.onViewModeChange('grid')}>
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
                <rect x="1" y="1" width="6" height="6" rx="1" />
                <rect x="9" y="1" width="6" height="6" rx="1" />
                <rect x="1" y="9" width="6" height="6" rx="1" />
                <rect x="9" y="9" width="6" height="6" rx="1" />
              </svg>
            </button>
            <button type="button" className={`view-btn${p.viewMode === 'list' ? ' active' : ''}`}
                    title="Vista lista" aria-label="Vista lista" onClick={() => p.onViewModeChange('list')}>
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
                <rect x="2" y="3" width="12" height="2" rx="1" />
                <rect x="2" y="7" width="12" height="2" rx="1" />
                <rect x="2" y="11" width="12" height="2" rx="1" />
              </svg>
            </button>
          </div>
          <div className="sort-control">
            <label htmlFor="sort-select" className="sort-label">Ordenar</label>
            <select id="sort-select" className="sort-select" value={p.sortBy}
                    onChange={e => p.onSortChange(e.target.value as SortOption)}>
              {SORT_OPTIONS.map(s => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
            </select>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={p.showWatched} onChange={e => p.onShowWatchedChange(e.target.checked)} />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span className="toggle-label">Mostrar vistos</span>
          </label>
        </div>
      </div>
      <div className="filter-group platform-filters" aria-label="Plataforma">
        {PLATFORMS.map(pl => (
          <button key={pl.id} className={`chip platform-chip${p.platforms.has(pl.id) ? ' active' : ''}`}
                  style={platformColor(pl.color)} onClick={() => p.onTogglePlatform(pl.id)}>
            {pl.name}
          </button>
        ))}
      </div>
      <div className="filter-group genre-filters" aria-label="Género" hidden={p.genres.length === 0}>
        {p.genres.map(g => (
          <button key={g} className={`chip genre-chip${p.activeGenres.has(g) ? ' active' : ''}`}
                  onClick={() => p.onToggleGenre(g)}>
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
