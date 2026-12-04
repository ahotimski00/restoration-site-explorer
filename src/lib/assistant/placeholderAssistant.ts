import type { AssistantContext, AssistantProvider, AssistantReply } from '../../types/assistant';

/** Stand-in provider: no model is called. It echoes what an agent would receive. */
export const placeholderAssistant: AssistantProvider = {
  name: 'Placeholder',
  connected: false,
  ask(_question: string, context: AssistantContext): Promise<AssistantReply> {
    const selected = context.selectedSite
      ? ` and the selected ${context.selectedSite.county} County site`
      : '';
    return Promise.resolve({
      text:
        `The assistant isn't connected yet. When it is, it will receive your question with ` +
        `the ${context.visibleSites.length.toLocaleString()} sites that match your filters` +
        `${selected}, and can adjust filters or select sites for you.`,
    });
  },
};
