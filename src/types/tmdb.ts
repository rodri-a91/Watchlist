// Forma de las respuestas de TMDB que usa la app (solo los campos que leemos)

export type MediaType = 'movie' | 'tv';

export interface TMDBEpisodeRef {
  season_number: number;
  episode_number: number;
  air_date?: string | null;
}

export interface TMDBSeasonSummary {
  season_number: number;
  air_date?: string | null;
  episode_count?: number;
  name?: string;
  overview?: string;
  poster_path?: string | null;
}

export interface TMDBEpisode {
  episode_number: number;
  name?: string;
  overview?: string;
  air_date?: string | null;
  episode_type?: string;
  runtime?: number | null;
  still_path?: string | null;
  crew?: TMDBPerson[];
}

export interface TMDBVideo {
  key: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string;
}

export interface TMDBSeasonDetails extends TMDBSeasonSummary {
  episodes?: TMDBEpisode[];
  videos?: { results: TMDBVideo[] };
}

export interface TMDBTVDetails extends TMDBDetailsExtra {
  id: number;
  name: string;
  poster_path?: string | null;
  status?: string | null;
  networks?: { name: string }[];
  seasons?: TMDBSeasonSummary[];
  last_episode_to_air?: TMDBEpisodeRef | null;
  next_episode_to_air?: TMDBEpisodeRef | null;
  first_air_date?: string | null;
  last_air_date?: string | null;
  number_of_seasons?: number;
  number_of_episodes?: number;
  episode_run_time?: number[];
  vote_average?: number;
  vote_count?: number;
}

export interface TMDBPerson {
  name: string;
  job?: string;
}

// Campos comunes de /movie/{id} y /tv/{id}. Con append_to_response=credits,videos
// llegan también el reparto y los vídeos (ficha completa).
export interface TMDBDetailsExtra {
  overview?: string;
  tagline?: string;
  backdrop_path?: string | null;
  vote_average?: number;
  vote_count?: number;
  credits?: { cast?: TMDBPerson[]; crew?: TMDBPerson[] };
  videos?: { results: TMDBVideo[] };
  created_by?: TMDBPerson[];
}

export interface TMDBMovieDetails extends TMDBDetailsExtra {
  id: number;
  title: string;
  runtime?: number | null;
}

export type TMDBFullDetails = (TMDBMovieDetails | TMDBTVDetails) & TMDBDetailsExtra;

// Resultado de /search/multi
export interface TMDBSearchResult {
  id: number;
  media_type: MediaType | 'person';
  title?: string;
  name?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
}

export interface TMDBProvider {
  provider_id: number;
}

export interface TMDBWatchProviders {
  results?: Record<string, { flatrate?: TMDBProvider[]; ads?: TMDBProvider[]; free?: TMDBProvider[] }>;
}
