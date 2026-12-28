import { useEffect, useState } from 'react';

// Fecha local de hoy ('YYYY-MM-DD'), que cambia sola: la app instalada puede pasar días
// abierta. Se comprueba al volver a ella y, si está a la vista, cada minuto.
export function useToday(todayISO: () => string): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const check = () => { if (!document.hidden) setToday(todayISO()); };
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [todayISO]);
  return today;
}
