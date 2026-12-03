import { useEffect, useMemo, useState } from 'react';
import { loadPrefs, savePrefs, type SortOption, type ViewMode } from '@/lib/prefs';
import { toggledSet } from '@/utils/sets';
import { useWatchlist } from '../hooks/useWatchlist';
import { filterItems, presentGenres, sortItems, type TypeFilter } from '../utils/items';
import { DetailDialog, type FollowControl } from './DetailDialog';
import { Filters } from './Filters';
import { ItemCard } from './ItemCard';

// Las tarjetas solo se animan en la carga inicial, no en cada cambio de filtro
// (la animación más larga: 400 ms de retraso + 300 ms de fundido)
const ANIMATION_MS = 800;

interface Props {
  hidden: boolean;
  follow?: FollowControl;   // botón "Seguir en Próximos" de la ficha
}

export function WatchlistSection({ hidden, follow }: Props) {
  const { items, status, toggleWatched, deleteItem, openEditDialog } = useWatchlist();

  // Preferencias guardadas: se leen una sola vez, al montar
  const [prefs] = useState(loadPrefs);
  const [viewMode, setViewMode] = useState<ViewMode>(prefs.viewMode);
  const [sortBy, setSortBy] = useState<SortOption>(prefs.sortBy);
  const [showWatched, setShowWatched] = useState(prefs.showWatched);
  const [type, setType] = useState<TypeFilter>('all');
  const [platforms, setPlatforms] = useState<Set<string>>(() => new Set());
  const [selectedGenres, setSelectedGenres] = useState<Set<string>>(() => new Set());

  // Activa desde el principio para que las tarjetas ya nazcan con la clase;
  // se quita cuando ha terminado la animación de la carga
  // Ficha abierta (por id: se pinta siempre la versión al día del título)
  const [detailId, setDetailId] = useState<string | null>(null);
  const detailItem = detailId ? items.find(i => i.id === detailId) : undefined;

  const [animateIn, setAnimateIn] = useState(true);
  useEffect(() => {
    if (status !== 'ready') return;
    const t = setTimeout(() => setAnimateIn(false), ANIMATION_MS);
    return () => clearTimeout(t);
  }, [status]);

  // useMemo: solo se recalcula cuando cambian sus dependencias, no en cada render
  const genres = useMemo(() => presentGenres(items), [items]);
  // Un género marcado que ya no tiene títulos deja de contar como filtro
  const activeGenres = useMemo(
    () => new Set([...selectedGenres].filter(g => genres.includes(g))),
    [selectedGenres, genres],
  );
  const visible = useMemo(
    () => sortItems(filterItems(items, { type, showWatched, platforms, genres: activeGenres }), sortBy),
    [items, type, showWatched, platforms, activeGenres, sortBy],
  );

  return (
    <section className="watchlist-section" hidden={hidden}>
      <Filters
        type={type} onTypeChange={setType}
        viewMode={viewMode} onViewModeChange={v => { setViewMode(v); savePrefs({ viewMode: v }); }}
        sortBy={sortBy} onSortChange={s => { setSortBy(s); savePrefs({ sortBy: s }); }}
        showWatched={showWatched} onShowWatchedChange={s => { setShowWatched(s); savePrefs({ showWatched: s }); }}
        platforms={platforms} onTogglePlatform={id => setPlatforms(set => toggledSet(set, id))}
        genres={genres} activeGenres={activeGenres}
        onToggleGenre={g => setSelectedGenres(toggledSet(activeGenres, g))}
      />

      <div className="list-meta">
        <span className="list-count">{visible.length} {visible.length === 1 ? 'título' : 'títulos'}</span>
      </div>

      <div className={`watchlist-grid${viewMode === 'list' ? ' list-view' : ''}${animateIn ? ' animate-in' : ''}`}>
        {status === 'ready' && visible.map((item, i) => (
          <ItemCard key={item.id} item={item} index={i}
                    onOpen={() => setDetailId(item.id)}
                    onEdit={() => openEditDialog(item.id)}
                    onToggleWatched={() => toggleWatched(item.id)}
                    onDelete={() => deleteItem(item.id)} />
        ))}
      </div>
      {status === 'ready' && visible.length === 0 && (
        <p className="empty-state">
          {items.length === 0 ? 'Tu lista está vacía. Busca algo arriba para empezar.' : 'Ningún título coincide con los filtros.'}
        </p>
      )}
      {status === 'loading' && <p className="loading-state">Cargando tu lista…</p>}
      {status === 'error' && (
        <p className="loading-state">No se pudo cargar tu lista. Recarga la página para reintentarlo.</p>
      )}
      {detailItem && (
        <DetailDialog key={detailItem.id} item={detailItem} follow={follow} onClose={() => setDetailId(null)} />
      )}
    </section>
  );
}
