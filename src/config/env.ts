// Claves de Supabase y TMDB. Vite solo expone al navegador las variables que
// empiezan por VITE_ (en local, .env.local; en Vercel, Settings → Environment Variables).
// Las tres son públicas por diseño: acaban dentro del JavaScript que descarga el navegador.

const isSet = (value: string | undefined): value is string =>
  !!value && !value.includes('TU_');

const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_TMDB_API_KEY } = import.meta.env;

export const CONFIG_OK =
  isSet(VITE_SUPABASE_URL) && isSet(VITE_SUPABASE_ANON_KEY) && isSet(VITE_TMDB_API_KEY);

export const env = {
  SUPABASE_URL: VITE_SUPABASE_URL ?? '',
  SUPABASE_ANON_KEY: VITE_SUPABASE_ANON_KEY ?? '',
  TMDB_API_KEY: VITE_TMDB_API_KEY ?? '',
};
