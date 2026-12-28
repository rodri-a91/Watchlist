import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { AuthContext } from '../auth-context';

// Guarda el usuario de la sesión y lo comparte con toda la app (Context)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    if (!supabase) return;
    // onAuthStateChange emite INITIAL_SESSION al suscribirse (sesión guardada en localStorage),
    // así que no hace falta getSession(). TOKEN_REFRESHED llega cada ~1 h con el mismo
    // usuario: se conserva el objeto anterior para no recargar la lista.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null;
      // Diferido: Supabase recomienda no lanzar consultas dentro del callback (puede bloquearse)
      setTimeout(() => setUser(prev => (prev !== undefined && prev?.id === next?.id ? prev : next)), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return false;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return !error;  // si va bien, onAuthStateChange actualiza `user`
  }, []);

  // scope local: borra la sesión de este dispositivo aunque no haya red. Con el valor por
  // defecto (global), sin conexión no se salía, y con ella se cerraban también las demás.
  const signOut = useCallback(async () => {
    await supabase?.auth.signOut({ scope: 'local' });
  }, []);

  const value = useMemo(() => ({ user, signIn, signOut }), [user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
