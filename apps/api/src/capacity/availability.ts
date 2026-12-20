import { visibleCompanies, type Actor } from '../auth/actor.js';
import type { DbService } from '../db.service.js';
export async function availableCapacity(db: DbService, actor: Actor, zoneId: string) {
  const rows = await db.capacity.findMany({
    where: { active: true, closesAt: { gt: new Date() }, company: { AND: [visibleCompanies(actor), { zoneId }] } },
    orderBy: [{ title: 'asc' }, { id: 'asc' }],
    take: 100,
    include: {
      company: { select: { id: true, name: true } },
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
