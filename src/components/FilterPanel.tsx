import { useId } from 'react';
import { activeFilterCount, DEFAULT_FILTERS, toggleValue } from '../lib/filters';
import {
  DEGRADED_LABELS,
  DEGRADED_TYPES,
  PROTECTION_LABELS,
  PROTECTION_STATUSES,
} from '../lib/labels';
import type { Filters } from '../types/filters';

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
}

interface RangeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}

function RangeInput({ label, value, min, max, step, unit = '', onChange }: RangeProps) {
  const id = useId();
  return (
    <div className="range">
      <label htmlFor={id} className="range__label">
        <span>{label}</span>
        <output htmlFor={id} className="range__value">
          {value}
          {unit}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          onChange(Number(e.target.value));
        }}
      />
    </div>
  );
}

export function FilterPanel({ filters, onChange }: Props) {
  const active = activeFilterCount(filters);
  const set = (patch: Partial<Filters>) => {
    onChange({ ...filters, ...patch });
  };

  return (
    <section className="panel" aria-labelledby="filters-heading">
      <div className="panel__header">
        <h2 id="filters-heading" tabIndex={-1}>
          Filters
        </h2>
        <button
          type="button"
          className="link-button"
          onClick={() => {
            onChange(DEFAULT_FILTERS);
          }}
          disabled={active === 0}
        >
          Reset{active > 0 ? ` (${active})` : ''}
        </button>
      </div>

      <fieldset className="fieldset">
        <legend>Opportunity score</legend>
        <RangeInput
          label="Minimum"
          value={filters.scoreMin}
          min={0}
          max={100}
          step={5}
          onChange={(v) => {
            set({ scoreMin: v, scoreMax: Math.max(v, filters.scoreMax) });
          }}
        />
        <RangeInput
          label="Maximum"
          value={filters.scoreMax}
          min={0}
          max={100}
          step={5}
          onChange={(v) => {
            set({ scoreMax: v, scoreMin: Math.min(v, filters.scoreMin) });
          }}
        />
      </fieldset>

      <fieldset className="fieldset">
        <legend>Site size</legend>
        <RangeInput
          label="Minimum converted area"
          value={filters.minDegradedHa}
          min={0}
          max={70}
          step={5}
          unit=" ha"
          onChange={(v) => {
            set({ minDegradedHa: v });
          }}
        />
      </fieldset>

      <fieldset className="fieldset">
        <legend>Protection status</legend>
        {PROTECTION_STATUSES.map((status) => (
          <label key={status} className="checkbox">
            <input
              type="checkbox"
              checked={filters.protection.includes(status)}
              onChange={() => {
                set({ protection: toggleValue(filters.protection, status, PROTECTION_STATUSES) });
              }}
            />
            {PROTECTION_LABELS[status]}
          </label>
        ))}
      </fieldset>

      <fieldset className="fieldset">
        <legend>Main converted land type</legend>
        {DEGRADED_TYPES.map((type) => (
          <label key={type} className="checkbox">
            <input
              type="checkbox"
              checked={filters.degradedTypes.includes(type)}
              onChange={() => {
                set({ degradedTypes: toggleValue(filters.degradedTypes, type, DEGRADED_TYPES) });
              }}
            />
            {DEGRADED_LABELS[type]}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
