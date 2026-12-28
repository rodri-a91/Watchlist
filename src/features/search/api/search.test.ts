import { afterEach, assert, test, vi } from 'vitest';
import { searchTMDB } from './search';

afterEach(() => vi.unstubAllGlobals());

function stubTMDB(results: object[]) {
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify({ results }));
  });
  return urls;
}
const movie = (id: number) => ({ id, media_type: 'movie', title: `Peli ${id}`, poster_path: '/p.jpg', release_date: '2020-01-01' });
const show = (id: number) => ({ id, name: `Serie ${id}`, poster_path: '/p.jpg', first_air_date: '2020-01-01' });

test('en Próximos se buscan solo series, y salen aunque TMDB no diga el tipo', async () => {
  const urls = stubTMDB([show(1), show(2)]);
  const found = await searchTMDB('batman', true);
  assert.include(urls[0], '/search/tv?');
  assert.deepEqual(found.map(r => [r.tmdb_id, r.type]), [[1, 'tv'], [2, 'tv']]);
});

test('en Mi lista se buscan películas y series, sin personas', async () => {
  const urls = stubTMDB([movie(1), { ...show(2), media_type: 'tv' }, { id: 3, media_type: 'person', name: 'X' }]);
  const found = await searchTMDB('batman', false);
  assert.include(urls[0], '/search/multi?');
  assert.deepEqual(found.map(r => r.type), ['movie', 'tv']);
});
