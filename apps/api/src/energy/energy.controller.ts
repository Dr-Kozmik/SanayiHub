import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { EnergyService } from './energy.service.js';

const summarySchema = z.strictObject({ zoneId: uuid, days: z.coerce.number().int().min(1).max(31).default(7) });
const importSchema = z.strictObject({ csv: z.string().min(1).max(90_000), minutes: z.union([z.literal(15), z.literal(30), z.literal(60)]), source: text(200), dryRun: z.boolean().default(true) });

@ApiTags('energy')
@Controller('energy')
export class EnergyController {
  constructor(private readonly energy: EnergyService) {}
  @Get('summary') summary(@CurrentActor() a: Actor, @ZQuery(summarySchema) q: z.output<typeof summarySchema>) { return this.energy.summary(a, q.zoneId, q.days); }
  @Post('import') @HttpCode(200) @ApiBody(apiSchema(importSchema))
  import(@CurrentActor() a: Actor, @ZBody(importSchema) body: z.output<typeof importSchema>) { return this.energy.import(a, body); }
}
