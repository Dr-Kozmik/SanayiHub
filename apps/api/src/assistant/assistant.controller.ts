import { Controller, Get, Param, ParseUUIDPipe, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiQuery, ApiTags, ApiOkResponse } from '@nestjs/swagger';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, ZBody, ZQuery } from '../common/http.js';
import { AssistantService } from './assistant.service.js';
import { querySchema, responseSchema, type Query } from './response.schema.js';
import { z } from 'zod';
import { ConversationService } from './conversation.service.js';
const historyQuery = z.strictObject({ zoneId: z.uuid() });
@ApiTags('assistant')
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService, private readonly conversations: ConversationService) {}
  @Get('conversations')
  @ApiQuery({ name: 'zoneId', format: 'uuid' })
  @ApiOkResponse(apiSchema(z.array(z.object({ id: z.uuid(), title: z.string(), updatedAt: z.iso.datetime() }))))
  list(@CurrentActor() a: Actor, @ZQuery(historyQuery) q: z.output<typeof historyQuery>) {
    return this.conversations.list(a, q.zoneId);
  }
  @Get('conversations/:id')
  @ApiQuery({ name: 'zoneId', format: 'uuid' })
  @ApiOkResponse(apiSchema(z.object({ id: z.uuid(), revision: z.number().int(), messages: z.array(z.object({
    question: z.string(), summary: z.string(), sources: z.string().array(), turn: z.number().int()
  })) })))
  detail(@CurrentActor() a: Actor, @Param('id', ParseUUIDPipe) id: string, @ZQuery(historyQuery) q: z.output<typeof historyQuery>) {
    return this.conversations.detail(a, q.zoneId, id);
  }
  @Post('query')
  @HttpCode(200)
  @ApiBody(apiSchema(querySchema))
  @ApiOkResponse(apiSchema(responseSchema))
  query(@CurrentActor() a: Actor, @ZBody(querySchema) body: Query) {
    return this.assistant.query(a, body);
  }
}
