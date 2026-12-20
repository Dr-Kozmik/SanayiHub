import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { allowedOrigins } from './auth/auth.guard.js';
/** Sunucu ve uçtan uca testler aynı yapılandırmayı kullanır. */
export function configure(app: INestApplication) {
  app.use(helmet());
  app.enableCors({ origin: allowedOrigins(), credentials: true });
  app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
  return app;
}
