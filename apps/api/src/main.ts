import 'reflect-metadata';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configure } from './app.setup.js';
config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configure(app);
  if (process.env.NODE_ENV !== 'production') {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('SanayiHub').setVersion('1').build());
    SwaggerModule.setup('api/docs', app, document);
  }
  await app.listen(Number(process.env.PORT ?? 4000), process.env.API_HOST ?? '0.0.0.0');
}
void bootstrap();
