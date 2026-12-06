import { INestApplication, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { config } from './config/env';
import { globalValidationPipe } from './common/validation';

/** Shared HTTP setup for main.ts and e2e tests. */
export function configureApp(app: INestApplication): void {
  const cfg = config();
  const express = app as NestExpressApplication;

  if (cfg.trustProxy) express.set('trust proxy', 1);
  express.disable('x-powered-by');
  express.useBodyParser('json', { limit: '100kb' });

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: cfg.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(globalValidationPipe());

  // Request log: method, path, status, duration. Never bodies, cookies or tokens.
  if (cfg.nodeEnv !== 'test') {
    const log = new Logger('HTTP');
    app.use((req: Request, res: Response, next: NextFunction) => {
      const start = process.hrtime.bigint();
      res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        const path = req.originalUrl.replace(
          /\/api\/tracking\/[^/?]+/,
          '/api/tracking/:token',
        );
        log.log(`${req.method} ${path} ${res.statusCode} ${ms.toFixed(0)}ms`);
      });
      next();
    });
  }
}
