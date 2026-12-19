import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DbService } from './db.service.js';
@Controller('health')
export class HealthController {
  constructor(private readonly db: DbService) {}
  @Get('live')
  live() { return { status: 'ok' }; }
  @Get('ready')
  async ready() {
    try { await this.db.$queryRaw`SELECT 1`; return { status: 'ready' }; }
    catch { throw new ServiceUnavailableException('Database unavailable'); }
  }
}
