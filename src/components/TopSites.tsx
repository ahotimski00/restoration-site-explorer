import { DEGRADED_LABELS } from '../lib/labels';
import type { Site } from '../types/site';

interface Props {
  sites: readonly Site[];
  onSelect: (id: string) => void;
  limit?: number;
}

/** Keyboard-reachable way to pick sites without clicking the map. */
export function TopSites({ sites, onSelect, limit = 10 }: Props) {
  const top = [...sites].sort((a, b) => b.score - a.score).slice(0, limit);
  return (
    <section className="panel" aria-labelledby="top-sites-heading">
      <h2 id="top-sites-heading">Top sites</h2>
      {top.length === 0 ? (
        <p className="empty">No sites match these filters.</p>
      ) : (
        <ol className="top-sites">
          {top.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="top-sites__item"
                onClick={() => {
                  onSelect(s.id);
                }}
              >
                <span className="top-sites__score">{s.score}</span>
                <span>
                  {s.county} County
                  <span className="top-sites__meta">
                    {DEGRADED_LABELS[s.dominant_degraded]}, {Math.round(s.degraded_ha)} ha
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
