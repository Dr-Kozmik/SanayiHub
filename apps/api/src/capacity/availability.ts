import { visibleCompanies, type Actor } from '../auth/actor.js';
import type { DbService } from '../db.service.js';
// Explicit opt-in for the local showcase. Never enable requests against real inventory.
export function localMachine(actor: Actor, capacity: { origin: string; company: {origin: string; zoneId: string} }) {
  return process.env.LOCAL_CAPACITY_REQUESTS === 'true'
    && process.env.NODE_ENV !== 'production'
    && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(process.env.DATABASE_URL!).hostname)
    && !!actor.companyId && actor.companyZoneId === capacity.company.zoneId
    && capacity.origin === 'DEMO' && capacity.company.origin === 'DEMO';
}

export async function availableCapacity(db: DbService, actor: Actor, zoneId: string) {
  const rows = await db.capacity.findMany({
    where: { active: true, closesAt: { gt: new Date() }, company: { AND: [visibleCompanies(actor), { zoneId }] } },
    orderBy: [{ title: 'asc' }, { id: 'asc' }],
    take: 100,
    include: {
      company: { select: { id: true, name: true, zoneId: true, origin: true } },
      reservations: {
        where: { endAt: { gt: new Date() }, status: { in: ['REQUESTED', 'APPROVED'] } },
        include: { company: { select: { id: true, name: true } } },
        orderBy: { startAt: 'asc' },
        take: 200,
      },
    },
  });
  return rows.map(({ reservations, ...c }) => ({
    ...c,
    company: { id: c.company.id, name: c.company.name },
    localMachine: localMachine(actor, c),
    isOwn: c.companyId === actor.companyId,
    reservations: reservations
      .filter((r) => r.status === 'APPROVED' || [c.companyId, r.companyId].includes(actor.companyId ?? ''))
      .map((r) => {
        const party = [c.companyId, r.companyId].includes(actor.companyId ?? '');
        return {
          id: r.id,
          startAt: r.startAt,
          endAt: r.endAt,
          status: r.status,
          note: party ? r.note : null,
          company: party ? r.company : null,
          isOwn: r.companyId === actor.companyId,
        };
      }),
  }));
}
