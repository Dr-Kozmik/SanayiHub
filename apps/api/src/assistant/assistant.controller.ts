import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, text, uuid, ZBody } from '../common/http.js';
import { AssistantService } from './assistant.service.js';
const querySchema = z.strictObject({ zoneId: uuid, text: text(500) });
@ApiTags('assistant')
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}
  @Post('query') @HttpCode(200) @ApiBody(apiSchema(querySchema))
  query(@CurrentActor() a: Actor, @ZBody(querySchema) body: z.output<typeof querySchema>) { return this.assistant.query(a, body); }
}
