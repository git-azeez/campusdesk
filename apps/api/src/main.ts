import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HealthService } from './health/health.service';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());

  const corsOrigin = config
    .get<string>('CORS_ORIGIN', 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim());
  app.enableCors({ origin: corsOrigin, credentials: true });

  // So @nestjs/throttler sees the real client IP behind Caddy.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.enableShutdownHooks();

  // Root /health for the Docker healthcheck (outside the api/v1 prefix).
  const healthService = app.get(HealthService);
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.get('/health', async (_req, res) => {
    try {
      res.json(await healthService.check());
    } catch (err) {
      const response = (err as { getResponse?: () => unknown }).getResponse?.();
      res.status(503).json(response ?? { status: 'ok', db: 'down' });
    }
  });

  const swaggerEnabled =
    config.get<string>('SWAGGER_ENABLED') === 'true' ||
    config.get<string>('NODE_ENV') !== 'production';
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('CampusDesk API')
      .setDescription(
        'Multi-tenant student services desk — see docs/CONTRACT.md',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = Number(config.get<string>('PORT', '4000'));
  await app.listen(port);
  logger.log(`CampusDesk API listening on :${port} (prefix /api/v1)`);
}

void bootstrap();
