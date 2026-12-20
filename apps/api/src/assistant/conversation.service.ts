import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { DbService } from '../db.service.js';
import type { Actor } from '../auth/actor.js';
import type { Query } from './response.schema.js';
const memory = z.object({
  selections: z.array(z.object({ companyId: z.uuid(), listingId: z.uuid().optional() })).max(20),
  material: z.string().max(200).optional(),
  intent: z.string(),
  summary: z.string().max(600),
});
export type Memory = z.infer<typeof memory>;
@Injectable()
export class ConversationService {
  constructor(private db: DbService) {}
  async load(a: Actor, q: Query) {
    const scope = { userId: a.userId, companyId: a.companyId, zoneId: q.zoneId };
    if (!q.conversationId) return { scope, revision: 0, context: undefined };
    const row = await this.db.aiConversation.findFirst({ where: { id: q.conversationId, ...scope } });
    if (!row) throw new NotFoundException('Konuşma bulunamadı');
    return { scope, revision: row.revision, context: memory.parse(row.context) };
  }
  async save(state: Awaited<ReturnType<ConversationService['load']>>, q: Query, next: Memory, sources: string[]) {
    const context = memory.parse(next);
    const revision = state.revision + 1;
    const messages = { create: { turn: revision, question: q.text, summary: context.summary, sources } };
    const data = { context, revision, messages };
    if (!q.conversationId) return (await this.db.aiConversation.create({ data: { ...state.scope, ...data } })).id;
    try {
      return (await this.db.aiConversation.update({ where: { id: q.conversationId, ...state.scope, revision: state.revision }, data }))
        .id;
    } catch (e) {
      if ((e as { code?: string }).code === 'P2025') throw new ConflictException('Konuşma güncellendi. Yeniden deneyin.');
      throw e;
    }
  }
}
