import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fetchSuggestedPlatforms } from '@/lib/tmdb';
import type { FollowedShow } from '@/types/api';
import { deleteFollowed, fetchFollowed, insertFollowed, updateFollowed } from '../api/followed';
import {
  fetchSeasonForSchedule, forgetScheduleCache, loadSchedule, pruneScheduleCache, readScheduleCache, writeScheduleCache,
} from '../api/schedule';
import { FollowedContext, type FollowedValue, type ShowRef } from '../followed-context';
import { mergeSeason } from '../lib/schedule';
import type { Show } from '../types';
import { ShowDialog } from './ShowDialog';

// Series seguidas en Próximos: lista propia, independiente de Mi lista. De cada serie
// se guarda un puntero "voy por TxEy" (seen_season / seen_episode) solo para saber si vas al día.
// También guarda sus calendarios de TMDB y monta la hoja de la serie.
export function FollowedProvider({ children }: { children: ReactNode }) {
  const [followed, setFollowed] = useState<FollowedShow[]>([]);
  const [status, setStatus] = useState<FollowedValue['status']>('loading');
  const [schedules, setSchedules] = useState<Map<number, Show>>(() => new Map());
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [showDialogId, setShowDialogId] = useState<number | null>(null);

  // Copias al día para el código asíncrono
  const followedRef = useRef(followed);
  followedRef.current = followed;
  const schedulesRef = useRef(schedules);
  schedulesRef.current = schedules;
  const followingNow = useRef(new Set<number>());  // evita duplicar la serie con un doble clic

  const updateSchedules = useCallback((change: (map: Map<number, Show>) => void) => {
    setSchedules(prev => {
      const next = new Map(prev);
      change(next);
      schedulesRef.current = next;
      return next;
    });
  }, []);

  const staleIds = useRef(new Set<number>());    // en pantalla con la caché caducada
  const loadingIds = useRef(new Set<number>());  // pidiéndose ahora mismo a TMDB

  // Carga de TMDB los calendarios que faltan o están caducados (o todos, con force).
  // Se pintan por tandas según llegan (como mucho cada 300 ms): con 100+ series,
  // esperar a la última dejaba la sección vacía, y repintar con cada una es caro.
  const refreshSchedules = useCallback(async (force: boolean) => {
    const rows = followedRef.current.filter(row => !loadingIds.current.has(row.tmdb_id) && (
      force || !schedulesRef.current.has(row.tmdb_id) || staleIds.current.has(row.tmdb_id)));
    if (rows.length === 0) return;
    rows.forEach(row => loadingIds.current.add(row.tmdb_id));
    setSchedulesLoading(true);

    let pending: Show[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      const batch = pending;
      pending = [];
      if (batch.length === 0) return;
      updateSchedules(map => {
        for (const show of batch) {
          // Solo si se sigue todavía (puede haberse dejado de seguir mientras tanto)
          if (followedRef.current.some(f => f.tmdb_id === show.tmdbId)) map.set(show.tmdbId, show);
        }
      });
    };

    await Promise.all(rows.map(async row => {
      try {
        pending.push(await loadSchedule(row, force));
        staleIds.current.delete(row.tmdb_id);
        if (!timer) timer = setTimeout(flush, 300);
      } catch (err) {
        // Si había una versión caducada en pantalla, se queda (y se reintenta la próxima vez)
        console.error(`Error cargando el calendario de ${row.title}:`, err);
      } finally {
        loadingIds.current.delete(row.tmdb_id);
      }
    }));
    flush();
    setSchedulesLoading(loadingIds.current.size > 0);
  }, [updateSchedules]);

  const load = useCallback(async () => {
    setStatus('loading');
    const { data, error } = await fetchFollowed();
    if (error) {
      console.error(error);
      setStatus('error');
      return;
    }
    followedRef.current = data ?? [];
    setFollowed(followedRef.current);
    pruneScheduleCache(new Set(followedRef.current.map(row => row.tmdb_id)));
    // Lo que haya en caché se pinta ya, aunque esté caducado; lo que falta o ha
    // caducado llega con refreshSchedules. La caché se lee fuera del updater de
    // setState para que schedulesRef esté al día antes de llamar a refreshSchedules.
    const next = new Map(schedulesRef.current);
    staleIds.current.clear();
    for (const row of followedRef.current) {
      const cached = readScheduleCache(row.tmdb_id);
      if (!cached) continue;
      next.set(row.tmdb_id, cached.show);
      if (!cached.fresh) staleIds.current.add(row.tmdb_id);
    }
    schedulesRef.current = next;
    setSchedules(next);
    setStatus('ready');
    refreshSchedules(false);
  }, [refreshSchedules]);

  useEffect(() => { load(); }, [load]);

  // Carga los capítulos de una temporada que aún no estaba (p. ej. al elegirla en la hoja)
  const ensureSeasonLoaded = useCallback(async (tmdbId: number, seasonNumber: number | null) => {
    const show = schedulesRef.current.get(tmdbId);
    if (!show || seasonNumber == null || show.loaded.includes(seasonNumber)) return;
    try {
      const detail = await fetchSeasonForSchedule(tmdbId, seasonNumber);
      const current = schedulesRef.current.get(tmdbId);
      if (!current) return;  // dejada de seguir mientras tanto
      const merged = mergeSeason(current, detail);
      updateSchedules(map => map.set(tmdbId, merged));
      writeScheduleCache(merged);
    } catch (err) {
      console.error('Error cargando temporada:', err);
    }
  }, [updateSchedules]);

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
      followedRef.current = [...followedRef.current, data];
      setFollowed(followedRef.current);
      refreshSchedules(false);
      return true;
    } finally {
      followingNow.current.delete(show.tmdb_id);
    }
  }, [refreshSchedules]);

  const unfollowShow = useCallback(async (tmdbId: number) => {
    const row = followedRef.current.find(f => f.tmdb_id === tmdbId);
    if (!row) return false;
    if (!confirm(`¿Dejar de seguir "${row.title}"?`)) return false;
    followedRef.current = followedRef.current.filter(f => f.tmdb_id !== tmdbId);
    setFollowed(followedRef.current);
    updateSchedules(map => map.delete(tmdbId));
    staleIds.current.delete(tmdbId);
    forgetScheduleCache(tmdbId);
    const { error } = await deleteFollowed(row.id);
    if (error) { alert('Error: ' + error.message); load(); }
    return true;
  }, [load, updateSchedules]);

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

  const openShowDialog = useCallback((tmdbId: number) => {
    if (followedRef.current.some(f => f.tmdb_id === tmdbId)) setShowDialogId(tmdbId);
  }, []);

  const value = useMemo(() => ({
    followed, status, followedRow, followShow, unfollowShow, setSeenPointer,
    schedules, schedulesLoading, refreshSchedules, ensureSeasonLoaded, openShowDialog,
  }), [followed, status, followedRow, followShow, unfollowShow, setSeenPointer,
    schedules, schedulesLoading, refreshSchedules, ensureSeasonLoaded, openShowDialog]);

  const dialogRow = showDialogId != null ? followedRow(showDialogId) : undefined;
  return (
    <FollowedContext.Provider value={value}>
      {children}
      {/* Se cierra sola si la serie deja de seguirse */}
      {dialogRow && <ShowDialog key={dialogRow.tmdb_id} row={dialogRow} onClose={() => setShowDialogId(null)} />}
    </FollowedContext.Provider>
  );
}
