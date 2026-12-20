import { z } from 'zod';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Actor } from '../auth/actor.js';
import { DbService } from '../db.service.js';
import { ConversationService } from './conversation.service.js';
import { OrchestratorService } from './orchestrator.service.js';
import { missing, responseSchema, type Query } from './response.schema.js';
@Injectable()
export class AssistantService {
  constructor(
    private db: DbService,
    private conversations: ConversationService,
    private orchestrator: OrchestratorService,
  ) {}
  async query(actor: Actor, input: Query) {
    const zone = await this.db.industrialZone.findUnique({ where: { id: input.zoneId }, select: { id: true } });
    if (!zone) throw new NotFoundException('Bölge bulunamadı');
    const state = await this.conversations.load(actor, input);
    const result = await this.orchestrator.answer(actor, input, state.context);
    const { cards, intent } = result;
    const demo = cards.some((c) => c.origin?.includes('DEMO'));
    const summary = (demo ? 'Simülasyon · ' : '') + result.summary;
    const sources = [...new Set(cards.map((c) => c.source))];
    const selections = cards.flatMap((c) => (c.companyId ? [{ companyId: c.companyId, listingId: c.listingId }] : []));
    const status =
      intent === 'unsupported'
        ? 'unsupported'
        : cards.some((c) => c.type === 'draft')
          ? 'draft'
          : result.summary === missing || (!cards.length && intent !== 'overview' && intent !== 'chat')
            ? 'missing_data'
            : 'ok';
    const actions = cards.flatMap((c) => (c.action ? [c.action] : []));
    if (intent === 'resource_match') actions.push('SHOW_MATCHES');
    if ('draft' in result && result.draft) actions.push('PREPARE_DRAFT');
    const output = responseSchema.omit({ conversationId: true }).parse({
      ...result,
      revision: state.revision + 1,
      summary,
      message: summary,
      status,
      sources,
      actions: [...new Set(actions)],
      entities: cards.flatMap((c) => (c.companyId ? [{ id: c.companyId, name: c.title }] : [])),
      missingFields:
        'missingFields' in result
          ? (result.missingFields ?? [])
          : intent === 'offer_draft'
            ? ['Miktar', 'Birim fiyat']
            : intent === 'reservation_draft'
              ? ['Başlangıç', 'Süre']
              : [],
    });
    const conversationId = await this.conversations.save(
      state,
      input,
      {
        selections,
        amount: 'quantity' in result && 'unit' in result ? result.quantity ? String(result.quantity).replace('.', ',') + ' ' + result.unit : undefined : state.context?.amount,
        direction: 'direction' in result ? result.direction === 'find_suppliers' ? 'find_suppliers' : 'find_buyers' : state.context?.direction,
        material:
          'material' in result && result.material
            ? z.object({ name: z.string() }).parse(result.material).name
            : state.context?.material,
        intent,
        summary: summary.slice(0, 600),
      },
      sources,
    );
    return { ...output, conversationId };
  }
}
