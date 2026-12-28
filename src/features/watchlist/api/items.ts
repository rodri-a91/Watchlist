// Tabla watchlist_items en Supabase. Cada función devuelve { data, error } tal cual
// los da Supabase: quien llama decide qué hacer con el error.
import { expectRow } from '@/lib/expectRow';
import { supabase } from '@/lib/supabase';
import type { WatchlistItem } from '@/types/api';

// Lo que se guarda al añadir (el resto lo pone la base de datos: id, watched, added_at…)
export type NewItem = Pick<WatchlistItem,
  'tmdb_id' | 'type' | 'title' | 'poster_path' | 'year' | 'platforms' | 'genres'
  | 'season_number' | 'duration_minutes' | 'episode_count' | 'rating'>;

const table = () => supabase!.from('watchlist_items');

export function fetchItems() {
  return table().select('*').order('added_at', { ascending: false }).returns<WatchlistItem[]>();
}

export function insertItem(item: NewItem) {
  return table().insert(item).select().single<WatchlistItem>();
}

export function updateItemRow(id: string, updates: Partial<WatchlistItem>) {
  return expectRow(table().update(updates).eq('id', id).select('id'));
}

export function deleteItemRow(id: string) {
  return table().delete().eq('id', id);
}

// Vuelve a insertar una fila borrada tal cual (mismo id y added_at): recupera su posición
export function restoreItemRow(item: WatchlistItem) {
  return table().insert(item);
}
