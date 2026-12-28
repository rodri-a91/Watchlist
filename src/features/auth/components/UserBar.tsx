import { useState } from 'react';
import { ThemeButton } from '@/components/ThemeButton';
import { useAuth } from '../hooks/useAuth';

export function UserBar() {
  const { user, signOut } = useAuth();
  // Sin conexión y con el token caducado, supabase-js tarda hasta unos 25 s en rendirse
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    try { await signOut(); } finally { setLeaving(false); }
  }

  return (
    <div className="user-bar">
      <span className="user-email">{user?.email}</span>
      <ThemeButton />
      {/* onAuthStateChange pone user a null y la app vuelve al login */}
      <button type="button" className="btn-logout" disabled={leaving} onClick={leave}>
        {leaving ? 'Saliendo…' : 'Salir'}
      </button>
    </div>
  );
}
