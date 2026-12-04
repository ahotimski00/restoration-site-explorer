import { describe, expect, it } from 'vitest';
import type { AssistantContext } from '../../types/assistant';
import { DEFAULT_FILTERS } from '../filters';
import { makeSite } from '../testSite';
import { applyAssistantActions } from './applyActions';
import { placeholderAssistant } from './placeholderAssistant';

const context: AssistantContext = {
  region: 'New Jersey',
  filters: DEFAULT_FILTERS,
  selectedSite: makeSite({ county: 'Salem' }),
  visibleSites: [makeSite(), makeSite({ id: 'b' })],
  totalSites: 10,
};

describe('placeholderAssistant', () => {
  it('is not connected and describes the context it would send', async () => {
    expect(placeholderAssistant.connected).toBe(false);
    const reply = await placeholderAssistant.ask('Which sites?', context);
    expect(reply.text).toContain("isn't connected yet");
    expect(reply.text).toContain('2 sites');
    expect(reply.text).toContain('Salem County');
    expect(reply.actions).toBeUndefined();
  });
});

describe('applyAssistantActions', () => {
  const state = { filters: DEFAULT_FILTERS, selectedId: null };
  const exists = (id: string) => id === 'known';

  it('merges filter changes and selects known sites in order', () => {
    const next = applyAssistantActions(
      state,
      [
        { type: 'setFilters', filters: { scoreMin: 60 } },
        { type: 'setFilters', filters: { protection: ['unprotected'] } },
        { type: 'selectSite', siteId: 'known' },
      ],
      exists,
    );
    expect(next.filters.scoreMin).toBe(60);
    expect(next.filters.protection).toEqual(['unprotected']);
    expect(next.filters.scoreMax).toBe(100);
    expect(next.selectedId).toBe('known');
  });

  it('ignores unknown site ids and can clear the selection', () => {
    expect(
      applyAssistantActions(state, [{ type: 'selectSite', siteId: 'nope' }], exists).selectedId,
    ).toBeNull();
    const selected = { ...state, selectedId: 'known' };
    expect(
      applyAssistantActions(selected, [{ type: 'clearSelection' }], exists).selectedId,
    ).toBeNull();
  });
});
