import { useCallback, useEffect, useState } from 'react';

// El script del <head> (index.html) ya ha puesto data-theme antes de pintar. El botón cambia
// al tema contrario; si ese coincide con el del sistema, se borra la elección y la app
// vuelve a seguir al sistema.
export type Theme = 'light' | 'dark';

const THEME_KEY = 'watchlist:theme';
const systemLight = matchMedia('(prefers-color-scheme: light)');
const systemTheme = (): Theme => (systemLight.matches ? 'light' : 'dark');
const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

function storedTheme(): string | null {
  try { return localStorage.getItem(THEME_KEY); } catch { return null; }
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    if (theme === systemTheme()) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {}
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(currentTheme);

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
    setThemeState(next);
  }, []);

  // Sin tema elegido, se siguen los cambios del sistema en directo
  useEffect(() => {
    const onChange = () => { if (!storedTheme()) setTheme(systemTheme()); };
    systemLight.addEventListener('change', onChange);
    return () => systemLight.removeEventListener('change', onChange);
  }, [setTheme]);

  // Color de la barra del navegador / del sistema en el móvil (se lee de --bg ya aplicado)
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme(currentTheme() === 'light' ? 'dark' : 'light'), [setTheme]);
  return { theme, toggleTheme };
}
