import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { DbService } from './db.service.js';
@Module({ controllers: [HealthController], providers: [DbService] })
export class AppModule {}
