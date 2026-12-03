// Copia del Set con `value` añadido o quitado. En React el estado no se modifica:
// se sustituye por uno nuevo, y así React sabe que ha cambiado.
export function toggledSet<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}
