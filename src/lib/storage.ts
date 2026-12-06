// localStorage puede no estar disponible (modo privado, bloqueado…): en ese caso
// se lee null y las escrituras se ignoran, y la app sigue con sus valores por defecto.

export function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function keysWithPrefix(prefix: string): string[] {
  try {
    return Object.keys(localStorage).filter(k => k.startsWith(prefix));
  } catch {
    return [];
  }
}
