import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DbService } from '../db.service.js';
import { DealsService } from '../deals/deals.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import { EnergyService } from '../energy/energy.service.js';
import { LogisticsService } from '../logistics/logistics.service.js';
import { MarketService } from '../market/market.service.js';
import { MatchingService } from '../matching/matching.service.js';
import { RetrievalService } from './rag/retrieval.service.js';
import { RulesService } from './rules.service.js';
import { directoryTools } from './tools/directory.tools.js';
import { energyTools } from './tools/energy.tools.js';
import { mapTools } from './tools/map.tools.js';
import { capacityTools } from './tools/capacity.tools.js';
import { impactTools } from './tools/impact.tools.js';
import { logisticsTools } from './tools/logistics.tools.js';
import { knowledgeTools } from './tools/knowledge.tools.js';
import { symbiosisTools } from './tools/symbiosis.tools.js';
import { operationTools } from './tools/operations.tools.js';
import { marketplaceTools } from './tools/marketplace.tools.js';
import type { Scope } from './tools/shared.js';
import { fold } from './intent.js';
import { card } from './response.schema.js';
const groups: [
  RegExp,
  { name: string; description: string; schema: z.ZodObject; execute: (typeof directoryTools)[number]['execute'] }[],
][] = [
  [/enerji|elektrik|kwh|tuketim|sayac/, energyTools],
  [/teklif|operasyon|anlasma|bekleyen/, operationTools],
  [/lojistik|sevkiyat|tasima|nakliye/, logisticsTools],
  [/rezervasyon|kapasite|cnc|makine/, capacityTools],
  [/karbon|etki|emisyon|co2/, impactTools],
  [/konum|harita|nerede|baglanti/, mapTools],
  [/ilan|pazar|taslak|teklif/, marketplaceTools],
  [/alici|tedarik|malzeme|esles|simbiyoz|alan|atik|hurda|kg/, symbiosisTools],
  [/firma|tesis|sirket|sektor|bolge|karsilastir/, directoryTools],
  [/nasil|nedir|kilavuz|belge|rehber/, knowledgeTools],
];
export const allTools = groups.flatMap(([, tools]) => tools);
export function relevant(text: string) {
  const selected = groups
    .filter(([pattern]) => pattern.test(fold(text)))
    .slice(0, 3)
    .flatMap(([, tools]) => tools);
  return selected.length ? selected : [...directoryTools, ...knowledgeTools];
}
export const declarations = (tools: typeof allTools) =>
  tools.map(({ name, description, schema }) => {
    const parametersJsonSchema = z.toJSONSchema(schema, { target: 'draft-7' });
    delete parametersJsonSchema.$schema;
    return { name, description, parametersJsonSchema };
  });
@Injectable()
export class ToolRegistry {
  constructor(
    readonly db: DbService,
    readonly rules: RulesService,
    readonly directory: DirectoryService,
    readonly market: MarketService,
    readonly matching: MatchingService,
    readonly deals: DealsService,
    readonly energy: EnergyService,
    readonly logistics: LogisticsService,
    readonly retrieval: RetrievalService,
  ) {}
  async run(scope: Omit<Scope, 'services'>, name: string, args: unknown, allowed = allTools) {
    const tool = allowed.find((t) => t.name === name);
    if (!tool) throw Error('Desteklenmeyen araç');
    // The HTTP guard is bypassed by direct service calls from tools, including cached plans.
    const role = scope.actor.specialty;
    if (role && !scope.actor.isCompanyAdmin) {
      if (operationTools.some(t => t.name === name) && role !== 'PROCUREMENT') return [];
      if (logisticsTools.some(t => t.name === name) && role !== 'LOGISTICS') return [];
      if (energyTools.some(t => t.name === name) && role !== 'ENERGY') return [];
    }
    return card
      .array()
      .parse(await tool.execute({ ...scope, services: this }, args))
      .slice(0, 12);
  }
}
