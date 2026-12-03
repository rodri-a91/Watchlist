import { CONFIG_OK } from '@/config/env';

// Fase 0: solo la cabecera. El resto de la app se va portando por fases.
export function App() {
  return (
    <>
      {!CONFIG_OK && (
        <div className="config-error">
          <strong>Falta configuración.</strong>
          <span>Copia <code>.env.example</code> como <code>.env.local</code> y pon tus claves de Supabase y TMDB.</span>
        </div>
      )}

      <header className="site-header">
        <div className="header-inner">
          <h1 className="brand"><span className="brand-mark">◐</span> <em>Watchlist</em></h1>
          <p className="tagline">Tu lista unificada entre plataformas</p>
        </div>
      </header>
    </>
  );
}
