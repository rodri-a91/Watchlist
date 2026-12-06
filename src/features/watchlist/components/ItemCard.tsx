import type { KeyboardEvent } from 'react';
import { PlatformTags } from '@/components/PlatformTag';
import { posterURL } from '@/lib/tmdb';
import type { WatchlistItem } from '@/types/api';
import { formatDuration, formatEpisodes } from '@/utils/format';

// Recién marcado como visto: 'stamp' mientras cae el sello, 'leaving' mientras la tarjeta sale
export type WatchPhase = 'stamp' | 'leaving';

interface Props {
  item: WatchlistItem;
  index: number;          // para escalonar la animación de entrada
  watchPhase?: WatchPhase;
  onOpen: () => void;
  onEdit: () => void;
  onToggleWatched: () => void;
  onDelete: () => void;
}

export function ItemCard({ item, index, watchPhase, onOpen, onEdit, onToggleWatched, onDelete }: Props) {
  const typeLabel = item.type === 'movie' ? 'Película' : 'Serie';
  const metaParts: (string | number)[] = [item.year ?? '—'];
  if (item.episode_count != null) metaParts.push(formatEpisodes(item.episode_count));
  if (item.duration_minutes != null) metaParts.push(formatDuration(item.duration_minutes, item.type === 'tv'));
  // La nota se pinta dos veces: en rejilla junto a las plataformas, en lista tras la meta (ver CSS)
  const ratingText = item.rating != null ? `★ ${Number(item.rating).toFixed(1)}` : '';

  // El póster es role="button": que también responda a Enter/Espacio
  const onPosterKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onOpen();
  };

  return (
    <div className={`item-card${item.watched ? ' watched' : ''}${watchPhase ? ' just-watched' : ''}${watchPhase === 'leaving' ? ' leaving' : ''}`}
         data-id={item.id}  /* lo usa WatchlistSection para recolocar las tarjetas con animación */
         style={{ animationDelay: `${Math.min(index * 25, 400)}ms` }}>
      <div className={`item-poster item-open${item.poster_path ? '' : ' no-image'}`}
           role="button" tabIndex={0} aria-label={`Ver ficha de ${item.title}`}
           style={item.poster_path ? { backgroundImage: `url('${posterURL(item.poster_path)}')` } : undefined}
           onClick={onOpen} onKeyDown={onPosterKey}>
        <span className="item-type-badge">{typeLabel}</span>
        {!item.poster_path && <em>?</em>}
        {/* El span aparte: al marcar como visto se anima el texto, no el velo oscuro */}
        <div className="watched-stamp"><span>visto</span></div>
      </div>
      <div className="item-info">
        <h3 className="item-title item-open" onClick={onOpen}>
          {item.title}
          {item.season_number ? <span className="season-badge">T{item.season_number}</span> : null}
        </h3>
        <div className="item-year">
          {metaParts.join(' · ')}
          {ratingText && <span className="item-rating item-rating-meta">{ratingText}</span>}
        </div>
        <div className="item-platforms">
          {ratingText && <span className="item-rating item-rating-row">{ratingText}</span>}
          <PlatformTags platforms={item.platforms} />
        </div>
        <div className="item-actions">
          <button className="icon-btn watched-btn" onClick={onToggleWatched}
                  title={item.watched ? 'Marcar como no visto' : 'Marcar como visto'}>
            {item.watched ? '↺' : '✓'} <span className="btn-label">{item.watched ? 'No visto' : 'Visto'}</span>
          </button>
          <button className="icon-btn edit-btn" title="Editar plataformas" onClick={onEdit}>✎</button>
          <button className="icon-btn delete-btn" title="Eliminar" onClick={onDelete}>✕</button>
        </div>
      </div>
    </div>
  );
}
