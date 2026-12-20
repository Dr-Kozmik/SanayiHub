import type { Actor } from '../auth/actor.js';
import type { Prisma } from '../generated/prisma/client.js';
/** Duyarlı içerik yazılmaz; yalnız eylem ve varlık kimliği. */
export const audit = (tx: Prisma.TransactionClient, actor: Actor, action: string, entityId?: string, zoneId?: string) =>
  tx.auditLog.create({
    data: { userId: actor.userId, companyId: actor.companyId, zoneId: zoneId ?? actor.companyZoneId, action, entityId: entityId ?? null },
  });
