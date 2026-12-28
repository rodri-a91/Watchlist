// Si el token ha caducado y no se puede renovar (Supabase Auth caído, red a medias…),
// supabase-js no avisa: hace la consulta con la clave pública, como si no hubiera sesión.
// Con RLS eso no da error, da "0 filas": la lista saldría vacía y los cambios parecerían
// guardados. Aquí todas las tablas exigen sesión, así que esas consultas se cortan antes
// de salir y llegan a la app como un error normal.
export const NO_SESSION = 'NO_SESSION';

export function createSessionFetch(publicKey: string, send: typeof fetch = (...args) => fetch(...args)): typeof fetch {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes('/rest/v1/')) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      const auth = headers.get('Authorization');
      if (!auth || auth === `Bearer ${publicKey}`) {
        const body = { code: NO_SESSION, message: 'no se ha podido renovar tu sesión. Comprueba la conexión e inténtalo de nuevo.' };
        return new Response(JSON.stringify(body), { status: 401, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return send(input, init);
  };
}
