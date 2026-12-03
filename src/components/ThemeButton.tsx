import { useTheme } from '@/hooks/useTheme';

// El icono es el del tema al que se cambia
export function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  const light = theme === 'light';
  const label = light ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
  return (
    <button type="button" className="btn-logout theme-btn" onClick={toggleTheme} title={label} aria-label={label}>
      {light ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )}
    </button>
  );
}
