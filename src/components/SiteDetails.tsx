import { useEffect, useRef } from 'react';
import { formatArea, formatPercent, formatScore, scoreClass } from '../lib/format';
import { DEGRADED_LABELS, PROTECTION_LABELS } from '../lib/labels';
import { buildWhySummary } from '../lib/summary';
import type { Site } from '../types/site';
import { LandCoverBar } from './LandCoverBar';

interface Props {
  site: Site;
  /** True when the current filters hide this site on the map. */
  hiddenByFilters: boolean;
  onClose: () => void;
}

export function SiteDetails({ site, hiddenByFilters, onClose }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const band = scoreClass(site.score);

  // Move focus to the panel when a new site is selected, so keyboard and
  // screen reader users land on the details instead of staying on the map.
  useEffect(() => {
    headingRef.current?.focus();
  }, [site.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <section className="details" aria-labelledby="details-heading">
      <div className="details__header">
        <h2 id="details-heading" ref={headingRef} tabIndex={-1}>
          {site.county} County site
        </h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close site details and show filters"
        >
          ×
        </button>
      </div>

      <p className="details__score">
        <span
          className="score-chip"
          style={{ background: band.color, color: band.min >= 61 ? '#fff' : '#1f2a24' }}
        >
          {formatScore(site.score)}
        </span>
      </p>

      {hiddenByFilters && (
        <p className="notice">This site is hidden on the map by the current filters.</p>
      )}

      <h3>Why this site</h3>
      <p className="details__why">{buildWhySummary(site)}</p>

      <dl className="details__stats">
        <dt>Hexagon size</dt>
        <dd>{formatArea(site.area_ha)}</dd>
        <dt>Converted land</dt>
        <dd>
          {formatArea(site.degraded_ha)}, {formatPercent(site.pct_degraded)}
        </dd>
        <dt>Main converted type</dt>
        <dd>{DEGRADED_LABELS[site.dominant_degraded]}</dd>
        <dt>Forest and wetland nearby</dt>
        <dd>{formatPercent(site.pct_neighbor_natural)} of neighboring hexagons</dd>
        <dt>Protection</dt>
        <dd>
          {PROTECTION_LABELS[site.protection]}
          {site.pct_protected > 0 && ` (${formatPercent(site.pct_protected)} protected)`}
        </dd>
      </dl>

      <h3>Land cover</h3>
      <LandCoverBar site={site} />

      <p className="details__id">H3 cell {site.id}</p>
    </section>
  );
}
