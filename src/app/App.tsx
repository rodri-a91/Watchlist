import { CONFIG_OK } from '@/config/env';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { UserBar } from '@/features/auth/components/UserBar';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { AppMain } from './AppMain';
import { AppProvider } from './provider';

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

function AppContent() {
  const { user } = useAuth();
  return (
    <>
      {!CONFIG_OK && (
        <div className="config-error">
          <strong>Falta configuración.</strong>
          <span>Copia <code>.env.example</code> como <code>.env.local</code> y pon tus claves de Supabase y TMDB.</span>
        </div>
      )}

      {user && <UserBar />}

      <header className="site-header">
        <div className="header-inner">
          <h1 className="brand"><span className="brand-mark">◐</span> <em>Watchlist</em></h1>
          <p className="tagline">Tu lista unificada entre plataformas</p>
        </div>
      </header>

      {/* undefined: todavía se está leyendo la sesión guardada, no se enseña nada */}
      {user === null && <LoginForm />}
      {/* key: al cambiar de usuario React desmonta la app entera y monta una nueva,
          así no queda nada (lista, series, búsqueda) del usuario anterior */}
      {user && <AppMain key={user.id} />}
    </>
  );
}
