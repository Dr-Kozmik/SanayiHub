import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { DbService } from '../db.service.js';
import type { Actor } from '../auth/actor.js';
import type { Query } from './response.schema.js';
const memory = z.object({
  selections: z.array(z.object({ companyId: z.uuid(), listingId: z.uuid().optional() })).max(20),
  material: z.string().max(200).optional(),
  amount: z.string().max(60).optional(),
  direction: z.enum(['find_buyers', 'find_suppliers']).optional(),
  intent: z.string(),
  summary: z.string().max(600),
});
export type Memory = z.infer<typeof memory>;
@Injectable()
export class ConversationService {
  constructor(private db: DbService) {}
  async list(a: Actor, zoneId: string) {
    const rows = await this.db.aiConversation.findMany({
      where: { userId: a.userId, companyId: a.companyId, accessScope: a.accessScope ?? null, zoneId },
      select: { id: true, updatedAt: true, messages: { select: { question: true }, orderBy: { turn: 'asc' }, take: 1 } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: 50,
    });
    return rows.map(({ id, updatedAt, messages }) => ({ id, updatedAt, title: messages[0]?.question.slice(0, 100) || 'Sohbet' }));
  }
  async detail(a: Actor, zoneId: string, id: string) {
    const row = await this.db.aiConversation.findFirst({
      where: { id, userId: a.userId, companyId: a.companyId, accessScope: a.accessScope ?? null, zoneId },
      select: { id: true, revision: true, messages: {
        select: { question: true, summary: true, sources: true, turn: true }, orderBy: { turn: 'desc' }, take: 100,
      } },
    });
    if (!row) throw new NotFoundException('Konuşma bulunamadı');
    return { ...row, messages: row.messages.reverse() };
  }
  async load(a: Actor, q: Query) {
    const scope = { userId: a.userId, companyId: a.companyId, accessScope: a.accessScope ?? null, zoneId: q.zoneId };
    if (!q.conversationId && q.expectedRevision) throw new ConflictException('Yeni konuşma için sürüm sıfır olmalı.');
    if (!q.conversationId) return { scope, revision: 0, context: undefined };
    const row = await this.db.aiConversation.findFirst({ where: { id: q.conversationId, ...scope } });
    if (!row) throw new NotFoundException('Konuşma bulunamadı');
    if (q.expectedRevision !== undefined && q.expectedRevision !== row.revision)
      throw new ConflictException('Konuşma güncellendi. Son mesajları kontrol edin.');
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
