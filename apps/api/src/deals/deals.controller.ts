import { BadRequestException, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, pageShape, quantity, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { DealsService } from './deals.service.js';

const price = z.number().int().min(0).max(2_000_000_000);
const barterTerms = text(500).optional();
const createSchema = z.strictObject({ listingId: uuid, barterTerms, quantity, unitPriceMinor: price, message: text(2000).optional() });
const decideSchema = z.strictObject({
  barterTerms, action: z.enum(['counter', 'accept', 'reject', 'withdraw']), version: z.number().int().min(1), quantity: quantity.optional(), unitPriceMinor: price.optional(),
}).refine((v) => v.action === 'counter' ? v.quantity !== undefined && v.unitPriceMinor !== undefined : v.quantity === undefined && v.unitPriceMinor === undefined && !v.barterTerms, { path: ['quantity'], message: 'Miktar ve fiyat yalnız karşı teklifte, birlikte gönderilir' });
const threads = z.strictObject({ ...pageShape, search: text(100).optional() });
const history = z.strictObject(pageShape);
const readSchema = z.strictObject({ messageIds: z.array(uuid).min(1).max(100) });
const preferences = z.strictObject({ notifyMatches: z.boolean(), notifyMessages: z.boolean(), notifyLogistics: z.boolean() });
const messageSchema = z.strictObject({ body: text(2000) });

@ApiTags('deals')
@Controller()
export class DealsController {
  constructor(private readonly deals: DealsService) {}
  @Get('offers') list(@CurrentActor() a: Actor) { return this.deals.list(a); }
  @Get('offers/:id') one(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.deals.one(a, id); }
  @Post('offers') @ApiHeader({ name: 'Idempotency-Key', required: true }) @ApiBody(apiSchema(createSchema))
  create(@CurrentActor() a: Actor, @Headers('idempotency-key') key: string | undefined, @ZBody(createSchema) body: z.output<typeof createSchema>) {
    if (!key || !/^[\w-]{8,100}$/.test(key)) throw new BadRequestException('Idempotency-Key başlığı gerekli');
    return this.deals.create(a, body, key);
  }
  @Post('offers/:id/decision') @HttpCode(200) @ApiBody(apiSchema(decideSchema))
  decide(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(decideSchema) body: z.output<typeof decideSchema>) { return this.deals.decide(a, id, body); }
  @Post('offers/:id/messages') @ApiBody(apiSchema(messageSchema))
  message(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(messageSchema) body: z.output<typeof messageSchema>) { return this.deals.message(a, id, body.body); }
  @Get('threads')
  threads(@CurrentActor() a: Actor, @ZQuery(threads) q: z.output<typeof threads>) { return this.deals.threads(a, q); }
  @Get('offers/:id/messages')
  history(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZQuery(history) q: z.output<typeof history>) { return this.deals.history(a, id, q); }
  @Post('offers/:id/read') @HttpCode(200) @ApiBody(apiSchema(readSchema))
  read(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(readSchema) body: z.output<typeof readSchema>) { return this.deals.read(a, id, body.messageIds); }
  @Post('notifications/preferences') @HttpCode(200) @ApiBody(apiSchema(preferences))
  preferences(@CurrentActor() a: Actor, @ZBody(preferences) body: z.output<typeof preferences>) { return this.deals.preferences(a, body); }
  @Get('notifications') notifications(@CurrentActor() a: Actor) { return this.deals.notifications(a); }
  @Post('notifications/read') @HttpCode(200) readAll(@CurrentActor() a: Actor) { return this.deals.readAll(a); }
}
