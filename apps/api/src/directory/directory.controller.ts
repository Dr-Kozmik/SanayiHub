import { Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBody, ApiTags, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, pageShape, quantity, text, uuid, ZBody, ZQuery } from '../common/http.js';
import { UNIT_NAMES } from '../common/units.js';
import { opportunityQuery, type OpportunityQuery } from './opportunities.js';
import { DirectoryService } from './directory.service.js';

const listSchema = z.strictObject({
  zoneId: uuid.optional(), search: z.string().trim().max(100).optional(), sector: z.string().trim().max(100).optional(), materialId: uuid.optional(), ...pageShape,
});
const list = z.array(text(200)).max(30);
const updateSchema = z.strictObject({
  name: text(200), sector: text(100).nullable(), website: z.url({ protocol: /^https?$/ }).max(300).nullable(),
  description: text(2000).nullable(), products: list, processes: list, visibility: z.enum(['PUBLIC', 'ZONE', 'PRIVATE']),
}).partial();
const flowSchema = z.strictObject({
  materialId: uuid, direction: z.enum(['INPUT', 'OUTPUT']),
  flowType: z.enum(['ANA_HAMMADDE', 'YARDIMCI_MALZEME', 'POTANSIYEL_IKINCIL_HAMMADDE', 'URUN', 'YAN_URUN', 'ATIK']),
  process: text(200).optional(), form: text(200).optional(), purity: text(200).optional(),
  quantity: quantity.optional(), unit: z.enum(UNIT_NAMES).optional(), period: z.enum(['GUN', 'HAFTA', 'AY', 'YIL']).optional(),
  visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PRIVATE'),
}).refine((v) => !v.quantity || (v.unit && v.period), { path: ['unit'], message: 'Miktar için birim ve dönem zorunlu' });

@ApiTags('directory')
@Controller()
export class DirectoryController {
  constructor(private readonly directory: DirectoryService) {}
  @Get('symbiosis/opportunities')
  @ApiQuery({ name: 'zoneId', format: 'uuid' })
  @ApiQuery({ name: 'companyId', required: false, format: 'uuid' })
  @ApiQuery({ name: 'materialId', required: false, format: 'uuid' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  opportunities(@CurrentActor() a: Actor, @ZQuery(opportunityQuery) q: OpportunityQuery) { return this.directory.opportunities(a, q); }
  @Get('zones') zones(@CurrentActor() a: Actor) { return this.directory.zones(a); }
  @Get('zones/:id/map') map(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.directory.map(a, id); }
  @Get('zones/:id/sectors') sectors(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.directory.sectors(a, id); }
  @Get('companies') companies(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.output<typeof listSchema>) { return this.directory.companies(a, q); }
  @Get('companies/:id') company(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.directory.company(a, id); }
  @Patch('companies/:id') @ApiBody(apiSchema(updateSchema))
  update(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZBody(updateSchema) body: z.output<typeof updateSchema>) {
    return this.directory.updateCompany(a, id, body);
  }
  @Post('flows') @ApiBody(apiSchema(flowSchema))
  addFlow(@CurrentActor() a: Actor, @ZBody(flowSchema) body: z.output<typeof flowSchema>) { return this.directory.addFlow(a, body); }
  @Delete('flows/:id') removeFlow(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string) { return this.directory.removeFlow(a, id); }
}
