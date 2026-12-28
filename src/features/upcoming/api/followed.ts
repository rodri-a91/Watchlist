// Tabla followed_shows en Supabase: series seguidas en Próximos
import { expectRow } from '@/lib/expectRow';
import { supabase } from '@/lib/supabase';
import type { FollowedShow } from '@/types/api';

const table = () => supabase!.from('followed_shows');

export function fetchFollowed() {
  return table().select('*').order('added_at', { ascending: true }).returns<FollowedShow[]>();
}

export function insertFollowed(row: Pick<FollowedShow, 'tmdb_id' | 'title' | 'poster_path' | 'platforms'>) {
  return table().insert(row).select().single<FollowedShow>();
}

export function deleteFollowed(id: string) {
  return table().delete().eq('id', id);
}

export function updateFollowed(id: string, updates: Partial<FollowedShow>) {
  return expectRow(table().update(updates).eq('id', id).select('id'));
}
