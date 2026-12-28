import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/components/toast/useToast';
import { useOnReturn } from '@/hooks/useOnReturn';
import { ROW_GONE } from '@/lib/expectRow';
import { createRowWriter } from '@/lib/rowWriter';
import type { WatchlistItem } from '@/types/api';
import { deleteItemRow, fetchItems, insertItem, restoreItemRow, updateItemRow, type NewItem } from '../api/items';
import { itemLabel } from '../utils/items';
import { resolveDuration, resolveEpisodeCount, resolveRating } from '../utils/resolve';
import { WatchlistContext, type LoadStatus } from '../watchlist-context';
import { PlatformDialog, type AddCandidate, type DialogTarget, type SavedFields } from './PlatformDialog';

// Rellena la duración, los capítulos y la nota de los títulos que no los tienen
// (p. ej. guardados antes de que existieran esos cálculos). Cada título se intenta
// como mucho una vez por carga de página.
const backfillTried = new Set<string>();
const missingDuration = (i: WatchlistItem) => i.duration_minutes == null;
const missingEpisodes = (i: WatchlistItem) => i.type === 'tv' && i.episode_count == null;
const missingRating   = (i: WatchlistItem) => i.rating == null;

const UNDO_MS = 5000;
// Al borrar, la tarjeta siguiente ocupa el hueco al momento: sin esta pausa, un doble clic
// en ✕ borraría dos títulos
const DELETE_PAUSE_MS = 400;

interface Props {
  children: ReactNode;
  // Avisa a quien monta la lista de que se ha añadido un título (la app lo usa
  // para limpiar el buscador y seguir las series en Próximos)
  onItemAdded?: (item: WatchlistItem) => void;
}

// La lista del usuario y todas las operaciones sobre ella. Los cambios son optimistas:
// se ven al momento y, si Supabase falla, se deshacen. También monta el diálogo de
// añadir/editar, que se abre desde el buscador y desde las tarjetas.
export function WatchlistProvider({ children, onItemAdded }: Props) {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [dialog, setDialog] = useState<DialogTarget | null>(null);
  // Siempre la última versión de la función que pasa la app, sin tener que recrear addItem
  const onItemAddedRef = useRef(onItemAdded);
  onItemAddedRef.current = onItemAdded;
  const [status, setStatus] = useState<LoadStatus>('loading');
  const showToast = useToast();

  // Copia siempre al día de `items` para el código asíncrono (backfill, deshacer),
  // que si no vería la lista del momento en que empezó
  const itemsRef = useRef(items);
  itemsRef.current = items;
  // Actualiza las dos a la vez, sin esperar a que React repinte
  const changeItems = useCallback((change: (list: WatchlistItem[]) => WatchlistItem[]) => {
    itemsRef.current = change(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  const [writer] = useState(() => createRowWriter<WatchlistItem>());

  const backfill = useCallback(async () => {
    const pending = itemsRef.current.filter(i =>
      (missingDuration(i) || missingEpisodes(i) || missingRating(i)) && !backfillTried.has(i.id));
    // De uno en uno para no saturar TMDB
    for (const item of pending) {
      backfillTried.add(item.id);
      const season = item.season_number;
      const [duration, episodes, rating] = await Promise.all([
        missingDuration(item) ? resolveDuration(item, season) : null,
        missingEpisodes(item) ? resolveEpisodeCount(item, season) : null,
        missingRating(item)   ? resolveRating(item) : null,
      ]);
      // Puede haberse editado o borrado mientras se esperaba a TMDB
      const current = itemsRef.current.find(i => i.id === item.id);
      if (!current || current.season_number !== season) continue;
      const updates: Partial<WatchlistItem> = {};
      if (duration != null && missingDuration(current)) updates.duration_minutes = duration;
      if (episodes != null && missingEpisodes(current)) updates.episode_count = episodes;
      if (rating != null && missingRating(current))     updates.rating = rating;
      if (Object.keys(updates).length === 0) continue;
      const { error } = await updateItemRow(item.id, updates);
      if (error) { console.error('Error guardando duración/capítulos:', error); continue; }
      changeItems(list => list.map(i => (i.id === item.id ? { ...i, ...updates } : i)));
    }
  }, [changeItems]);

  // quiet: relectura con la lista ya en pantalla. Si falla o algo ha cambiado mientras
  // tanto, se queda lo que había.
  const load = useCallback(async ({ quiet = false } = {}) => {
    const before = itemsRef.current;
    const { data, error } = await fetchItems();
    if (error) {
      console.error(error);
      if (!quiet) setStatus('error');
      return;
    }
    if (quiet && (writer.busy() || itemsRef.current !== before)) return;
    changeItems(() => data ?? []);
    setStatus('ready');
    backfill();
  }, [backfill, changeItems, writer]);

  useEffect(() => { load(); }, [load]);
  useOnReturn(() => { if (!writer.busy()) load({ quiet: true }); });

  const addItem = useCallback(async (item: NewItem) => {
    // Comprobación local antes de llamar al servidor (considera la temporada)
    const duplicate = itemsRef.current.some(i =>
      i.tmdb_id === item.tmdb_id && i.type === item.type && i.season_number === item.season_number);
    if (duplicate) {
      alert(`"${itemLabel(item)}" ya está en tu lista.`);
      return null;
    }
    const { data, error } = await insertItem(item);
    if (error) {
      // 23505 = unique_violation en PostgreSQL (red de seguridad por si el chequeo local falla)
      alert(error.code === '23505' ? `"${itemLabel(item)}" ya está en tu lista.` : 'Error: ' + error.message);
      return null;
    }
    changeItems(list => [data, ...list]);
    onItemAddedRef.current?.(data);
    return data;
  }, [changeItems]);

  // Cambia un título al momento y lo guarda. Si falla, vuelve a lo último guardado
  const saveItem = useCallback(async (item: WatchlistItem, updates: Partial<WatchlistItem>) => {
    changeItems(list => list.map(i => (i.id === item.id ? { ...i, ...updates } : i)));
    const { error, revert } = await writer.write(item, updates, () => updateItemRow(item.id, updates));
    if (error) {
      changeItems(list => list.map(i => (i.id === item.id ? { ...i, ...revert } : i)));
      alert(error.code === '23505' ? 'Ya tienes esa temporada en tu lista.' : 'Error: ' + error.message);
      if (error.code === ROW_GONE) load({ quiet: true });
    }
    return !error;
  }, [changeItems, load, writer]);

  // Devuelve true si se ha guardado
  const updateItem = useCallback(async (id: string, updates: Partial<WatchlistItem>) => {
    const before = itemsRef.current.find(i => i.id === id);
    return before ? saveItem(before, updates) : false;
  }, [saveItem]);

  const toggleWatched = useCallback(async (id: string) => {
    const item = itemsRef.current.find(i => i.id === id);
    if (!item) return;
    const watched = !item.watched;
    if (!await saveItem(item, { watched })) return;
    showToast(watched ? `"${itemLabel(item)}" ha sido vista` : `"${itemLabel(item)}" ya no está vista`);
  }, [saveItem, showToast]);

  // Borrados que "Deshacer" puede recuperar. El aviso es uno solo, así que si se borran
  // varios títulos seguidos se acumulan aquí y vuelven todos juntos.
  const undoable = useRef<{ item: WatchlistItem; index: number }[]>([]);
  const undoTimer = useRef<number | undefined>(undefined);
  const lastDelete = useRef(0);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const undoDeletes = useCallback(async () => {
    const batch = undoable.current;
    undoable.current = [];
    // Del último al primero: cada uno encuentra la lista como estaba al borrarlo
    changeItems(list => batch.reduceRight(
      (l, { item, index }) => [...l.slice(0, index), item, ...l.slice(index)], list));
    const results = await Promise.all(batch.map(({ item }) => restoreItemRow(item)));
    const failed = new Set<WatchlistItem>();
    batch.forEach(({ item }, i) => {
      const { error } = results[i];
      if (!error) return;
      failed.add(item);
      alert(error.code === '23505' ? `"${itemLabel(item)}" ya está en tu lista.` : 'Error: ' + error.message);
    });
    if (failed.size > 0) changeItems(list => list.filter(i => !failed.has(i)));
    const restored = batch.filter(({ item }) => !failed.has(item));
    if (restored.length === 1) showToast(`"${itemLabel(restored[0].item)}" ha vuelto a tu lista`);
    else if (restored.length > 1) showToast(`${restored.length} títulos han vuelto a tu lista`);
  }, [changeItems, showToast]);

  // Sin confirm(): se borra al momento y el aviso ofrece "Deshacer" unos segundos
  const deleteItem = useCallback(async (id: string) => {
    if (Date.now() - lastDelete.current < DELETE_PAUSE_MS) return;
    lastDelete.current = Date.now();
    const index = itemsRef.current.findIndex(i => i.id === id);
    if (index === -1) return;
    const item = itemsRef.current[index];
    changeItems(list => list.filter(i => i.id !== id));
    const { error } = await deleteItemRow(id);
    if (error) { alert('Error: ' + error.message); load(); return; }
    undoable.current.push({ item, index });
    clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => { undoable.current = []; }, UNDO_MS + 300);  // + el fundido del aviso
    const count = undoable.current.length;
    showToast(count === 1 ? `"${itemLabel(item)}" ha sido eliminada` : `${count} títulos eliminados`, {
      duration: UNDO_MS,
      action: { label: count === 1 ? 'Deshacer' : 'Deshacer todo', onClick: undoDeletes },
    });
  }, [changeItems, load, showToast, undoDeletes]);

  const openAddDialog = useCallback((item: AddCandidate) => setDialog({ mode: 'add', item }), []);
  const openEditDialog = useCallback((id: string) => {
    const item = itemsRef.current.find(i => i.id === id);
    if (item) setDialog({ mode: 'edit', item });
  }, []);

  async function saveDialog(target: DialogTarget, fields: SavedFields) {
    if (target.mode === 'add') return (await addItem({ ...target.item, ...fields })) != null;
    return updateItem(target.item.id, fields);
  }

  const value = useMemo(
    () => ({ items, status, addItem, updateItem, toggleWatched, deleteItem, openAddDialog, openEditDialog }),
    [items, status, addItem, updateItem, toggleWatched, deleteItem, openAddDialog, openEditDialog],
  );
  return (
    <WatchlistContext.Provider value={value}>
      {children}
      {/* key: cada apertura monta un diálogo nuevo, con su estado limpio */}
      {dialog && (
        <PlatformDialog key={`${dialog.mode}:${dialog.mode === 'edit' ? dialog.item.id : dialog.item.tmdb_id}`}
                        target={dialog}
                        onClose={() => setDialog(null)}
                        onSave={fields => saveDialog(dialog, fields)} />
      )}
    </WatchlistContext.Provider>
  );
}
