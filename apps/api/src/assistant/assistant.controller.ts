import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiTags, ApiOkResponse } from '@nestjs/swagger';
import { CurrentActor, type Actor } from '../auth/actor.js';
import { apiSchema, ZBody } from '../common/http.js';
import { AssistantService } from './assistant.service.js';
import { querySchema, responseSchema, type Query } from './response.schema.js';
@ApiTags('assistant')
@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}
  @Post('query')
  @HttpCode(200)
  @ApiBody(apiSchema(querySchema))
  @ApiOkResponse(apiSchema(responseSchema))
  query(@CurrentActor() a: Actor, @ZBody(querySchema) body: Query) {
    return this.assistant.query(a, body);
  }
}
