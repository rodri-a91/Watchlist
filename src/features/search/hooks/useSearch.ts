import { useCallback, useEffect, useRef, useState } from 'react';
import { searchTMDB, type SearchItem } from '../api/search';

const DEBOUNCE_MS = 350;

// Búsqueda con debounce: espera a que se deje de escribir y cancela la petición
// anterior (AbortController) para que una respuesta lenta no pise a la nueva.
// onlySeries: en Próximos solo se buscan series; al cambiar, se repite la búsqueda.
export function useSearch(onlySeries: boolean) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchItem[] | null>(null);
  const [status, setStatus] = useState<'' | '…' | 'error'>('');
  const timer = useRef<number | undefined>(undefined);
  const controller = useRef<AbortController | null>(null);

  const cancel = () => {
    clearTimeout(timer.current);
    controller.current?.abort();
    controller.current = null;
  };

  const search = useCallback((value: string) => {
    setQuery(value);
    cancel();
    const q = value.trim();
    if (!q) {
      setResults(null);
      setStatus('');
      return;
    }
    setStatus('…');
    timer.current = window.setTimeout(async () => {
      const c = controller.current = new AbortController();
      try {
        const found = await searchTMDB(q, onlySeries, c.signal);
        if (c.signal.aborted) return;
        setStatus('');
        setResults(found);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error(err);
        setStatus('error');
      }
    }, DEBOUNCE_MS);
  }, [onlySeries]);

  // `search` cambia con onlySeries: lo escrito se vuelve a buscar en el sitio nuevo
  const queryRef = useRef(query);
  queryRef.current = query;
  useEffect(() => { if (queryRef.current.trim()) search(queryRef.current); }, [search]);

  const clear = useCallback(() => {
    cancel();
    setQuery('');
    setResults(null);
    setStatus('');
  }, []);

  useEffect(() => cancel, []);

  return { query, search, results, status, clear };
}
