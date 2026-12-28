import { afterEach, assert, beforeEach, test, vi } from 'vitest';
import { addDays, todayISO } from '../lib/schedule';
import type { FollowedShow } from '@/types/api';
import { loadSchedule, readScheduleCache, updateScheduleCache } from './schedule';

const row = { id: 'x', tmdb_id: 7, title: 'Serie', seen_season: null } as FollowedShow;
const tomorrow = addDays(todayISO(), 1);
let seasonStatus = 200;

beforeEach(() => {
  seasonStatus = 200;
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  });
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('/season/')) {
      return new Response(JSON.stringify({
        season_number: 1, episodes: [{ episode_number: 1, name: 'Uno', air_date: tomorrow }],
      }), { status: seasonStatus });
    }
    return new Response(JSON.stringify({
      id: 7, name: 'Serie', status: 'Returning Series',
      seasons: [{ season_number: 1, air_date: tomorrow, episode_count: 1 }],
      next_episode_to_air: { season_number: 1, episode_number: 1, air_date: tomorrow },
    }));
  });
});
afterEach(() => vi.unstubAllGlobals());

test('si falla una temporada, se conservan sus capítulos y no cuenta como al día', async () => {
  const first = await loadSchedule(row, false);
  assert.isTrue(first.complete);
  assert.isTrue(readScheduleCache(7)!.fresh);

  seasonStatus = 429;
  const second = await loadSchedule(row, true, first.show);
  assert.isFalse(second.complete);
  assert.equal(second.show.episodes.length, 1);
  assert.isFalse(readScheduleCache(7)!.fresh);

  seasonStatus = 200;
  const third = await loadSchedule(row, false, second.show);
  assert.isTrue(third.complete);
  assert.isTrue(readScheduleCache(7)!.fresh);
});

test('una temporada que TMDB ya no tiene (404) no obliga a reintentar siempre', async () => {
  seasonStatus = 404;
  const { show, complete } = await loadSchedule(row, true);
  assert.isTrue(complete);
  assert.equal(show.episodes.length, 0);
});

test('añadir una temporada a la caché no la hace parecer recién descargada', async () => {
  seasonStatus = 429;
  const { show } = await loadSchedule(row, true);
  updateScheduleCache(show);
  assert.isFalse(readScheduleCache(7)!.fresh);
});
