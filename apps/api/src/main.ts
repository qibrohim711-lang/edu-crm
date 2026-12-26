import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
// CommonJS interop: tsconfig intentionally emits CommonJS without esModuleInterop.
// eslint-disable-next-line @typescript-eslint/no-require-imports
import dotenv = require('dotenv');
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import cookieParser = require('cookie-parser');
// eslint-disable-next-line @typescript-eslint/no-require-imports
import helmet = require('helmet');
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './prisma/prisma-exception.filter';

async function bootstrap() {
  const envPath = [resolve(__dirname, '../../..', '.env'), resolve(process.cwd(), '../../.env'), resolve(process.cwd(), '.env')].find(existsSync);
  if (envPath) dotenv.config({ path: envPath });
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.setGlobalPrefix('api');
  app.use(helmet.default({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000', credentials: true, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  const swagger = new DocumentBuilder().setTitle('EDU CRM API').setDescription('Learning center management API').setVersion('1.0').build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));
  await app.listen(Number(process.env.API_PORT ?? 4000), '0.0.0.0');
}
bootstrap();
