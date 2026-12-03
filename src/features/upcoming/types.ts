// Serie seguida ya normalizada (lo que se guarda en la caché de calendarios)

export interface SeasonInfo {
  number: number;
  airDate: string | null;
  episodeCount: number;
}

export interface EpisodeRef {
  season: number;
  episode: number;
  airDate: string | null;
}

export type EpisodeType = 'finale' | 'mid_season' | 'standard' | (string & {});

export interface Episode {
  season: number;
  episode: number;
  name: string;
  airDate: string | null;
  type: EpisodeType;
}

export interface Show {
  tmdbId: number;
  title: string;
  poster: string | null;
  status: string | null;
  network: string | null;
  seasons: SeasonInfo[];
  lastAired: EpisodeRef | null;
  nextToAir: EpisodeRef | null;
  episodes: Episode[];
  loaded: number[];   // temporadas con sus capítulos en `episodes`
}

// Capítulos de una serie que salen el mismo día (una temporada de Netflix = un lanzamiento)
export interface Drop {
  tmdbId: number;
  airDate: string;
  season: number;
  from: number;
  to: number | null;     // null: estreno anunciado sin capítulos fechados
  count: number;
  name: string | null;
  fullSeason: boolean;
  premiere: boolean;
  finale: boolean;
  announced: boolean;
}

export type Bucket = 'past' | 'today' | 'tomorrow' | 'week' | 'later';

export type ShowClass =
  | { state: 'airing'; season: number; aired: number; total: number | null; remaining: number | null }
  | { state: 'premiere'; season: number; airDate: string }
  | { state: 'waiting' }
  | { state: 'ended' };

export interface MonthCell {
  iso: string;
  inMonth: boolean;
}
