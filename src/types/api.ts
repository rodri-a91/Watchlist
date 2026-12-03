// Filas de las tablas de Supabase (ver el SQL del README)
import type { PlatformId } from '@/config/platforms';
import type { MediaType } from './tmdb';

export interface WatchlistItem {
  id: string;
  tmdb_id: number;
  type: MediaType;
  title: string;
  poster_path: string | null;
  year: number;
  platforms: PlatformId[];
  genres: string[];
  season_number: number | null;
  duration_minutes: number | null;
  episode_count: number | null;
  rating: number | null;
  watched: boolean;
  added_at: string;
}

export interface FollowedShow {
  id: string;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  platforms: PlatformId[];
  seen_season: number | null;   // puntero "voy por"; null = sin puntero
  seen_episode: number | null;
  added_at: string;
}
