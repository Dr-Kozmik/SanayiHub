import { tool, search } from './shared.js';
export const knowledgeTools = [
  tool('search_knowledge_base', search, async (s, q) =>
    (await s.services.retrieval.search(s.actor, s.zoneId, q.search ?? s.text)).map((d) => ({
      type: 'document' as const,
      title: d.heading,
      detail: d.content,
      source: d.source + '@' + d.version + '#' + d.contentHash,
    })),
  ),
];
