import { createContext } from 'react';
import type { FollowedShow } from '@/types/api';

export interface ShowRef {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
}

export interface FollowedValue {
  followed: FollowedShow[];
  status: 'loading' | 'error' | 'ready';
  followedRow: (tmdbId: number) => FollowedShow | undefined;
  // quiet: sin alertas (al seguir automáticamente desde Mi lista). Devuelve true si se ha guardado
  followShow: (show: ShowRef, options?: { quiet?: boolean }) => Promise<boolean>;
  unfollowShow: (tmdbId: number) => Promise<boolean>;
  setSeenPointer: (tmdbId: number, season: number | null, episode: number | null) => Promise<void>;
}

export const FollowedContext = createContext<FollowedValue | null>(null);
