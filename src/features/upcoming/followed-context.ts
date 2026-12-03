import { createContext } from 'react';
import type { FollowedShow } from '@/types/api';
import type { Show } from './types';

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
  // Calendarios: tmdb_id -> serie normalizada (ver lib/schedule.ts)
  schedules: Map<number, Show>;
  schedulesLoading: boolean;
  refreshSchedules: (force: boolean) => Promise<void>;
  ensureSeasonLoaded: (tmdbId: number, seasonNumber: number | null) => Promise<void>;
  openShowDialog: (tmdbId: number) => void;
}

export const FollowedContext = createContext<FollowedValue | null>(null);
