import { SCORE_CLASSES } from '../lib/scoreClasses';

export function Legend() {
  return (
    <section className="legend" aria-labelledby="legend-title">
      <h2 id="legend-title" className="legend__title">
        Restoration opportunity
      </h2>
      <ul className="legend__list">
        {[...SCORE_CLASSES].reverse().map((c) => (
          <li key={c.label} className="legend__item">
            <span className="legend__swatch" style={{ background: c.color }} aria-hidden="true" />
            <span>
              {c.label}{' '}
              <span className="legend__range">
                ({c.min}-{c.max})
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
