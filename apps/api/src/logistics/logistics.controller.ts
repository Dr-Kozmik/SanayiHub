import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, quantity, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { LogisticsService } from './logistics.service.js';

const stamp = z.iso.datetime({ offset: true });
const createSchema = z.strictObject({ agreementId: uuid, windowStart: stamp, windowEnd: stamp, loadKg: quantity.optional() })
  .refine((v) => Date.parse(v.windowEnd) > Date.parse(v.windowStart), { path: ['windowEnd'], message: 'Bitiş başlangıçtan sonra olmalı' });
const advanceSchema = z.strictObject({ action: z.enum(['confirm', 'pickup', 'deliver', 'cancel']), carrierId: uuid.optional(), proof: text(500).optional() });
const zoneSchema = z.strictObject({ zoneId: uuid });

@ApiTags('logistics')
@Controller()
export class LogisticsController {
  constructor(private readonly logistics: LogisticsService) {}
  @Get('shipments') list(@CurrentActor() a: Actor) { return this.logistics.list(a); }
  @Get('shipments/groups') groups(@CurrentActor() a: Actor, @ZQuery(zoneSchema) q: z.output<typeof zoneSchema>) { return this.logistics.groups(a, q.zoneId); }
  @Post('shipments') @ApiBody(apiSchema(createSchema))
  create(@CurrentActor() a: Actor, @ZBody(createSchema) body: z.output<typeof createSchema>) { return this.logistics.create(a, body); }
  @Get('shipments/:id/quotes') quotes(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.logistics.quotes(a, id); }
  @Post('shipments/:id/advance') @HttpCode(200) @ApiBody(apiSchema(advanceSchema))
  advance(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(advanceSchema) body: z.output<typeof advanceSchema>) { return this.logistics.advance(a, id, body); }
  @Get('impact') impact(@CurrentActor() a: Actor) { return this.logistics.impact(a); }
}
