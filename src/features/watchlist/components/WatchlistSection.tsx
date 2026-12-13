import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadPrefs, savePrefs, type SortOption, type ViewMode } from '@/lib/prefs';
import type { WatchlistItem } from '@/types/api';
import { toggledSet } from '@/utils/sets';
import { useWatchlist } from '../hooks/useWatchlist';
import { filterItems, presentGenres, sortItems, type TypeFilter } from '../utils/items';
import { DetailDialog, type FollowControl, type SeasonsView } from './DetailDialog';
import { Filters } from './Filters';
import { ItemCard, type WatchPhase } from './ItemCard';

// Las tarjetas solo se animan en la carga inicial, no en cada cambio de filtro
// (la animación más larga: 400 ms de retraso + 300 ms de fundido)
const ANIMATION_MS = 800;

// Al marcar como visto: cae el sello y, si los vistos están ocultos, la tarjeta sale.
// Tienen que cuadrar con stampIn y cardLeave en styles.css.
const STAMP_MS = 800;   // animación del sello + una pausa para verlo
const LEAVE_MS = 300;
const MOVE_MS = 300;    // las demás tarjetas ocupando el hueco

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Posición en pantalla de cada tarjeta (por id)
function cardRects(grid: HTMLElement | null): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>();
  grid?.querySelectorAll<HTMLElement>('[data-id]').forEach(el => rects.set(el.dataset.id!, el.getBoundingClientRect()));
  return rects;
}

interface Props {
  hidden: boolean;
  follow?: FollowControl;   // botón "Seguir en Próximos" de la ficha
  Seasons?: SeasonsView;    // temporadas y capítulos en la ficha de las series
}

export function WatchlistSection({ hidden, follow, Seasons }: Props) {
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
  // ---- Animación al marcar como visto ----
  const [watchPhases, setWatchPhases] = useState<ReadonlyMap<string, WatchPhase>>(() => new Map());
  const phaseTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const gridRef = useRef<HTMLDivElement>(null);
  const flipFrom = useRef<Map<string, DOMRect> | null>(null);  // posiciones antes de quitar una tarjeta

  useEffect(() => {
    const timers = phaseTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  function setPhase(id: string, phase: WatchPhase | null) {
    clearTimeout(phaseTimers.current.get(id));
    setWatchPhases(prev => {
      const next = new Map(prev);
      if (phase) next.set(id, phase);
      else next.delete(id);
      return next;
    });
  }

  function after(id: string, ms: number, fn: () => void) {
    phaseTimers.current.set(id, setTimeout(fn, ms));
  }

  function onToggleWatched(item: WatchlistItem) {
    toggleWatched(item.id);
    // Desmarcar no se anima (y corta la animación si estaba en marcha)
    if (item.watched || reducedMotion()) { setPhase(item.id, null); return; }
    setPhase(item.id, 'stamp');
    const leave = !showWatched;  // con los vistos ocultos, la tarjeta se va al terminar
    after(item.id, STAMP_MS, () => {
      if (!leave) { setPhase(item.id, null); return; }
      setPhase(item.id, 'leaving');
      after(item.id, LEAVE_MS, () => {
        flipFrom.current = cardRects(gridRef.current);
        setPhase(item.id, null);
      });
    });
  }

  // useMemo: la referencia solo cambia cuando cambian las fases
  const keep = useMemo(() => new Set(watchPhases.keys()), [watchPhases]);
  const visible = useMemo(
    () => sortItems(filterItems(items, { type, showWatched, platforms, genres: activeGenres, keep }), sortBy),
    [items, type, showWatched, platforms, activeGenres, keep, sortBy],
  );

  // Técnica FLIP: al quitar una tarjeta, las demás saltan a su nuevo sitio. Justo después
  // de pintar (useLayoutEffect, antes de que se vea) se mide dónde han quedado y se
  // anima cada una desde su posición anterior hasta la nueva.
  useLayoutEffect(() => {
    const from = flipFrom.current;
    if (!from) return;
    flipFrom.current = null;
    if (reducedMotion()) return;
    gridRef.current?.querySelectorAll<HTMLElement>('[data-id]').forEach(el => {
      const before = from.get(el.dataset.id!);
      if (!before) return;
      const now = el.getBoundingClientRect();
      const dx = before.left - now.left;
      const dy = before.top - now.top;
      if (dx || dy) {
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
                   { duration: MOVE_MS, easing: 'ease-out' });
      }
    });
  }, [visible]);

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

      <div ref={gridRef}
           className={`watchlist-grid${viewMode === 'list' ? ' list-view' : ''}${animateIn ? ' animate-in' : ''}`}>
        {status === 'ready' && visible.map((item, i) => (
          <ItemCard key={item.id} item={item} index={i} watchPhase={watchPhases.get(item.id)}
                    onOpen={() => setDetailId(item.id)}
                    onEdit={() => openEditDialog(item.id)}
                    onToggleWatched={() => onToggleWatched(item)}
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
        <DetailDialog key={detailItem.id} item={detailItem} follow={follow} Seasons={Seasons} onClose={() => setDetailId(null)} />
      )}
    </section>
  );
}
