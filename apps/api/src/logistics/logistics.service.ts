import { mappedPoint } from '../directory/location.js';
import type { ShipmentInput } from './logistics.controller.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { managesZone, requireCompany, requireCompanyAdmin, type Actor } from '../auth/actor.js';
import { audit } from '../common/audit.js';
import { distanceM, type Point } from '../common/geo.js';
import { convert } from '../common/units.js';
import { DbService } from '../db.service.js';
import { notify } from '../deals/deals.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MatchingService } from '../matching/matching.service.js';
import { groupLoads, quoteMinor, type Load } from './routing.js';

const include = {
  carrier: true,
  agreement: { include: { impact: true, offer: { include: { listing: { select: { title: true, materialId: true, origin: true, legalClass: true } } } } } },
} as const;
type ShipmentFull = Prisma.ShipmentGetPayload<{ include: typeof include }>;
const NONE = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class LogisticsService {
  constructor(private readonly db: DbService, private readonly matching: MatchingService) {}

  private party = (id: string): Prisma.OfferWhereInput => ({ OR: [{ sellerId: id }, { buyerId: id }] });
  private async places(ids: string[]) {
    const rows = await this.db.company.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, zoneId: true, origin: true, facilities: { select:{ lat:true, lon:true, geoSource:true, footprint:true }, take: 2 } } });
    return new Map(rows.map((c) => [c.id, { id: c.id, name: c.name, zoneId: c.zoneId, origin: c.origin, point: c.facilities.length===1 && c.facilities[0] && c.facilities[0].lat!==null && c.facilities[0].lon!==null && (c.origin === 'DEMO' || (mappedPoint(c.facilities[0]) && !/temsili|sentetik|örnek/i.test(c.facilities[0].geoSource!))) ? ({ lat: c.facilities[0].lat!, lon: c.facilities[0].lon! } satisfies Point) : null }]));
  }

  async list(actor: Actor) {
    const rows = await this.db.shipment.findMany({ where: { agreement: { offer: this.party(requireCompany(actor)) } }, include, orderBy: { createdAt: 'desc' }, take: 100 });
    const places = await this.places(rows.flatMap((s) => [s.agreement.offer.sellerId, s.agreement.offer.buyerId]));
    return rows.map((s) => ({ ...s, from: places.get(s.agreement.offer.sellerId), to: places.get(s.agreement.offer.buyerId) }));
  }

  async create(actor: Actor, input: ShipmentInput) {
    const companyId = requireCompanyAdmin(actor);
    const agreement = await this.db.agreement.findFirst({ where: { id: input.agreementId, offer: this.party(companyId) }, include: { shipment: true, offer: { include: { listing: true } } } });
    if (!agreement) throw new NotFoundException('Anlaşma bulunamadı');
    if (agreement.shipment || agreement.status !== 'AGREED') throw new ConflictException('Bu anlaşma için sevkiyat zaten oluşturulmuş');
    const { offer } = agreement;
    if (!['PRODUCT', 'BY_PRODUCT'].includes(offer.listing.legalClass))
      throw new ConflictException('Malzemenin yasal sınıfı ürün veya yan ürün olarak netleşmeden sevkiyat planlanamaz. Atık için lisanslı tesis ve taşıyıcı gerekir.');
    const mass = convert(Number(offer.quantity), offer.unit, 'kg');
    const loadKg = mass ?? (input.loadKg ? Number(input.loadKg) : null);
    if (!loadKg) throw new BadRequestException(`${offer.unit} birimi kilograma çevrilemez; yük ağırlığını girin`);
    if (input.capacityKg && input.capacityKg < loadKg) throw new ConflictException('Yük araç kapasitesini aşıyor');
    if (Date.parse(input.windowEnd) <= Date.now()) throw new ConflictException('Geçmiş zaman aralığı kullanılamaz');
    const trDay = (stamp: string) => new Date(Date.parse(stamp) + 3 * 3600_000).toISOString().slice(0,10);
    if ((offer.listing.availableFrom && trDay(input.windowStart) < offer.listing.availableFrom.toISOString().slice(0,10)) ||
        (offer.listing.availableUntil && trDay(input.windowEnd) > offer.listing.availableUntil.toISOString().slice(0,10)))
      throw new ConflictException('Sevkiyat aralığı ilanın uygunluk dönemi dışında');
    const places = await this.places([offer.sellerId, offer.buyerId]);
    const [a, b] = [places.get(offer.sellerId)?.point, places.get(offer.buyerId)?.point];
    return this.db.$transaction(async (tx) => {
      const row = await tx.shipment.create({
        data: { ...input, agreementId: agreement.id, loadKg, windowStart: new Date(input.windowStart), windowEnd: new Date(input.windowEnd), distanceM: a && b ? distanceM(a, b) : null },
      });
      await notify(tx, offer.sellerId === companyId ? offer.buyerId : offer.sellerId, `"${offer.listing.title}" için sevkiyat planlandı`, '/operasyonlar?sekme=lojistik', 'notifyLogistics');
      await audit(tx, actor, 'shipment.create', row.id);
      return row;
    }).catch((e: { code?: string }) => { throw e.code === 'P2002' ? new ConflictException('Sevkiyat zaten oluşturulmuş') : e; });
  }

  private async own(actor: Actor, id: string): Promise<ShipmentFull> {
    const row = await this.db.shipment.findFirst({ where: { id, agreement: { offer: this.party(requireCompany(actor)) } }, include });
    if (!row) throw new NotFoundException('Sevkiyat bulunamadı');
    return row;
  }
  /** Tarifeden hesaplanan tahmin; taşıyıcıdan alınmış bağlayıcı teklif değildir. */
  async quotes(actor: Actor, id: string) {
    const shipment = await this.own(actor, id);
    if (shipment.vehicleMode !== 'SHARED') return { items: [], note: 'Firma beyanı, ücret tahmini bulunmuyor' };
    if (shipment.distanceM === null) return { distanceType: 'unknown', items: [], note: 'Tesis konumu doğrulanmadığı için ücret hesaplanamıyor' };
    const carriers = await this.db.carrier.findMany({ where: { origin: 'DEMO' }, orderBy: { capacityKg: 'asc' } });
    return {
      source: 'DEMO_TARIFF', binding: false, validUntil: shipment.windowEnd, distanceType: 'straight_line', distanceM: shipment.distanceM, note: 'Kuş uçuşu mesafe ve örnek tarifeyle tahmin; bağlayıcı değildir',
      items: carriers.map((c) => ({
        carrierId: c.id, name: c.name, vehicle: c.vehicle, capacityKg: c.capacityKg, origin: c.origin, authorizedNote: c.authorizedNote,
        fits: c.capacityKg >= Number(shipment.loadKg), quoteMinor: quoteMinor(c, shipment.distanceM!), currency: shipment.currency,
      })),
    };
  }

  async advance(actor: Actor, id: string, input: { action: 'confirm' | 'pickup' | 'deliver' | 'cancel'; carrierId?: string; proof?: string }) {
    const companyId = actor.specialty === 'LOGISTICS' ? requireCompany(actor) : requireCompanyAdmin(actor);
    const shipment = await this.own(actor, id);
    const { offer } = shipment.agreement;
    const move = async (from: ShipmentFull['status'][], data: Prisma.ShipmentUncheckedUpdateManyInput, then?: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
      await this.db.$transaction(async (tx) => {
        const { count } = await tx.shipment.updateMany({ where: { id, status: { in: from } }, data });
        if (!count) throw new ConflictException('Sevkiyat bu adım için uygun durumda değil');
        await then?.(tx);
        await notify(tx, offer.sellerId === companyId ? offer.buyerId : offer.sellerId, `"${offer.listing.title}" sevkiyatı güncellendi`, '/operasyonlar?sekme=lojistik', 'notifyLogistics');
        await audit(tx, actor, `shipment.${input.action}`, id);
      });
      return this.own(actor, id);
    };
    const proof = () => { if (!input.proof) throw new BadRequestException('Teslim kanıtı notu gerekli'); return input.proof; };

    if (['confirm','pickup'].includes(input.action) && shipment.windowEnd <= new Date()) throw new ConflictException('Planın süresi doldu');
    if (input.action !== 'cancel' && await this.db.company.count({ where: { id: { in: [offer.sellerId, offer.buyerId] }, status: 'ACTIVE', origin: 'DEMO' } }) !== 2)
      throw new ConflictException('Taşıma yetkisi doğrulanmadan yalnız plan ve iptal mümkündür');
    if (input.action === 'confirm') {
      if (shipment.vehicleMode !== 'SHARED') {
        if (input.carrierId || !shipment.capacityKg || shipment.capacityKg < Number(shipment.loadKg)) throw new ConflictException('Araç kapasitesi uygun değil');
        return move(['PLANNED'], { status: 'CONFIRMED' });
      }
      const carrier = await this.db.carrier.findUnique({ where: { id: input.carrierId ?? NONE } });
      if (!carrier || carrier.origin !== 'DEMO') throw new BadRequestException('Taşıyıcı seçin');
      if (carrier.capacityKg < Number(shipment.loadKg)) throw new ConflictException('Yük araç kapasitesini aşıyor');
      if (shipment.distanceM === null) throw new ConflictException('Konum doğrulanmadan ücret onaylanamaz');
      return move(['PLANNED'], { status: 'CONFIRMED', carrierId: carrier.id, quoteSource: 'DEMO_TARIFF', quoteValidUntil: shipment.windowEnd, quoteMinor: quoteMinor(carrier, shipment.distanceM) });
    }
    if (input.action === 'pickup') {
      if (offer.sellerId !== companyId) throw new ConflictException('Alımı gönderici firma onaylar');
      return move(['CONFIRMED'], { status: 'PICKED_UP', pickedUpAt: new Date(), pickupProof: proof() }, (tx) => tx.agreement.update({ where: { id: shipment.agreementId }, data: { status: 'IN_TRANSIT' } }));
    }
    if (input.action === 'deliver') {
      if (offer.buyerId !== companyId) throw new ConflictException('Teslimatı alıcı firma onaylar');
      return move(['PICKED_UP'], { status: 'DELIVERED', deliveredAt: new Date(), deliveryProof: proof() }, async (tx) => {
        await tx.agreement.update({ where: { id: shipment.agreementId }, data: { status: 'COMPLETED' } });
        const factor = await tx.impactFactor.findFirst({ where: { materialId: offer.listing.materialId, origin:offer.listing.origin==='DEMO'?'DEMO':{not:'DEMO'} }, orderBy: { version: 'desc' } });
        await tx.impactEstimate.create({
          data: {
            agreementId: shipment.agreementId, massKg: shipment.loadKg, avoidedKgCo2e: factor ? shipment.loadKg.mul(factor.kgCo2ePerKg) : null,
            factorVersion: factor?.version ?? null, factorSource: factor?.source ?? null,
            formula: factor ? 'kütle (kg) × katsayı (kgCO₂e/kg); taşıma emisyonu hariç' : 'Bu malzeme için onaylı katsayı yok',
          },
        });
      });
    }
    const cancelled = await move(['PLANNED', 'CONFIRMED'], { status: 'CANCELLED' }, async (tx) => {
      await tx.agreement.update({ where: { id: shipment.agreementId }, data: { status: 'CANCELLED' } });
      await tx.listing.update({ where: { id: offer.listingId }, data: { reservedQuantity: { decrement: offer.quantity } } });
    });
    await this.matching.recompute(offer.listingId);
    return cancelled;
  }

  /** Ortak sevkiyat önerisi. Firma yalnız kendi yükünün bulunduğu grupları, diğer tarafları gizlenmiş görür. */
  async groups(actor: Actor, zoneId: string) {
    const manager = managesZone(actor, zoneId);
    const rows = await this.db.shipment.findMany({ where: { vehicleMode: 'SHARED', cargoClass: { not: null }, status: 'PLANNED', windowEnd: { gt: new Date() } }, include, orderBy: { createdAt: 'asc' }, take: 200 });
    const places = await this.places(rows.flatMap((s) => [s.agreement.offer.sellerId, s.agreement.offer.buyerId]));
    const loads: Load[] = rows.flatMap((s) => {
      const [a, b] = [places.get(s.agreement.offer.sellerId), places.get(s.agreement.offer.buyerId)];
      return a?.point && b?.point && a.origin === b.origin && a.zoneId === zoneId && b.zoneId === zoneId
        ? [{ id: s.id, compatibility: JSON.stringify([a.origin, s.cargoClass, s.agreement.offer.listing.legalClass, s.forklift, s.requirements, s.permitNote]), kg: Number(s.loadKg), start: s.windowStart.getTime(), end: s.windowEnd.getTime(), pickup: a.point, dropoff: b.point }] : [];
    });
    const capacityKg = (await this.db.carrier.aggregate({ where: { origin: 'DEMO' }, _max: { capacityKg: true } }))._max.capacityKg ?? 0;
    const mine = new Set(rows.filter((s) => [s.agreement.offer.sellerId, s.agreement.offer.buyerId].includes(actor.companyId ?? NONE)).map((s) => s.id));
    const byId = new Map(rows.map((s) => [s.id, s]));
    return {
      capacityKg, distanceType: 'straight_line',
      items: groupLoads(loads, capacityKg).filter((g) => manager || g.loadIds.some((id) => mine.has(id))).map((g) => ({
        windowStart: new Date(g.windowStart), windowEnd: new Date(g.windowEnd), totalKg: g.totalKg, distanceM: g.distanceM, separateDistanceM: g.separateDistanceM,
        stops: g.stops.map((s) => {
          const { offer } = byId.get(s.loadId)!.agreement;
          const shown = manager || mine.has(s.loadId);
          return { type: s.type, name: shown ? places.get(s.type === 'pickup' ? offer.sellerId : offer.buyerId)!.name : 'Diğer firma', own: mine.has(s.loadId) };
        }),
      })),
    };
  }

  async impact(actor: Actor) {
    const rows = await this.db.impactEstimate.findMany({
      where: { agreement: { offer: this.party(requireCompany(actor)) } }, orderBy: { createdAt: 'desc' }, take: 100,
      include: { agreement: { select: { offer: { select: { id: true, quantity:true, unitPriceMinor:true, currency:true, tradeType:true, listing: { select: { title: true, origin: true } } } } } } },
    });
    const withFactor = rows.filter((r) => r.avoidedKgCo2e !== null);
    return {
      deliveredKg: rows.reduce((s, r) => s + Number(r.massKg), 0),
      avoidedKgCo2e: withFactor.length ? withFactor.reduce((s, r) => s + Number(r.avoidedKgCo2e), 0) : null,
      withoutFactor: rows.length - withFactor.length, items: rows.map(row=>{
        const o=row.agreement.offer;
        const amount=o.quantity.mul(o.unitPriceMinor).toDecimalPlaces(0);
        const economic=(actor.isCompanyAdmin || actor.specialty==='PROCUREMENT') && o.tradeType!=='BARTER' && amount.lte(Number.MAX_SAFE_INTEGER)
          ? {valueMinor:amount.toNumber(),currency:o.currency} : null;
        return {...row,agreement:{offer:{id:o.id,listing:o.listing}},economic};
      }),
    };
  }
}
