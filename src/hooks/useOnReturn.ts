import { useEffect, useRef } from 'react';

const AWAY_MS = 10 * 60_000;

// Llama a `callback` al volver a la app después de un rato fuera (10 min), para traer lo
// cambiado desde otro dispositivo
export function useOnReturn(callback: () => void): void {
  const latest = useRef(callback);
  latest.current = callback;
  useEffect(() => {
    let hiddenAt = Date.now();
    const onChange = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (Date.now() - hiddenAt >= AWAY_MS) latest.current();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
}
