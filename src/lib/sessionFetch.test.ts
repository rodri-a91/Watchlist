import { createClient } from '@supabase/supabase-js';
import { assert, test } from 'vitest';
import { createSessionFetch, NO_SESSION } from './sessionFetch';

const KEY = 'sb_publishable_prueba';
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');

// Cliente real de supabase-js con una sesión guardada y un servidor de mentira
function setup(expiresAt: number) {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp: expiresAt })}.c2ln`;
  const store: Record<string, string> = {
    s: JSON.stringify({
      access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt, user: { id: 'u1' },
    }),
  };
  const rest: string[] = [];
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    // 400: el servidor rechaza la renovación (sin los reintentos de un 5xx, que tardan 25 s)
    if (String(input).includes('/auth/v1/')) return new Response('{"msg":"no"}', { status: 400 });
    rest.push(init?.method ?? 'GET');
    return new Response('[{"id":1}]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  const client = createClient('https://prueba.supabase.co', KEY, {
    global: { fetch: createSessionFetch(KEY, send) },
    auth: {
      storageKey: 's', autoRefreshToken: false, detectSessionInUrl: false,
      storage: {
        getItem: k => store[k] ?? null,
        setItem: (k, v) => { store[k] = v; },
        removeItem: k => { delete store[k]; },
      },
    },
  });
  return { client, rest };
}
const now = () => Math.floor(Date.now() / 1000);

test('con sesión válida, las consultas pasan', async () => {
  const { client, rest } = setup(now() + 3600);
  const { data, error } = await client.from('t').select('*');
  assert.isNull(error);
  assert.deepEqual(data, [{ id: 1 }]);
  assert.deepEqual(rest, ['GET']);
});

test('sin poder renovar la sesión, leer, cambiar y borrar dan error y no salen a la red', async () => {
  const { client, rest } = setup(now() - 10);
  const results = [
    await client.from('t').select('*'),
    await client.from('t').update({ a: 1 }).eq('id', 1),
    await client.from('t').delete().eq('id', 1),
  ];
  for (const { error } of results) assert.equal(error?.code, NO_SESSION);
  assert.deepEqual(rest, []);
});
