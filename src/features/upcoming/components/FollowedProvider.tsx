import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fetchSuggestedPlatforms } from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import { deleteFollowed, fetchFollowed, insertFollowed, updateFollowed } from '../api/followed';
import { FollowedContext, type FollowedValue, type ShowRef } from '../followed-context';

// Series seguidas en Próximos: lista propia, independiente de Mi lista. De cada serie
// se guarda un puntero "voy por TxEy" (seen_season / seen_episode) solo para saber si vas al día.
export function FollowedProvider({ children }: { children: ReactNode }) {
  const [followed, setFollowed] = useState<FollowedShow[]>([]);
  const [status, setStatus] = useState<FollowedValue['status']>('loading');
  const followedRef = useRef(followed);
  followedRef.current = followed;
  const followingNow = useRef(new Set<number>());  // evita duplicar la serie con un doble clic

  const load = useCallback(async () => {
    const { data, error } = await fetchFollowed();
    if (error) {
      console.error(error);
      setStatus('error');
      return;
    }
    followedRef.current = data ?? [];
    setFollowed(followedRef.current);
    setStatus('ready');
  }, []);

  useEffect(() => { load(); }, [load]);

  const followedRow = useCallback(
    (tmdbId: number) => followed.find(f => f.tmdb_id === tmdbId),
    [followed],
  );

  const followShow = useCallback(async (show: ShowRef, { quiet = false } = {}) => {
    if (followedRef.current.some(f => f.tmdb_id === show.tmdb_id) || followingNow.current.has(show.tmdb_id)) return true;
    followingNow.current.add(show.tmdb_id);
    try {
      // Plataformas sugeridas por JustWatch, solo para colorear el calendario
      const platforms = await fetchSuggestedPlatforms('tv', show.tmdb_id).catch(err => {
        console.error('Error obteniendo plataformas:', err);
        return [];
      });
      const { data, error } = await insertFollowed({
        tmdb_id: show.tmdb_id, title: show.title, poster_path: show.poster_path, platforms,
      });
      if (error) {
        if (quiet) console.error(`Error siguiendo ${show.title}:`, error);
        else alert(error.code === '23505' ? `Ya sigues "${show.title}".` : 'Error: ' + error.message);
        return false;
      }
      setFollowed(list => [...list, data]);
      return true;
    } finally {
      followingNow.current.delete(show.tmdb_id);
    }
  }, []);

  const unfollowShow = useCallback(async (tmdbId: number) => {
    const row = followedRef.current.find(f => f.tmdb_id === tmdbId);
    if (!row) return false;
    if (!confirm(`¿Dejar de seguir "${row.title}"?`)) return false;
    setFollowed(list => list.filter(f => f.tmdb_id !== tmdbId));
    const { error } = await deleteFollowed(row.id);
    if (error) { alert('Error: ' + error.message); load(); }
    return true;
  }, [load]);

  // Fija el puntero "voy por". season/episode a null lo quita.
  const setSeenPointer = useCallback(async (tmdbId: number, season: number | null, episode: number | null) => {
    const row = followedRef.current.find(f => f.tmdb_id === tmdbId);
    if (!row) return;
    const apply = (seen_season: number | null, seen_episode: number | null) =>
      setFollowed(list => list.map(f => (f.id === row.id ? { ...f, seen_season, seen_episode } : f)));
    apply(season, episode);
    const { error } = await updateFollowed(row.id, { seen_season: season, seen_episode: episode });
    if (error) {
      apply(row.seen_season, row.seen_episode);
      alert('Error: ' + error.message);
    }
  }, []);

  const value = useMemo(
    () => ({ followed, status, followedRow, followShow, unfollowShow, setSeenPointer }),
    [followed, status, followedRow, followShow, unfollowShow, setSeenPointer],
  );
  return <FollowedContext.Provider value={value}>{children}</FollowedContext.Provider>;
}
