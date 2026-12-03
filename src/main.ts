import 'dotenv/config';
import 'reflect-metadata';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { setupSwagger } from './common/swagger/swagger.setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true }); // rawBody: payment webhook signature

  // Needed so the Throttler sees the real client IP behind a proxy / load balancer
  app.set('trust proxy', 1);

  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  app.enableCors({
    origin: process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim())
      : true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Uniform response/error envelopes for the frontend teams
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)), new ResponseInterceptor());

  // Private files (story audio, covers) are only served through authorized controller endpoints
  // (owner, share link or QR token), never as public static files.
  app.use(['/uploads/audio', '/uploads/covers'], (_req, res) => {
    res.status(403).json({
      success: false,
      statusCode: 403,
      error: 'Forbidden',
      message: 'This file is private. Use the authorized story endpoint.',
    });
  });

  // Public static files (narrator voice samples, music previews)
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads' });

  // API documentation: http://localhost:3000/docs  (JSON: /docs-json, disable in production with SWAGGER_ENABLED=false)
  if (process.env.SWAGGER_ENABLED !== 'false') setupSwagger(app);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log