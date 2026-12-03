import { posterURL } from '@/lib/tmdb';
import type { SearchItem } from '../api/search';

interface Props {
  query: string;
  onQueryChange: (value: string) => void;
  status: string;
  results: SearchItem[] | null;
  onlySeries: boolean;                             // en Próximos solo salen series
  badgeFor: (item: SearchItem) => string | null;   // "En tu lista", "Siguiendo"…
  onSelect: (item: SearchItem) => void;
}

export function SearchSection({ query, onQueryChange, status, results, onlySeries, badgeFor, onSelect }: Props) {
  const shown = results && (onlySeries ? results.filter(r => r.type === 'tv') : results);
  return (
    <section className="search-section">
      <div className="search-bar">
        <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        {/* id: lo usa styles.css (#search-input) */}
        <input id="search-input" type="search" autoComplete="off" spellCheck={false}
               placeholder={onlySeries ? 'Busca una serie para seguirla…' : 'Busca una película o serie…'}
               value={query} onChange={e => onQueryChange(e.target.value)} />
        <span className="search-status" aria-live="polite">{status}</span>
      </div>
      <div className="search-results">
        {shown && shown.length === 0 && (
          <p style={{ gridColumn: '1/-1', color: 'var(--text-muted)', fontStyle: 'italic', padding: '20px 0' }}>Sin resultados.</p>
        )}
        {shown?.map(item => {
          const badge = badgeFor(item);
          return (
            // La búsqueda va en la key: cada búsqueda nueva vuelve a animar las tarjetas
            <button key={`${query}|${item.type}:${item.tmdb_id}`} className={`result-card${badge ? ' in-list' : ''}`}
                    onClick={() => onSelect(item)}>
              <div className="result-poster" style={{ backgroundImage: `url('${posterURL(item.poster_path!)}')` }}>
                {badge && <span className="in-list-badge">{badge}</span>}
              </div>
              <div className="result-info">
                <h4 className="result-title">{item.title}</h4>
                <div className="result-meta">{item.type === 'movie' ? 'Peli' : 'Serie'} · {item.year ?? '—'}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
