import { useMemo } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { landCoverTotals, scoreHistogram, totalDegradedHa } from '../lib/charts';
import { scoreClass } from '../lib/format';
import type { Site } from '../types/site';

// Register only what the two bar charts use, so the rest of Chart.js is tree-shaken.
Chart.register(BarElement, CategoryScale, LinearScale, Tooltip);

const INK = '#1f2a24';
const GRID = '#e6e2d8';

interface Props {
  sites: readonly Site[];
  totalSites: number;
}

const histogramOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { tooltip: { callbacks: { title: (items) => `Score ${items[0]?.label ?? ''}` } } },
  scales: {
    x: { grid: { display: false }, ticks: { color: INK, font: { size: 10 } } },
    y: { beginAtZero: true, grid: { color: GRID }, ticks: { color: INK, precision: 0 } },
  },
};

const landCoverOptions: ChartOptions<'bar'> = {
  indexAxis: 'y',
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    tooltip: {
      callbacks: { label: (item) => `${Math.round(item.parsed.x ?? 0).toLocaleString()} ha` },
    },
  },
  scales: {
    x: {
      beginAtZero: true,
      grid: { color: GRID },
      ticks: { color: INK, callback: (v) => `${Number(v) / 1000}k` },
      title: { display: true, text: 'hectares', color: INK },
    },
    y: { grid: { display: false }, ticks: { color: INK, font: { size: 11 } } },
  },
};

export function ChartPanel({ sites, totalSites }: Props) {
  const bins = useMemo(() => scoreHistogram(sites), [sites]);
  const cover = useMemo(() => landCoverTotals(sites).filter((c) => c.hectares > 0), [sites]);
  const degradedHa = useMemo(() => totalDegradedHa(sites), [sites]);

  const histogramData = {
    labels: bins.map((b) => b.label),
    datasets: [
      {
        data: bins.map((b) => b.count),
        backgroundColor: bins.map((b) => scoreClass(b.min).color),
        borderColor: 'rgba(0,0,0,0.25)',
        borderWidth: 1,
      },
    ],
  };
  const landCoverData = {
    labels: cover.map((c) => c.group.label),
    datasets: [
      {
        data: cover.map((c) => c.hectares),
        backgroundColor: cover.map((c) => c.group.color),
        borderColor: 'rgba(0,0,0,0.25)',
        borderWidth: 1,
      },
    ],
  };

  const histogramSummary = bins.map((b) => `${b.label}: ${b.count}`).join(', ');
  const coverSummary = cover
    .map((c) => `${c.group.label}: ${Math.round(c.hectares).toLocaleString()} ha`)
    .join(', ');

  return (
    <section className="panel" aria-labelledby="charts-heading">
      <h2 id="charts-heading">Filtered sites</h2>
      <p className="stat-line" aria-live="polite">
        <strong>{sites.length.toLocaleString()}</strong> of {totalSites.toLocaleString()} sites,{' '}
        <strong>{Math.round(degradedHa).toLocaleString()} ha</strong> of converted land
      </p>

      {sites.length === 0 ? (
        <p className="empty">No sites match these filters. Try widening the score range.</p>
      ) : (
        <>
          <h3 className="chart-title">Score distribution</h3>
          <div className="chart chart--histogram">
            <Bar
              data={histogramData}
              options={histogramOptions}
              role="img"
              aria-label={`Histogram of site counts by score: ${histogramSummary}`}
            />
          </div>
          <h3 className="chart-title">Land cover in these sites</h3>
          <div className="chart chart--landcover">
            <Bar
              data={landCoverData}
              options={landCoverOptions}
              role="img"
              aria-label={`Total land cover area: ${coverSummary}`}
            />
          </div>
        </>
      )}
    </section>
  );
}
