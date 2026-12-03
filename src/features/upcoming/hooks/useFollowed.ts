import { useContext } from 'react';
import { FollowedContext } from '../followed-context';

export function useFollowed() {
  const value = useContext(FollowedContext);
  if (!value) throw new Error('useFollowed tiene que usarse dentro de <FollowedProvider>');
  return value;
}
