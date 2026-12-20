import { DocumentsController } from './auth/documents.controller.js';
import { TeamController } from './auth/team.controller.js';
import { AccountController } from './auth/account.controller.js';
import { RetrievalService } from './assistant/rag/retrieval.service.js';
import { ToolRegistry } from './assistant/tool-registry.js';
import { OrchestratorService } from './assistant/orchestrator.service.js';
import { RulesService } from './assistant/rules.service.js';
import { ConversationService } from './assistant/conversation.service.js';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AdminController } from './admin/admin.controller.js';
import { AssistantController } from './assistant/assistant.controller.js';
import { AssistantService } from './assistant/assistant.service.js';
import { GeminiService } from './assistant/gemini.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { AuthService } from './auth/auth.service.js';
import { CapacityController } from './capacity/capacity.controller.js';
import { DbService } from './db.service.js';
import { DealsController } from './deals/deals.controller.js';
import { DealsService } from './deals/deals.service.js';
import { DirectoryController } from './directory/directory.controller.js';
import { DirectoryService } from './directory/directory.service.js';
import { EnergyController } from './energy/energy.controller.js';
import { EnergyService } from './energy/energy.service.js';
import { HealthController } from './health.controller.js';
import { LogisticsController } from './logistics/logistics.controller.js';
import { LogisticsService } from './logistics/logistics.service.js';
import { MarketController } from './market/market.controller.js';
import { MarketService } from './market/market.service.js';
import { MatchingService } from './matching/matching.service.js';

@Module({
  controllers: [
    HealthController,
    AuthController,
    DocumentsController,
    TeamController,
    AccountController,
    DirectoryController,
    MarketController,
    DealsController,
    LogisticsController,
    EnergyController,
    AssistantController,
    AdminController,
    CapacityController,
  ],
  providers: [
    RetrievalService,
    ToolRegistry,
    OrchestratorService,
    RulesService,
    ConversationService,
    DbService,
    AuthService,
    { provide: APP_GUARD, useClass: AuthGuard },
    DirectoryService,
    MatchingService,
    MarketService,
    DealsService,
    LogisticsService,
    EnergyService,
    GeminiService,
    AssistantService,
  ],
})
export class AppModule {}
