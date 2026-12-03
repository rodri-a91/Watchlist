import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/components/toast/useToast';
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
      setItems(list => list.map(i => (i.id === item.id ? { ...i, ...updates } : i)));
    }
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await fetchItems();
    if (error) {
      console.error(error);
      setStatus('error');
      return;
    }
    itemsRef.current = data ?? [];
    setItems(itemsRef.current);
    setStatus('ready');
    backfill();
  }, [backfill]);

  useEffect(() => { load(); }, [load]);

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
    setItems(list => [data, ...list]);
    onItemAddedRef.current?.(data);
    return data;
  }, []);

  // Devuelve true si se ha guardado
  const updateItem = useCallback(async (id: string, updates: Partial<WatchlistItem>) => {
    const before = itemsRef.current.find(i => i.id === id);
    if (!before) return false;
    setItems(list => list.map(i => (i.id === id ? { ...i, ...updates } : i)));
    const { error } = await updateItemRow(id, updates);
    if (error) {
      // Se revierten solo los campos cambiados
      const prev = Object.fromEntries(Object.keys(updates).map(k => [k, before[k as keyof WatchlistItem]]));
      setItems(list => list.map(i => (i.id === id ? { ...i, ...prev } : i)));
      alert(error.code === '23505' ? 'Ya tienes esa temporada en tu lista.' : 'Error: ' + error.message);
      return false;
    }
    return true;
  }, []);

  const toggleWatched = useCallback(async (id: string) => {
    const item = itemsRef.current.find(i => i.id === id);
    if (!item) return;
    const watched = !item.watched;
    const setWatched = (value: boolean) =>
      setItems(list => list.map(i => (i.id === id ? { ...i, watched: value } : i)));
    setWatched(watched);
    const { error } = await updateItemRow(id, { watched });
    if (error) { setWatched(!watched); alert('Error: ' + error.message); return; }
    showToast(watched ? `"${itemLabel(item)}" ha sido vista` : `"${itemLabel(item)}" ya no está vista`);
  }, [showToast]);

  const restoreItem = useCallback(async (item: WatchlistItem, index: number) => {
    setItems(list => [...list.slice(0, index), item, ...list.slice(index)]);
    const { error } = await restoreItemRow(item);
    if (error) {
      setItems(list => list.filter(i => i !== item));
      alert(error.code === '23505' ? `"${itemLabel(item)}" ya está en tu lista.` : 'Error: ' + error.message);
      return;
    }
    showToast(`"${itemLabel(item)}" ha vuelto a tu lista`);
  }, [showToast]);

  // Sin confirm(): se borra al momento y el aviso ofrece "Deshacer" unos segundos
  const deleteItem = useCallback(async (id: string) => {
    const index = itemsRef.current.findIndex(i => i.id === id);
    if (index === -1) return;
    const item = itemsRef.current[index];
    setItems(list => list.filter(i => i.id !== id));
    const { error } = await deleteItemRow(id);
    if (error) { alert('Error: ' + error.message); load(); return; }
    showToast(`"${itemLabel(item)}" ha sido eliminada`, {
      duration: 5000,
      action: { label: 'Deshacer', onClick: () => restoreItem(item, index) },
    });
  }, [load, restoreItem, showToast]);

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
