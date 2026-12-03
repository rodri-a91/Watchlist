import { useContext } from 'react';
import { WatchlistContext } from '../watchlist-context';

export function useWatchlist() {
  const value = useContext(WatchlistContext);
  if (!value) throw new Error('useWatchlist tiene que usarse dentro de <WatchlistProvider>');
  return value;
}
