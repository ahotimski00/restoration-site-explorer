import type { AssistantAction } from '../../types/assistant';
import type { Filters } from '../../types/filters';

export interface ViewState {
  filters: Filters;
  selectedId: string | null;
}

/** Apply assistant actions to app state; unknown site ids are ignored. */
export function applyAssistantActions(
  state: ViewState,
  actions: readonly AssistantAction[],
  siteExists: (id: string) => boolean,
): ViewState {
  return actions.reduce<ViewState>((acc, action) => {
    switch (action.type) {
      case 'setFilters':
        return { ...acc, filters: { ...acc.filters, ...action.filters } };
      case 'selectSite':
        return siteExists(action.siteId) ? { ...acc, selectedId: action.siteId } : acc;
      case 'clearSelection':
        return { ...acc, selectedId: null };
    }
  }, state);
}
