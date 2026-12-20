import { Injectable, NotFoundException } from '@nestjs/common';
import { visibleCompanies, type Actor } from '../auth/actor.js';
import type { Unit } from '../common/units.js';
import { DbService } from '../db.service.js';
import { EnergyService } from '../energy/energy.service.js';
import { facilitySelection, MatchingService, type Candidate, type ListingFull } from '../matching/matching.service.js';
import type { SupplySide } from '../matching/engine.js';
import { detectIntent, findMaterials, similarMaterials, fold, type Intent } from './intent.js';

const SUGGESTIONS = [
  '500 kg alüminyum için uygun alıcıları göster',
  'Ahşap palet tedarikçisi bul',
  'Son 7 gün enerji tüketimini analiz et',
  'Metal sektöründeki firmaları göster',
];
const NONE = '00000000-0000-0000-0000-000000000000';
const listingInclude = {
  material: { select: { id: true, name: true } },
  company: {
    select: {
      id: true,
      name: true,
      zoneId: true,
      origin: true,
      status: true,
      facilities: facilitySelection,
    },
  },
} as const;

@Injectable()
export class RulesService {
  constructor(
    private readonly db: DbService,
    private readonly matching: MatchingService,
    private readonly energy: EnergyService,
  ) {}

  async similarMaterials(text: string) {
    return similarMaterials(text, (await this.db.material.findMany({ select: { name: true } })).map((m) => m.name));
  }

  /** Salt okunur. Yanıttaki bütün kimlikler aktörün görebildiği kayıtlardan gelir; taslaklar kullanıcı onayı olmadan yazılmaz. */
  async query(actor: Actor, input: { zoneId: string; text: string }, direction?: NonNullable<Intent['direction']>) {
    const zone = await this.db.industrialZone.findUnique({ where: { id: input.zoneId } });
    if (!zone) throw new NotFoundException('Bölge bulunamadı');
    const all = await this.db.material.findMany({ select: { id: true, name: true, origin: true } });
    const materials = findMaterials(input.text, all);
    const intent: Intent = detectIntent(input.text, materials.length > 0);
    if (direction) {
      intent.intent = 'resource_match';
      intent.direction = direction;
    }
    const provider = 'rules' as const;
    const base = { intent: intent.intent, provider, query: input.text, zoneId: zone.id, suggestions: SUGGESTIONS };
    // This aggregate mixes private offers and shipments. Specialists use scoped tools instead.
    if (actor.specialty && !actor.isCompanyAdmin &&
      (intent.intent === 'operations' || (intent.intent === 'energy_analysis' && actor.specialty !== 'ENERGY'))) {
      return { ...base, intent: 'unsupported' as const, title: 'Yetki kapsamı', summary: 'Bu sorgu görev kapsamınız dışında.', authorizedEntityIds: [] };
    }
    switch (intent.intent) {
      case 'resource_match':
        return { ...base, ...(await this.resourceMatch(actor, zone.id, intent, materials)) };
      case 'energy_analysis':
        return { ...base, ...(await this.energyView(actor, zone.id, intent.days ?? 7)) };
      case 'ecosystem_query':
        return { ...base, ...(await this.ecosystem(actor, zone.id, input.text)) };
      case 'operations':
        return { ...base, ...(await this.operations(actor)) };
      case 'overview':
        return { ...base, title: 'Genel görünüm', summary: 'Bölge haritası varsayılan görünüme alındı.', authorizedEntityIds: [] };
      default:
        return {
          ...base,
          title: 'Bu isteği anlayamadım',
          summary: 'Kaynak eşleştirme, enerji analizi, firma arama ve operasyon durumu konularında yardımcı olabilirim.',
          authorizedEntityIds: [],
        };
    }
  }

  private async resourceMatch(actor: Actor, zoneId: string, intent: Intent, materials: { id: string; name: string }[]) {
    const selling = intent.direction !== 'find_suppliers';
    if (!materials.length)
      return {
        title: 'Malzeme belirtilmedi',
        summary: 'Hangi malzeme için arama yapmak istediğinizi yazın.',
        authorizedEntityIds: [],
        missingFields: ['Malzeme'],
        candidates: [],
      };
    const ids = materials.slice(0, 20).map((m) => m.id);
    const ownListings =
      actor.companyId && actor.companyZoneId === zoneId
        ? await this.db.listing.findMany({
            where: { companyId: actor.companyId, status: 'ACTIVE', kind: selling ? 'SUPPLY' : 'NEED', materialId: { in: ids } },
            include: listingInclude,
            orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
            take: 50,
          })
        : [];
    // Bilgisi en eksiksiz, kalan miktarı olan ilan esas alınır; eşitlikte en yenisi.
    const known = (l: (typeof ownListings)[number]) =>
      Number(selling ? l.grade !== null : l.acceptedGrades.length > 0) +
      Number(!!l.availableFrom && !!l.availableUntil) +
      Number(!selling || ['PRODUCT', 'BY_PRODUCT'].includes(l.legalClass));
    const own = ownListings.filter((l) => l.reservedQuantity.lt(l.quantity)).sort((x, y) => known(y) - known(x))[0] ?? null;
    // Kullanıcının ilanı yoksa, bölgede ilanı bulunan en iyi eşleşen malzeme seçilir.
    const listed = own
      ? null
      : await this.db.listing.findMany({
          where: {
            status: 'ACTIVE',
            kind: selling ? 'NEED' : 'SUPPLY',
            materialId: { in: ids },
            company: { AND: [visibleCompanies(actor), { zoneId }] },
          },
          select: { materialId: true },
          distinct: ['materialId'],
        });
    const materialId = own?.materialId ?? ids.find((id) => listed!.some((l) => l.materialId === id)) ?? ids[0]!;
    const material = materials.find((m) => m.id === materialId)!;
    const unit = (intent.unit ?? own?.unit ?? 'kg') as Unit;
    const remaining = own ? Number(own.quantity) - Number(own.reservedQuantity) : null;
    const quantity = intent.quantity ?? remaining;
    const companyId = actor.companyId ?? NONE;

    let candidates: Candidate[] = [];
    if (quantity && quantity > 0) {
      if (selling) {
        const supply: SupplySide = own
          ? { ...this.matching.toSupply(own), quantity, unit }
          : {
              companyId,
              zoneId,
              materialId,
              materialName: material.name,
              grade: null,
              quantity,
              unit,
              availableFrom: null,
              availableUntil: null,
              legalClass: 'UNKNOWN',
            };
        candidates = await this.matching.findBuyers(actor, supply, zoneId);
      } else {
        const need = own
          ? {
              ...own,
              quantity: quantity as unknown as ListingFull['quantity'],
              reservedQuantity: 0 as unknown as ListingFull['quantity'],
              unit,
            }
          : ({
              id: NONE,
              companyId,
              materialId,
              material,
              kind: 'NEED',
              acceptedGrades: [],
              quantity,
              reservedQuantity: 0,
              unit,
              availableFrom: null,
              availableUntil: null,
              company: {
                id: companyId,
                name: '',
                zoneId,
                facilities: actor.companyId
                  ? await this.db.facility.findMany({ where: { companyId }, ...facilitySelection })
                  : [],
              },
            } as unknown as ListingFull);
        candidates = await this.matching.findSuppliers(actor, need, zoneId);
      }
    }
    const visible = visibleCompanies(actor);
    const researchWhere = {
      ...(selling ? { giverMaterialId: { in: ids } } : { receiverMaterialId: { in: ids } }),
      giver: { AND: [visible, { zoneId }] },
      receiver: { AND: [visible, { zoneId }] },
    };
    const researchTotal = await this.db.researchRelation.count({ where: researchWhere });
    const research = await this.db.researchRelation.findMany({
      where: researchWhere,
      include: {
        giver: { select: { id: true, name: true } },
        receiver: { select: { id: true, name: true } },
        receiverMaterial: { select: { id: true, name: true } },
        material: { select: { id: true, name: true } },
      },
      orderBy: [{ priority: 'asc' }, { externalId: 'asc' }],
      take: 12,
    });
    const good = candidates.filter((c) => c.result.status === 'ELIGIBLE').length;
    const review = candidates.filter((c) => c.result.status === 'NEEDS_REVIEW').length;
    const who = selling ? 'alıcı' : 'tedarikçi';
    const missingFields = [
      ...(quantity ? [] : ['Miktar']),
      ...(own ? [] : ['Kalite', 'Tarih aralığı', ...(selling ? ['Yasal sınıf'] : [])]),
    ];
    return {
      title: candidates.length
        ? good
          ? `${good} uygun ${who} bulundu`
          : review
            ? `${review} aday inceleme bekliyor`
            : `Uygun ${who} yok`
        : research.length
          ? `${researchTotal} araştırma adayı`
          : quantity
            ? `${who[0]!.toLocaleUpperCase('tr')}${who.slice(1)} bulunamadı`
            : 'Miktar gerekli',
      summary: candidates.length
        ? `${quantity!.toLocaleString('tr-TR')} ${unit} ${material.name} için ${candidates.length} kayıt değerlendirildi: ${good} uygun, ${review} inceleme gerekli, ${candidates.length - good - review} elendi.`
        : research.length
          ? 'Araştırma ilişkileri güncel satın alma talebi göstermez. Kanıt durumlarını kontrol edin.' +
            (researchTotal > research.length ? ` Öncelikli ${research.length} tanesi gösteriliyor.` : '')
          : quantity
            ? `${material.name} için bu bölgede etkin ilan bulunmuyor.`
            : 'Değerlendirme için miktar yazın, örneğin "500 kg".',
      material,
      direction: selling ? 'find_buyers' : 'find_suppliers',
      quantity,
      unit,
      sourceCompanyId: actor.companyId,
      sourceListingId: own?.id ?? null,
      missingFields,
      authorizedEntityIds: [...new Set([
        ...candidates.filter((c) => c.result.status !== 'REJECTED').map((c) => c.listing.companyId),
        ...research.flatMap(r => [r.giver.id, r.receiver.id]),
      ])],
      candidates: candidates.slice(0, 20).map((c) => ({
        listingId: c.listing.id,
        companyId: c.listing.companyId,
        companyName: c.listing.company.name,
        origin: c.listing.origin,
        title: c.listing.title,
        materialName: c.listing.material.name,
        quantity: c.listing.quantity,
        unit: c.listing.unit,
        grade: c.listing.grade,
        acceptedGrades: c.listing.acceptedGrades,
        distanceM: c.distanceM,
        distanceType: 'straight_line',
        status: c.result.status,
        score: c.result.score,
        checks: c.result.checks,
        components: c.result.components,
      })),
      research: research.map((r) => ({ ...r, materialId: r.giverMaterialId, giverMaterial: r.material })),
      draft:
        own || !quantity
          ? null
          : {
              kind: selling ? 'SUPPLY' : 'NEED',
              materialId,
              materialName: material.name,
              quantity: String(quantity),
              unit,
              title: `${material.name} ${selling ? 'arzı' : 'ihtiyacı'}`,
            },
    };
  }

  private async energyView(actor: Actor, zoneId: string, days: number) {
    const initial = await this.energy.summary(actor, zoneId, days);
    const energy =
      initial.origins.some((x) => x === 'DEMO') && initial.origins.some((x) => x !== 'DEMO')
        ? await this.energy.summary(actor, zoneId, days, true)
        : initial;
    const top = energy.perCompany[0];
    const share = top && energy.totalKwh ? Math.round((top.kwh / energy.totalKwh) * 100) : null;
    return {
      title: 'Enerji analizi',
      energy,
      authorizedEntityIds: energy.perCompany.map((c) => c.companyId),
      summary:
        energy.totalKwh === null
          ? 'Bu bölge için görebileceğiniz enerji ölçümü yok. Analitik sayfasından kendi sayaç verinizi aktarabilirsiniz.'
          : `Son ${days} günde ölçümü bulunan ${energy.measuredCount} tesis toplam ${(energy.totalKwh / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MWh tüketti.` +
            (share !== null && top ? ` En yüksek pay %${share} ile ${top.name}.` : ''),
    };
  }

  private async ecosystem(actor: Actor, zoneId: string, text: string) {
    const where = { AND: [visibleCompanies(actor), { zoneId }] };
    const sectors = await this.db.company.groupBy({ by: ['sector'], where });
    const words = fold(text)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);
    const names = [
      ...new Set(
        sectors.flatMap((s) =>
          (s.sector ?? '')
            .split(/[,/]/)
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ),
    ];
    const sector = names.find((n) => words.some((w) => w.startsWith(fold(n).split(' ')[0]!))) ?? null;
    const filter = sector ? { AND: [where, { sector: { contains: sector } }] } : where;
    const [total, companies] = await Promise.all([
      this.db.company.count({ where: filter }),
      this.db.company.findMany({
        where: filter,
        select: { id: true, name: true, sector: true, origin: true },
        orderBy: { name: 'asc' },
        take: 50,
      }),
    ]);
    return {
      title: sector ? `${sector}: ${total} firma` : `${total} firma`,
      summary: total
        ? `${sector ? `${sector} sektöründe` : 'Bölgede'} görünür ${total} firma kaydı var.`
        : 'Kriterinize uyan firma yok.',
      sector,
      total,
      companies,
      authorizedEntityIds: companies.map((c) => c.id),
    };
  }

  private async operations(actor: Actor) {
    const id = actor.companyId ?? NONE;
    const party = { OR: [{ sellerId: id }, { buyerId: id }] };
    const [turn, open, shipments] = await Promise.all([
      this.db.offer.count({ where: { ...party, status: 'PENDING', turnCompanyId: id } }),
      this.db.offer.count({ where: { ...party, status: 'PENDING' } }),
      this.db.shipment.count({ where: { status: { in: ['PLANNED', 'CONFIRMED', 'PICKED_UP'] }, agreement: { offer: party } } }),
    ]);
    return {
      title: 'Operasyon durumu',
      summary: `${open} açık teklifin ${turn} tanesi kararınızı bekliyor. ${shipments} sevkiyat sürüyor.`,
      operations: { turn, open, shipments },
      authorizedEntityIds: [],
    };
  }
}
