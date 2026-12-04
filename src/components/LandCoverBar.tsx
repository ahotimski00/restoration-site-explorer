import { LAND_COVER_GROUPS } from '../lib/landCover';
import { formatPercent } from '../lib/format';
import type { Site } from '../types/site';

/** Stacked bar of a site's land cover, with a text list for screen readers and the legend. */
export function LandCoverBar({ site }: { site: Site }) {
  const groups = LAND_COVER_GROUPS.filter((g) => site[g.key] > 0);
  return (
    <div className="landcover">
      <div className="landcover__bar" aria-hidden="true">
        {groups.map((g) => (
          <span
            key={g.key}
            className="landcover__segment"
            style={{ width: `${site[g.key]}%`, background: g.color }}
          />
        ))}
      </div>
      <ul className="landcover__list">
        {groups.map((g) => (
          <li key={g.key}>
            <span
              className="landcover__swatch"
              style={{ background: g.color }}
              aria-hidden="true"
            />
            {g.label}
            {g.degraded && <span className="landcover__tag"> converted</span>}
            <span className="landcover__value">{formatPercent(site[g.key])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
