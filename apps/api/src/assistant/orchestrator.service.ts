import { Injectable } from '@nestjs/common';
import type { Actor } from '../auth/actor.js';
import { fold } from './intent.js';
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
  if (/kapasite|cnc/.test(t)) return 'search_available_capacity';
  if (/karbon|emisyon|cevre(sel)? etki/.test(t)) return 'get_impact_estimates';
  if (/sevkiyat|lojistik/.test(t)) return 'get_my_shipments';
  if (/anlasma/.test(t)) return 'get_my_agreements';
  if (/bekleyen/.test(t)) return 'get_pending_operations';
  if (/teklif/.test(t)) return 'get_my_offers';
  if (/harita/.test(t)) return 'get_zone_map_entities';
  if (/ilan/.test(t)) return /taslak/.test(t) ? 'prepare_listing_draft' : /ilanim/.test(t) ? 'get_my_listings' : 'search_listings';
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
    const { text, zoneId } = q;
    const t = fold(text);
    // Only resolve references locally. Never append saved company data to the prompt.
    const resolved = memory?.material && /bu malzeme|ayni malzeme|bu kaynak/.test(t) ? memory.material + ' ' + text : text;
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
    const previous = memory?.selections ?? [];
    const ordinal = ['birinci', 'ikinci', 'ucuncu', 'dorduncu', 'besinci'].findIndex((x) => t.includes(x));
    const select = ordinal >= 0 ? ordinal : 0;
    if (/enerji|tuketim/.test(t) && (ordinal >= 0 || /o firma|diger firma|rakip|firmasinin/.test(t))) {
      if (previous[select]?.companyId !== actor.companyId) return generic('energy_private', [], missing);
      return generic('get_my_energy_summary', await run('get_my_energy_summary'));
    }
    if (/rezervasyon/.test(t) && /taslak|hazirla/.test(t)) {
      const choices = await run('search_available_capacity');
      const choice = choices[select];
      if (!choice?.id || (ordinal < 0 && choices.length > 1))
        return generic('capacity', choices, 'Önce kapasiteyi seçin. Örneğin “İkinci kapasite için rezervasyon taslağı hazırla”.');
      return generic('reservation_draft', await run('prepare_reservation_draft', { id: choice.id }));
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
    if (q.allowExternalAI && this.gemini.enabled && (!traditional.length || name)) {
      const result = await this.gemini.consult(actor, zoneId, text, { intent: memory?.intent, count: previous.length }, run);
      if (result?.length) {
        const answer = generic(name ?? 'tools', result, undefined, 'gemini');
        if ('operations' in base && base.operations) return { ...answer, operations: base.operations };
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
      if (name === 'prepare_listing_draft' && 'draft' in base && base.draft && cards.length)
        return { ...base, cards, summary: cards[0]!.detail };
      if ('operations' in base && base.operations) return { ...base, cards: cards.length ? cards : traditional };
      return generic(name, cards);
    }
    return { ...base, cards: traditional };
  }
}
