import { useState } from 'react';
import { useToast } from '@/components/toast/useToast';
import type { SearchItem } from '@/features/search/api/search';
import { SearchSection } from '@/features/search/components/SearchSection';
import { useSearch } from '@/features/search/hooks/useSearch';
import { FollowedProvider } from '@/features/upcoming/components/FollowedProvider';
import { ShowSeasons } from '@/features/upcoming/components/ShowInfo';
import { UpcomingSection } from '@/features/upcoming/components/UpcomingSection';
import { useFollowed } from '@/features/upcoming/hooks/useFollowed';
import { WatchlistProvider } from '@/features/watchlist/components/WatchlistProvider';
import { WatchlistSection } from '@/features/watchlist/components/WatchlistSection';
import { useWatchlist } from '@/features/watchlist/hooks/useWatchlist';
import { inListLabel } from '@/features/watchlist/utils/items';
import { loadPrefs, savePrefs, type Tab } from '@/lib/prefs';
import type { WatchlistItem } from '@/types/api';
import { Tabs } from './Tabs';

type Search = ReturnType<typeof useSearch>;

// La app con sesión iniciada. Aquí se conectan las features entre sí (ninguna importa
// a otra): el buscador añade a Mi lista o sigue en Próximos, y una serie añadida a la
// lista se sigue también en Próximos.
export function AppMain() {
  return (
    <FollowedProvider>
      <WithFollowed />
    </FollowedProvider>
  );
}

function WithFollowed() {
  const [tab, setTab] = useState<Tab>(() => loadPrefs().tab);
  const search = useSearch(tab === 'upcoming');
  const { followedRow, followShow } = useFollowed();
  const showToast = useToast();

  function changeTab(next: Tab) {
    setTab(next);
    savePrefs({ tab: next });
  }

  function onItemAdded(item: WatchlistItem) {
    search.clear();
    // Las series añadidas a la lista se siguen también en Próximos (si no se seguían ya)
    if (item.type === 'tv' && !followedRow(item.tmdb_id)) {
      followShow(item, { quiet: true }).then(ok => {
        if (ok) showToast(`"${item.title}" añadida · también la sigues en Próximos`, { duration: 3500 });
      });
    }
  }

  return (
    <WatchlistProvider onItemAdded={onItemAdded}>
      <Main search={search} tab={tab} onTab={changeTab} />
    </WatchlistProvider>
  );
}

function Main({ search, tab, onTab }: { search: Search; tab: Tab; onTab: (tab: Tab) => void }) {
  const { items, openAddDialog } = useWatchlist();
  const { followedRow, followShow, unfollowShow, openShowDialog } = useFollowed();
  const upcoming = tab === 'upcoming';

  function onSelect(item: SearchItem) {
    if (!upcoming) return openAddDialog(item);
    // En Próximos se sigue directamente; si ya la sigues, se abre su ficha
    if (followedRow(item.tmdb_id)) return openShowDialog(item.tmdb_id);
    followShow(item).then(ok => { if (ok) search.clear(); });
  }

  return (
    <main>
      <Tabs tab={tab} onChange={onTab} />

      <SearchSection
        query={search.query} onQueryChange={search.search} status={search.status} results={search.results}
        onlySeries={upcoming}
        badgeFor={item => (upcoming ? (followedRow(item.tmdb_id) ? 'Siguiendo' : null) : inListLabel(items, item))}
        onSelect={onSelect}
      />

      <WatchlistSection
        hidden={upcoming}
        follow={{
          isFollowing: tmdbId => !!followedRow(tmdbId),
          toggle: item => (followedRow(item.tmdb_id) ? unfollowShow(item.tmdb_id) : followShow(item)),
        }}
        Seasons={ShowSeasons}
      />

      <UpcomingSection hidden={!upcoming} />
    </main>
  );
}
