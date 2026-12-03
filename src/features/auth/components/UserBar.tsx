import { ThemeButton } from '@/components/ThemeButton';
import { useAuth } from '../hooks/useAuth';

export function UserBar() {
  const { user, signOut } = useAuth();
  return (
    <div className="user-bar">
      <span className="user-email">{user?.email}</span>
      <ThemeButton />
      {/* onAuthStateChange pone user a null y la app vuelve al login */}
      <button type="button" className="btn-logout" onClick={signOut}>Salir</button>
    </div>
  );
}
