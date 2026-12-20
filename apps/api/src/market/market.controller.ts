import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, dateOnly, pageShape, quantity, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { UNIT_NAMES } from '../common/units.js';
import { MatchingService } from '../matching/matching.service.js';
import { MarketService } from './market.service.js';

const tradeType = z.enum(['SALE', 'BARTER', 'FREE']).optional();
const resourceType = z.enum(['RAW_MATERIAL', 'SURPLUS', 'USED_EQUIPMENT']).optional();
const favorite = z.strictObject({ saved: z.boolean() });
const fields = {
  tradeType, resourceType, lot: text(100).nullable().optional(), certificate: text(200).nullable().optional(), barterTerms: text(500).nullable().optional(),
  materialId: uuid, kind: z.enum(['SUPPLY', 'NEED']), title: text(160), description: text(2000).nullable().optional(),
  form: text(100).nullable().optional(), grade: text(60).nullable().optional(), acceptedGrades: z.array(text(60)).max(20).optional(),
  quantity, unit: z.enum(UNIT_NAMES), unitPriceMinor: z.number().int().min(0).max(2_000_000_000).nullable().optional(),
  currency: z.enum(['TRY', 'USD', 'EUR']).optional(), availableFrom: dateOnly.nullable().optional(), availableUntil: dateOnly.nullable().optional(),
  legalClass: z.enum(['PRODUCT', 'BY_PRODUCT', 'WASTE', 'UNKNOWN']).optional(),
};
const createSchema = z.strictObject({ ...fields, publish: z.boolean().default(false) })
  .refine((v) => !v.availableFrom || !v.availableUntil || v.availableFrom <= v.availableUntil, { path: ['availableUntil'], message: 'Bitiş tarihi başlangıçtan önce olamaz' });
const updateSchema = z.strictObject({ ...fields, status: z.enum(['DRAFT', 'ACTIVE', 'CLOSED']) }).omit({ kind: true }).partial();
const listSchema = z.strictObject({
  zoneId: uuid.optional(), kind: z.enum(['SUPPLY', 'NEED']).optional(), search: z.string().trim().max(100).optional(), materialId: uuid.optional(),
  tradeType, resourceType, sector: text(100).optional(), grade: text(60).optional(), available: dateOnly.optional(),
  saved: z.enum(['true', 'false']).optional(), origin: z.enum(['USER','DEMO','RESEARCH']).optional(),
  maxTry: z.coerce.number().int().positive().max(2_000_000_000).optional(),
  mine: z.enum(['true', 'false']).transform((v) => v === 'true').optional(), ...pageShape,
});
export type ListingQuery = z.output<typeof listSchema>;
const materialSchema = z.strictObject({ search: z.string().trim().max(100).default('') });
const matchSchema = z.strictObject({ listingId: uuid.optional(), status: z.enum(['ELIGIBLE', 'NEEDS_REVIEW', 'REJECTED']).optional(), zoneId: uuid.optional() });
const feedbackSchema = z.strictObject({ useful: z.boolean(), reason: text(500).optional() });

@ApiTags('market')
@Controller()
export class MarketController {
  constructor(private readonly market: MarketService, private readonly matching: MatchingService) {}
  @Get('materials') materials(@ZQuery(materialSchema) q: z.output<typeof materialSchema>) { return this.market.materials(q.search); }
  @Get('listings') list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.output<typeof listSchema>) { return this.market.listings(a, q); }
  @Get('listings/:id') one(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.market.listing(a, id); }
  @Post('listings/:id/favorite') @HttpCode(200) @ApiBody(apiSchema(favorite))
  favorite(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(favorite) body: z.output<typeof favorite>) {
    return this.market.favorite(a, id, body.saved);
  }
  @Post('listings') @ApiBody(apiSchema(createSchema))
  create(@CurrentActor() a: Actor, @ZBody(createSchema) body: z.output<typeof createSchema>) {
    const { publish, ...data } = body;
    return this.market.create(a, data, publish);
  }
  @Patch('listings/:id') @ApiBody(apiSchema(updateSchema))
  update(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(updateSchema) body: z.output<typeof updateSchema>) {
    return this.market.update(a, id, body);
  }
  @Get('matches') matches(@CurrentActor() a: Actor, @ZQuery(matchSchema) q: z.output<typeof matchSchema>) { return this.matching.list(a, q); }
  @Post('matches/:id/feedback') @HttpCode(200) @ApiBody(apiSchema(feedbackSchema))
  feedback(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(feedbackSchema) b: z.output<typeof feedbackSchema>) {
    return this.matching.feedback(a, id, b.useful, b.reason);
  }
}
