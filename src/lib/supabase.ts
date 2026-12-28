import { createClient } from '@supabase/supabase-js';
import { CONFIG_OK, env } from '@/config/env';
import { createSessionFetch } from './sessionFetch';

// null si faltan las claves: la app enseña el aviso de configuración y no llama al servidor
export const supabase = CONFIG_OK
  ? createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      global: { fetch: createSessionFetch(env.SUPABASE_ANON_KEY) },
    })
  : null;
