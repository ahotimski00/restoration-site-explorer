import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@arcgis/core/assets/esri/themes/light/main.css';
import './styles.css';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { placeholderAssistant } from './lib/assistant/placeholderAssistant';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// Swap `placeholderAssistant` for a real AssistantProvider to connect an agent.
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App assistant={placeholderAssistant} />
    </ErrorBoundary>
  </StrictMode>,
);
