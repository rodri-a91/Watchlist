// Formatea una duración en minutos a algo legible
// perEpisode=false: "2h 8min" para películas; true: "~45min" para capítulos
export function formatDuration(minutes: number | null | undefined, perEpisode: boolean): string {
  if (minutes == null) return '—';
  if (perEpisode) return `~${minutes}min`;
  if (minutes < 60) return `${minutes}min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

// "8 caps" en tarjetas y opciones; "8 capítulos" (long=true) en la ficha
export function formatEpisodes(n: number, long?: boolean): string {
  if (long) return `${n} ${n === 1 ? 'capítulo' : 'capítulos'}`;
  return `${n} ${n === 1 ? 'cap' : 'caps'}`;
}
