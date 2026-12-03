import type { ReactNode } from 'react';
import { AuthProvider } from '@/features/auth/components/AuthProvider';

// Todos los Context de la app, en un sitio. Irán sumándose (avisos, etc.)
export function AppProvider({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
