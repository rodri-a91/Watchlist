import { createContext } from 'react';
import type { WatchlistItem } from '@/types/api';
import type { NewItem } from './api/items';
import type { AddCandidate } from './components/PlatformDialog';

export type LoadStatus = 'loading' | 'error' | 'ready';

export interface WatchlistValue {
  items: WatchlistItem[];
  status: LoadStatus;
  addItem: (item: NewItem) => Promise<WatchlistItem | null>;
  updateItem: (id: string, updates: Partial<WatchlistItem>) => Promise<boolean>;
  toggleWatched: (id: string) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  openAddDialog: (item: AddCandidate) => void;
  openEditDialog: (id: string) => void;
}

export const WatchlistContext = createContext<WatchlistValue | null>(null);
