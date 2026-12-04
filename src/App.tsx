import { MapPanel } from './components/MapPanel';

export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Restoration Site Explorer</h1>
        <p className="app-subtitle">Candidate ecological restoration sites in New Jersey</p>
      </header>
      <aside className="sidebar" aria-label="Filters and site details">
        <p className="placeholder">Filters, site details and charts will appear here.</p>
      </aside>
      <main className="main">
        <MapPanel />
      </main>
    </div>
  );
}
