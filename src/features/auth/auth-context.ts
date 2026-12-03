import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';

// user: undefined = aún no se sabe (cargando la sesión guardada); null = sin sesión
export interface AuthValue {
  user: User | null | undefined;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthValue | null>(null);
