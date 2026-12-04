import type { Filters } from './filters';
import type { Site } from './site';

/** What the app tells an assistant about the current view. */
export interface AssistantContext {
  region: string;
  filters: Filters;
  selectedSite: Site | null;
  /** Sites passing the current filters, highest score first. */
  visibleSites: readonly Site[];
  totalSites: number;
}

/**
 * Things an assistant may ask the app to do. Keeping these as data (not
 * callbacks) means the app stays in control and every action can be tested.
 */
export type AssistantAction =
  | { type: 'setFilters'; filters: Partial<Filters> }
  | { type: 'selectSite'; siteId: string }
  | { type: 'clearSelection' };

export interface AssistantReply {
  text: string;
  actions?: readonly AssistantAction[];
}

export interface AssistantMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

/**
 * The seam for a future LLM agent. Implementations might call a backend that
 * runs a tool-using model over the site data; the UI only depends on this.
 */
export interface AssistantProvider {
  readonly name: string;
  /** False for the placeholder; the UI labels the panel accordingly. */
  readonly connected: boolean;
  ask(
    question: string,
    context: AssistantContext,
    options?: { signal?: AbortSignal },
  ): Promise<AssistantReply>;
}
