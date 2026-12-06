import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { platformColor } from '@/components/PlatformTag';
import { PLATFORMS, type PlatformId } from '@/config/platforms';
import { fetchSuggestedPlatforms, fetchTVDetails, posterURL } from '@/lib/tmdb';
import type { WatchlistItem } from '@/types/api';
import { formatEpisodes } from '@/utils/format';
import type { NewItem } from '../api/items';
import { resolveDuration, resolveEpisodeCount, resolveRating } from '../utils/resolve';
import { normalizeSeasons, type SeasonOption } from '../utils/seasons';

// Lo que llega desde el buscador al añadir
export type AddCandidate = Omit<NewItem, 'platforms' | 'season_number' | 'duration_minutes' | 'episode_count'>;

export type DialogTarget =
  | { mode: 'add'; item: AddCandidate }
  | { mode: 'edit'; item: WatchlistItem };

export type SavedFields = Pick<WatchlistItem,
  'platforms' | 'season_number' | 'year' | 'duration_minutes' | 'episode_count' | 'rating'>;

interface Props {
  target: DialogTarget;
  onClose: () => void;
  onSave: (fields: SavedFields) => Promise<boolean>;   // true: guardado, se cierra
}

type SeasonsState =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; seasons: SeasonOption[]; showYear: number; totalEpisodes: number | null };

export function PlatformDialog({ target, onClose, onSave }: Props) {
  const { mode, item } = target;
  const editing = mode === 'edit' ? target.item : null;
  // null = "Toda la serie" (también el valor para películas)
  const initialSeason = editing?.season_number ?? null;

  const [selected, setSelected] = useState<Set<PlatformId>>(() => new Set(editing?.platforms ?? []));
  const [suggested, setSuggested] = useState<Set<PlatformId> | null>(null);
  const [season, setSeason] = useState<{ number: number | null; year: number | null }>(
    { number: initialSeason, year: editing ? editing.year : null });
  const [seasons, setSeasons] = useState<SeasonsState>({ state: 'loading' });
  const [saving, setSaving] = useState(false);
  // Tocar una plataforma a mano desactiva la preselección (se lee desde código asíncrono: ref)
  const touched = useRef(false);
  const [noteTouched, setNoteTouched] = useState(false);  // el texto de la nota se fija al llegar las sugerencias

  // Plataformas donde TMDB/JustWatch dice que está. Al añadir se preseleccionan (salvo que
  // ya se haya tocado alguna); al editar solo se señalan para no pisar lo guardado.
  useEffect(() => {
    let active = true;  // el diálogo puede cerrarse antes de que llegue la respuesta
    fetchSuggestedPlatforms(item.type, item.tmdb_id).then(found => {
      if (!active || found.length === 0) return;
      setSuggested(new Set(found));
      setNoteTouched(touched.current);
      if (mode === 'add' && !touched.current) setSelected(prev => new Set([...prev, ...found]));
    }, err => console.error('Error obteniendo plataformas:', err));
    return () => { active = false; };
  }, [item.type, item.tmdb_id, mode]);

  // Temporadas, si es serie
  useEffect(() => {
    if (item.type !== 'tv') return;
    let active = true;
    fetchTVDetails(item.tmdb_id).then(details => {
      if (!active) return;
      // En edición, item.year puede ser el de una temporada: el de la serie sale de TMDB
      const firstAir = details.first_air_date;
      setSeasons({
        state: 'ready',
        seasons: normalizeSeasons(details),
        showYear: firstAir ? parseInt(firstAir.slice(0, 4), 10) : item.year,
        totalEpisodes: details.number_of_episodes || null,
      });
    }, err => {
      console.error(err);
      if (active) setSeasons({ state: 'error' });
    });
    return () => { active = false; };
  }, [item.type, item.tmdb_id, item.year]);

  function togglePlatform(id: PlatformId, checked: boolean) {
    touched.current = true;  // a partir de aquí las sugerencias no cambian la selección
    setSelected(prev => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    try {
      // En edición, si la temporada no cambia, se reutiliza la duración guardada
      const keepDuration = editing != null
        && season.number === editing.season_number
        && editing.duration_minutes != null;
      const [duration, episodeCount, rating] = await Promise.all([
        keepDuration ? editing.duration_minutes : resolveDuration(item, season.number),
        resolveEpisodeCount(item, season.number),  // usa los detalles de la serie ya cacheados
        resolveRating(item),                       // al editar, refresca la nota
      ]);
      // Si falla (duplicado, error de red…), el diálogo sigue abierto con la selección
      const ok = await onSave({
        platforms:        [...selected],  // en el orden en que se marcaron, como antes
        season_number:    season.number,
        year:             season.year ?? item.year,
        duration_minutes: duration,
        episode_count:    episodeCount,
        rating:           rating ?? item.rating ?? null,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  }

  const subtitle = initialSeason ? `Serie · T${initialSeason}` : item.type === 'movie' ? 'Película' : 'Serie';
  const eps = (n: number | null | undefined) => (n ? <span className="option-eps">· {formatEpisodes(n)}</span> : null);
  const seasonRow = (key: string, number: number | null, year: number | null, label: string, n: number | null | undefined) => {
    const checked = season.number === number;
    return (
      <label key={key} className={`season-option${checked ? ' checked' : ''}`}>
        <input type="radio" name="season" checked={checked} onChange={() => setSeason({ number, year })} />
        <span className="option-radio" />
        <span className="option-label">{label} {eps(n)}</span>
        <span className="option-year">{year ?? '—'}</span>
      </label>
    );
  };

  return (
    <Dialog onClose={onClose} closeOnBackdrop>
      <form method="dialog" className="dialog-content" onSubmit={e => e.preventDefault()}>
        <header className="dialog-header">
          <h2>¿Dónde está disponible?</h2>
          <button type="button" className="dialog-close" aria-label="Cerrar" onClick={onClose}>×</button>
        </header>
        <div className="dialog-item-info">
          <div className="mini-poster"
               style={{ backgroundImage: `url('${item.poster_path ? posterURL(item.poster_path) : ''}')` }} />
          <div className="info-text">
            <p className="info-title">{item.title}</p>
            <p className="info-meta">{subtitle} · {item.year ?? '—'}</p>
          </div>
        </div>
        {item.type === 'tv' && (
          <div className="season-section">
            <h3 className="dialog-section-title">Temporada</h3>
            <div className={`season-options${seasons.state === 'loading' ? ' loading' : ''}`}>
              {seasons.state === 'loading' && 'Cargando temporadas…'}
              {seasons.state === 'error' && (
                <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  {mode === 'add'
                    ? 'No se pudo cargar la lista de temporadas. Se guardará como "toda la serie".'
                    : 'No se pudo cargar la lista de temporadas.'}
                </p>
              )}
              {seasons.state === 'ready' && [
                seasonRow('all', null, seasons.showYear, 'Toda la serie', seasons.totalEpisodes),
                ...seasons.seasons.map(s => seasonRow(String(s.number), s.number, s.year, `Temporada ${s.number}`, s.episodeCount)),
              ]}
            </div>
          </div>
        )}
        <h3 className="dialog-section-title">Plataformas</h3>
        <div className="platform-checkboxes">
          {PLATFORMS.map(p => (
            <label key={p.id} className={`platform-check${selected.has(p.id) ? ' checked' : ''}`}
                   style={platformColor(p.color)}>
              <span className="dot" />
              <input type="checkbox" checked={selected.has(p.id)} onChange={e => togglePlatform(p.id, e.target.checked)} />
              <span>{p.name}</span>
              {suggested?.has(p.id) && <span className="suggested-tag">disponible</span>}
            </label>
          ))}
        </div>
        {suggested && (
          <p className="providers-note">
            {mode === 'add' && !noteTouched
              ? 'Preseleccionadas según JustWatch. Revísalas antes de guardar.'
              : 'Las marcadas como “disponible” lo están según JustWatch.'}
          </p>
        )}
        <footer className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn-primary" disabled={saving} onClick={save}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
