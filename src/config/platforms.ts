// Plataformas de streaming. Los ids deben coincidir con el CHECK de las tablas (ver README).

export const PLATFORMS = [
  { id: 'netflix',     name: 'Netflix',      color: 'var(--p-netflix)' },
  { id: 'hbo',         name: 'HBO Max',      color: 'var(--p-hbo)' },
  { id: 'disney',      name: 'Disney+',      color: 'var(--p-disney)' },
  { id: 'apple',       name: 'Apple TV+',    color: 'var(--p-apple)' },
  { id: 'skyshowtime', name: 'SkyShowtime',  color: 'var(--p-skyshowtime)' },
  { id: 'prime',       name: 'Prime Video',  color: 'var(--p-prime)' },
  { id: 'movistar',    name: 'Movistar+',    color: 'var(--p-movistar)' },
  { id: 'plex',        name: 'Plex',         color: 'var(--p-plex)' },
  { id: 'filmin',      name: 'Filmin',       color: 'var(--p-filmin)' },
] as const;

export type PlatformId = (typeof PLATFORMS)[number]['id'];
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_MAP = Object.fromEntries(PLATFORMS.map(p => [p.id, p])) as Record<PlatformId, Platform>;

// IDs de proveedor de TMDB (datos de JustWatch, región ES) -> nuestras plataformas.
// Los "Amazon Channel" se ignoran: requieren una suscripción aparte dentro de Prime.
export const TMDB_PROVIDERS: Record<number, PlatformId> = {
  8:    'netflix',     1796: 'netflix',   // Netflix, Netflix con anuncios
  1899: 'hbo',
  337:  'disney',
  350:  'apple',
  1773: 'skyshowtime',
  119:  'prime',       2100: 'prime',     // Prime Video, Prime Video con anuncios
  2241: 'movistar',    149:  'movistar',  // Movistar Plus+, Movistar Plus+ Ficción Total
  538:  'plex',
  63:   'filmin',      64:   'filmin',    // Filmin, Filmin Plus
};
export const PROVIDER_REGION = 'ES';
