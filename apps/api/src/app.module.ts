import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { AuthService } from './auth/auth.service.js';
import { DbService } from './db.service.js';
import { DirectoryController } from './directory/directory.controller.js';
import { DirectoryService } from './directory/directory.service.js';
import { HealthController } from './health.controller.js';
import { MarketController } from './market/market.controller.js';
import { MarketService } from './market/market.service.js';
import { MatchingService } from './matching/matching.service.js';

@Module({
  controllers: [HealthController, AuthController, DirectoryController, MarketController],
  providers: [DbService, AuthService, { provide: APP_GUARD, useClass: AuthGuard }, DirectoryService, MatchingService, MarketService],
})
export class AppModule {}
