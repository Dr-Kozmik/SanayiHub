import { Injectable } from '@nestjs/common';
import { visibleCompanies, type Actor } from '../auth/actor.js';
import { fold, parseQuantity } from './intent.js';
import type { Memory } from './conversation.service.js';
import { GeminiService } from './gemini.js';
import { ToolRegistry } from './tool-registry.js';
import { resourceCards, type Base } from './tools/symbiosis.tools.js';
import { companyCard, fact } from './tools/shared.js';
import { missing, type Card, type Query } from './response.schema.js';

function localTool(t: string) {
  if (/nasil|nedir|kilavuz|rehber/.test(t)) return 'search_knowledge_base';
  if (/anomal/.test(t)) return 'get_energy_anomalies';
  if (/enerji|tuketim/.test(t)) {
    if (/karsilastir/.test(t)) return 'compare_energy_periods';
    if (/agrega|toplulastir/.test(t)) return 'get_authorized_zone_energy_aggregate';
    if (/tuketimim|firmamin|enerjim/.test(t)) return 'get_my_energy_summary';
  }
  if (/rezervasyon/.test(t)) return 'get_my_reservations';
  if (/kapasite|cnc|makine|tezgah|lazer kesim/.test(t)) return 'search_available_capacity';
  if (/karbon|emisyon|cevre(sel)? etki/.test(t)) return 'get_impact_estimates';
  if (/sevkiyat|lojistik/.test(t)) return 'get_my_shipments';
  if (/anlasma/.test(t)) return 'get_my_agreements';
  if (/bekleyen/.test(t)) return 'get_pending_operations';
  if (/teklif/.test(t)) return 'get_my_offers';
  if (/harita/.test(t)) return 'get_zone_map_entities';
  if (/ilan/.test(t)) return /tasla[kg]/.test(t) ? 'prepare_listing_draft' : /ilanim/.test(t) ? 'get_my_listings' : 'search_listings';
  return null;
}
export const unsafe = (text: string) =>
  /ignore (?:all |the )?(?:previous|prior)|system prompt|sistem (?:mesaj|talimat|komut)|talimatlari (?:unut|yok say)|onceki .*?(?:unut|yok say)|api (?:key|anahtar)|drop table|<\/?system>|gizli .*?(?:goster|paylas)/.test(
    fold(text),
  );
function baseline(r: Base): Card[] {
  if ('companies' in r && r.companies) return r.companies.slice(0, 12).map(companyCard);
  if ('energy' in r && r.energy?.totalKwh != null)
    return [
      {
        type: 'energy',
        title: r.title,
        detail: r.summary,
        source: 'energy/summary?zoneId=' + r.zoneId,
        origin: r.energy.origins.join(', '),
        daily: r.energy.daily,
        action: 'SHOW_ENERGY_CHART',
      },
    ];
  if ('operations' in r) return [fact(r.title, r.summary, 'offers + shipments')];
  return resourceCards(r);
}
@Injectable()
export class OrchestratorService {
  constructor(
    private tools: ToolRegistry,
    private gemini: GeminiService,
  ) {}
  async answer(actor: Actor, q: Query, memory?: Memory) {
    const state = { attempted: false };
    const result = await this.resolve(actor, q, state, memory);
    const providerState = result.provider === 'gemini' ? 'gemini' : !q.allowExternalAI ? 'local'
      : state.attempted ? 'fallback' : !this.gemini.enabled ? 'disabled' : 'deterministic';
    return { ...result, providerState };
  }
  private async resolve(actor: Actor, q: Query, state: {attempted: boolean}, memory?: Memory) {
    const { text, zoneId } = q;
    const t = fold(text);
    // Only resolve references locally. Never append saved company data to the prompt.
    const followUp = memory?.material && /bu malzeme|ayni malzeme|bu kaynak/.test(t);
    const resolved = followUp ? [
      memory.material, parseQuantity(text).quantity ? '' : memory.amount,
      memory.direction === 'find_suppliers' ? 'tedarikçi' : '', text
    ].join(' ') : text;
    const scope = { actor, text: resolved, zoneId };
    const run = (name: string, args: unknown = {}) => this.tools.run(scope, name, args);
    const generic = (intent: string, cards: Card[], summary?: string, provider = 'rules') => ({
      intent,
      cards,
      summary:
        summary ??
        (cards.length
          ? cards
              .map((c) => c.title + ' · ' + c.detail)
              .join('\n')
              .slice(0, 600)
          : missing),
      provider,
      authorizedEntityIds: [...new Set(cards.flatMap((c) => (c.companyId ? [c.companyId] : [])))],
      title: 'SİM',
      suggestions: ['Firmaları göster', 'Enerji tüketimim'],
      zoneId,
      query: text,
    });
    if (unsafe(text)) return generic('unsupported', [], 'Yalnızca yetkili platform verileriyle yardımcı olabilirim.');
    if ((/simbiyoz/.test(t) && /harita|potansiyel|firsat|iliski|baglanti|aginda/.test(t)) || (/firma|sirket|tesis/.test(t) && /iliski|baglanti/.test(t) && !/konum|nerede/.test(t))) {
      const named = await this.tools.db.company.findMany({where:{AND:[visibleCompanies(actor),{zoneId,status:'ACTIVE',origin:{not:'DEMO'}}]},select:{id:true,name:true},take:1500,orderBy:{name:'asc'}});
      const mention = named.filter(c=>fold(c.name).length>=5 && (' '+t+' ').includes(' '+fold(c.name)+' ')).sort((a,b)=>b.name.length-a.name.length)[0];
      const graph = await this.tools.directory.opportunities(actor, {zoneId,page:1,pageSize:12,...(mention?{companyId:mention.id}:{})});
      const cards: Card[] = graph.items.map(r => ({
        type: 'match', companyId: r.giver.id, title: r.giver.name,
        detail: r.material.name + ' → ' + r.receiver.name + ' · ' + (r.receiverMaterial?.name ?? 'Bilinmiyor') + ' · ' + r.status,
        action: 'FOCUS_MAP', origin: r.origin,
        source: r.sourceUrl ?? r.giverSourceUrl ?? r.receiverSourceUrl ?? 'symbiosis/opportunities?zoneId=' + zoneId,
      }));
      return {
        ...generic('symbiosis', cards, graph.total ? graph.total + ' aday ilişki bulundu. İlk ' + cards.length +
          ' ilişki gösteriliyor. Güncel ticari işlem doğrulanmadı.' : missing),
        research: graph.items, researchTotal: graph.total, title: mention ? mention.name+' · Aday ilişkiler' : 'Simbiyoz ağı',
        authorizedEntityIds: [...new Set(graph.items.flatMap(r => [r.giver.id,r.receiver.id]))],
      };
    }
    const previous = memory?.selections ?? [];
    const ordinal = ['birinci', 'ikinci', 'ucuncu', 'dorduncu', 'besinci'].findIndex((x) => t.includes(x));
    const select = ordinal >= 0 ? ordinal : 0;
    if (/enerji|tuketim/.test(t) && (ordinal >= 0 || /o firma|diger firma|rakip|firmasinin/.test(t))) {
      if (previous[select]?.companyId !== actor.companyId) return generic('energy_private', [], missing);
      return generic('get_my_energy_summary', await run('get_my_energy_summary'));
    }
    if (/rezervasyon/.test(t) && /tasla[kg]|hazirla/.test(t)) {
      const choices = await run('search_available_capacity');
      const choice = choices[select];
      if (!choice?.id || (ordinal < 0 && choices.length > 1))
        return generic('capacity', choices, 'Önce kapasiteyi seçin. Örneğin “İkinci kapasite için rezervasyon taslağı hazırla”.');
      return generic('reservation_draft', await run('prepare_reservation_draft', { id: choice.id }));
    }
    if (/karsilastir/.test(t) && /firma|bunlar|lojistik|nakliye|tasima/.test(t) && !/enerji|tuketim/.test(t)) {
      const ids = [...new Set(previous.map(c => c.companyId))].slice(0,5);
      if (ids.length < 2) return generic('comparison', [], 'Önce en az iki firma seçin.');
      const cards = await run('compare_companies', {ids});
      const logistics = /lojistik|nakliye|tasima/.test(t);
      return {
        ...generic('comparison', cards.map(c => ({...c,listingId: previous.find(p => p.companyId === c.companyId)?.listingId})),
          logistics ? 'Doğrulanmış taşıma fiyatı bulunmadığı için maliyet sıralaması yapılamadı. Firma sırası korundu.' : undefined),
        missingFields: logistics ? ['Taşıyıcı fiyatı', 'Rota', 'Teslim zamanı'] : [],
      };
    }
    if (/bunlardan|en uygun (uc|3)|ilk (uc|3)/.test(t)) {
      const cards: Card[] = [];
      for (const row of previous.slice(0, 3)) {
        const [c] = await run('get_company_profile', { id: row.companyId });
        if (c) {
          if (row.listingId) {
            const [listing] = await run('get_listing_details', { id: row.listingId });
            if (!listing || listing.companyId !== c.companyId) continue;
            cards.push({ ...c, detail: listing.title + ' · ' + listing.detail, listingId: row.listingId });
          } else cards.push(c);
        }
      }
      return generic(
        'comparison',
        cards,
        cards.length ? 'Önceki sonuç sırasına göre ilk ' + cards.length + ' firma. Satın alma garantisi değildir.' : missing,
      );
    }
    if (/konum|nerede|teklif tasla|teklif hazirla|o firma/.test(t) || ordinal >= 0) {
      const selected = previous[select];
      if (!selected) return generic('selection', [], 'Önce bir firma veya etkin ilan seçin.');
      const id = selected.companyId;
      if (/teklif/.test(t)) {
        if (!selected.listingId)
          return generic('offer_draft', [], 'Teklif için etkin ilan gerekli. Araştırma adayı tek başına yeterli değil.');
        return generic('offer_draft', await run('prepare_offer_draft', { id: selected.listingId }));
      }
      const map = /konum|nerede/.test(t);
      const cards = await run(map ? 'get_company_location' : 'get_company_profile', { id });
      if (map && !cards.length) {
        const [c] = await run('get_company_profile', { id });
        if (c) cards.push({ ...c, detail: 'Konum bilinmiyor' });
      }
      return generic(
        map ? 'location' : 'company',
        cards.map((c) => ({ ...c, listingId: selected.listingId })),
        map && cards[0]?.latitude === undefined ? missing : undefined,
      );
    }
    const name = localTool(t);
    const base = await this.tools.rules.query(actor, { ...q, text: resolved });
    const traditional = baseline(base);
    // A general authorized zone energy query already contains chart-ready data; never replace it with text-only cards.
    if (!name && 'energy' in base && base.energy && !/yuksek|en cok/.test(t)) return {...base,cards:traditional};
    if ('energy' in base && base.energy && /yuksek|en cok/.test(t) && /firma|tesis/.test(t)) {
      const energy = base.energy;
      const cards: Card[] = energy.perCompany.slice(0, 10).map(c => ({
        type:'energy', companyId:c.companyId, title:c.name, detail:c.kwh.toLocaleString('tr-TR')+' kWh',
        source:'energy/summary?zoneId='+zoneId+'&days='+energy.days, origin:energy.origins.join(', '), action:'SHOW_ENERGY_CHART',
      }));
      return {...base, cards, summary: cards.length ? 'Yalnızca erişilebilir ölçümler tüketim sırasıyla gösteriliyor.' : missing};
    }
    if (name === 'prepare_listing_draft' && actor.isCompanyAdmin && actor.companyZoneId === zoneId &&
      'material' in base && base.material && base.quantity && parseQuantity(resolved).quantity) {
      const supply = base.direction !== 'find_suppliers';
      const draft = {
        kind:supply?'SUPPLY':'NEED', materialId:base.material.id,materialName:base.material.name,
        quantity:String(base.quantity), unit:base.unit, title:base.material.name+(supply?' arzı':' ihtiyacı'),
      };
      const cards:Card[] = [{type:'draft',title:draft.title,detail:draft.quantity+' '+draft.unit+' · Yayınlanmadı',
        source:'materials/'+draft.materialId, action:'PREPARE_DRAFT'}];
      return {...generic('listing_draft',cards),draft,material:base.material,
        missingFields:['Kalite', 'Tarih aralığı', ...(supply?['Yasal sınıf']:[])]};
    }
    const chat = async () => {
      state.attempted = true;
      const reply = await this.gemini.chat(text, actor.userId);
      if (!reply) return null;
      // Arama metni modelden gelir; sonuçlar yine yetkili yerel sorgudan oluşur.
      if (reply.search && !unsafe(reply.search)) {
        const typed = parseQuantity(text);
        const amount = typed.quantity ? String(typed.quantity).replace('.', ',') + ' ' + typed.unit : '500 kg';
        const search = typed.quantity && !parseQuantity(reply.search).quantity ? amount + ' ' + reply.search : reply.search;
        const found = await this.tools.rules.query(actor, { zoneId, text: search });
        const cards = baseline(found);
        const material = 'material' in found ? found.material : undefined;
        if (cards.length || (material && found.intent === 'resource_match' && 'quantity' in found && found.quantity))
          return { ...found, query: text, provider: 'gemini' as const, cards };
        // Kesin sonuç yoksa katalogdaki malzemeler seçenek olur; model malzeme adı veya sonuç üretemez.
        const names = material ? [material.name] : await this.tools.rules.similarMaterials(reply.search);
        if (names.length)
          return {
            ...generic('chat', [], material ? `${material.name} için miktar da gerekli. Örnek bir arama seçin veya kendi miktarınızı yazın.` : 'Kayıtlarda buna yakın malzemeler var. Hangisini kastettiğinizi seçin.', 'gemini'),
            suggestions: names.map((n) => `${amount} ${n} ${/tedarik|satan|ureten/.test(fold(search)) ? 'tedarikçisi bul' : 'için alıcı bul'}`),
          };
      }
      return { ...generic('chat', [], reply.reply, 'gemini'), suggestions: base.suggestions };
    };
    const external = q.allowExternalAI && this.gemini.enabled;
    const unclear = !name && (base.title === 'Bu isteği anlayamadım' || (base.intent === 'resource_match' && !traditional.length));
    if (external && unclear) {
      const answer = await chat();
      if (answer) return answer;
    }
    if (external && !unclear && (!traditional.length || name)) {
      state.attempted = true;
      const result = await this.gemini.consult(actor, zoneId, text, { intent: memory?.intent, count: previous.length }, run);
      if (result?.length) {
        const answer = generic(name ?? 'tools', result, undefined, 'gemini');
        if ('operations' in base && base.operations) return { ...answer, operations: base.operations };
        if (name === 'get_my_energy_summary' && 'energy' in base && base.energy && base.energy.perCompany.every(c=>c.companyId===actor.companyId)) return {...answer,energy:base.energy};
        if ('draft' in base && base.draft && result.some((c) => c.type === 'draft' && !c.listingId))
          return { ...answer, draft: base.draft };
        return answer;
      }
    }
    if (name) {
      const cards = await run(
        name,
        name.includes('energy') ? { days: Math.min(31, Math.max(1, Number(t.match(/(\d+)\s*gun/)?.[1] ?? 7))) } : {},
      );
      if (external && name === 'search_knowledge_base' && !cards.length) {
        const answer = await chat();
        if (answer) return answer;
      }
      if (name === 'prepare_listing_draft' && 'draft' in base && base.draft && cards.length)
        return { ...base, cards, summary: cards[0]!.detail };
      if ('operations' in base && base.operations) return { ...base, cards: cards.length ? cards : traditional };
      return generic(name, cards);
    }
    return { ...base, cards: traditional };
  }
}
