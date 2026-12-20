import { BadRequestException, ConflictException, Controller, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, requireCompany, requireCompanyAdmin, visibleCompanies, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { apiSchema, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { DbService } from '../db.service.js';
import { notify } from '../deals/deals.service.js';

const stamp = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
const HOUR = 3_600_000;
const createSchema = z.strictObject({
  kind: z.enum(['CNC', 'LASER', 'PAINT', 'TEST', 'CRANE', 'STORAGE', 'OTHER']), title: text(160), description: text(1000).optional(),
  hourlyPriceMinor: z.number().int().min(0).max(2_000_000_000).nullable(), opensAt: stamp, closesAt: stamp,
}).refine((v) => v.closesAt > v.opensAt, { path: ['closesAt'], message: 'Bitiş başlangıçtan sonra olmalı' });
const reserveSchema = z.strictObject({ startAt: stamp, hours: z.number().int().min(1).max(24 * 30), note: text(500).optional() });
const decideSchema = z.strictObject({ action: z.enum(['approve', 'reject', 'cancel']) });
const zoneSchema = z.strictObject({ zoneId: uuid });
const LINK = '/operasyonlar?sekme=kapasite';

@ApiTags('capacity')
@Controller('capacity')
export class CapacityController {
  constructor(private readonly db: DbService) {}

  /** Herkes yalnız onaylı (dolu) aralıkları görür; talep eden firma ve not, taraflar dışında gizlidir. */
  @Get()
  async list(@CurrentActor() actor: Actor, @ZQuery(zoneSchema) { zoneId }: z.output<typeof zoneSchema>) {
    const rows = await this.db.capacity.findMany({
      where: { active: true, closesAt: { gt: new Date() }, company: { AND: [visibleCompanies(actor), { zoneId }] } }, orderBy: [{ title: 'asc' }, { id: 'asc' }], take: 100,
      include: { company: { select: { id: true, name: true } }, reservations: { where: { endAt: { gt: new Date() }, status: { in: ['REQUESTED', 'APPROVED'] } }, include: { company: { select: { id: true, name: true } } }, orderBy: { startAt: 'asc' }, take: 200 } },
    });
    return rows.map(({ reservations, ...c }) => ({
      ...c, isOwn: c.companyId === actor.companyId,
      reservations: reservations.filter((r) => r.status === 'APPROVED' || [c.companyId, r.companyId].includes(actor.companyId ?? '')).map((r) => {
        const party = [c.companyId, r.companyId].includes(actor.companyId ?? '');
        return { id: r.id, startAt: r.startAt, endAt: r.endAt, status: r.status, note: party ? r.note : null, company: party ? r.company : null, isOwn: r.companyId === actor.companyId };
      }),
    }));
  }

  @Post() @ApiBody(apiSchema(createSchema))
  async create(@CurrentActor() actor: Actor, @ZBody(createSchema) body: z.output<typeof createSchema>) {
    const company = await this.active(requireCompanyAdmin(actor));
    const { description, ...data } = body;
    return this.db.$transaction(async (tx) => {
      const row = await tx.capacity.create({ data: { ...data, description: description ?? null, companyId: company.id, origin: company.origin === 'DEMO' ? 'DEMO' : 'USER' } });
      await audit(tx, actor, 'capacity.create', row.id);
      return row;
    });
  }
  @Patch(':id/close')
  async close(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.db.capacity.updateMany({ where: { id, companyId: requireCompanyAdmin(actor) }, data: { active: false } });
    if (!count) throw new NotFoundException('Kapasite bulunamadı');
    return { ok: true };
  }

  @Post(':id/reservations') @ApiBody(apiSchema(reserveSchema))
  async reserve(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(reserveSchema) body: z.output<typeof reserveSchema>) {
    const company = await this.active(requireCompany(actor));
    const capacity = await this.db.capacity.findFirst({ where: { id, active: true, company: visibleCompanies(actor) } });
    if (!capacity) throw new NotFoundException('Kapasite bulunamadı');
    if (capacity.companyId === company.id) throw new BadRequestException('Kendi kapasiteniz için talep oluşturamazsınız');
    const endAt = new Date(body.startAt.getTime() + body.hours * HOUR);
    if (body.startAt < new Date() || body.startAt < capacity.opensAt || endAt > capacity.closesAt) throw new BadRequestException('Seçilen saatler kapasitenin açık olduğu aralıkta değil');
    const overlap = { capacityId: id, startAt: { lt: endAt }, endAt: { gt: body.startAt } };
    if (await this.db.capacityReservation.count({ where: { ...overlap, OR: [{ status: 'APPROVED' }, { status: 'REQUESTED', companyId: company.id }] } })) throw new ConflictException('Bu saatler dolu veya zaten talep ettiniz');
    return this.db.$transaction(async (tx) => {
      const row = await tx.capacityReservation.create({ data: { capacityId: id, companyId: company.id, startAt: body.startAt, endAt, note: body.note ?? null } });
      await notify(tx, capacity.companyId, `${company.name} "${capacity.title}" için saat talep etti`, LINK);
      await audit(tx, actor, 'reservation.create', row.id);
      return row;
    });
  }

  @Post('reservations/:id/decision') @HttpCode(200) @ApiBody(apiSchema(decideSchema))
  async decide(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(decideSchema) { action }: z.output<typeof decideSchema>) {
    const companyId = requireCompanyAdmin(actor);
    const cancel = action === 'cancel';
    const row = await this.db.capacityReservation.findFirst({ where: { id, ...(cancel ? { companyId } : { capacity: { companyId } }) }, include: { capacity: true } });
    if (!row) throw new NotFoundException('Talep bulunamadı');
    const status = ({ approve: 'APPROVED', reject: 'REJECTED', cancel: 'CANCELLED' } as const)[action];
    try {
      await this.db.$transaction(async (tx) => {
        const { count } = await tx.capacityReservation.updateMany({ where: { id, status: cancel ? { in: ['REQUESTED', 'APPROVED'] } : 'REQUESTED' }, data: { status } });
        if (!count) throw new ConflictException('Talep zaten sonuçlanmış');
        await notify(tx, cancel ? row.capacity.companyId : row.companyId, `"${row.capacity.title}" talebi ${{ approve: 'onaylandı', reject: 'reddedildi', cancel: 'iptal edildi' }[action]}`, LINK);
        await audit(tx, actor, `reservation.${action}`, id);
      });
    } catch (error) {
      if (/capacity_no_overlap|23P01/.test(`${String(error)} ${JSON.stringify(error)}`)) throw new ConflictException('Bu aralıkta onaylı başka bir rezervasyon var');
      throw error;
    }
    return { id, status };
  }

  private async active(id: string) {
    const company = await this.db.company.findUniqueOrThrow({ where: { id }, select: { id: true, name: true, status: true, origin: true } });
    if (company.status !== 'ACTIVE') throw new ConflictException('Firmanız onaylandıktan sonra kullanabilirsiniz');
    return company;
  }
}
