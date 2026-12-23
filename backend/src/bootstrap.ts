import { INestApplication, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Response } from 'express';
import helmet from 'helmet';
import { config } from './config/env';
import { requestId, type RequestWithId } from './common/request-id';
import { globalValidationPipe } from './common/validation';

/** Shared HTTP setup for main.ts and e2e tests. */
export function configureApp(app: INestApplication): void {
  const cfg = config();
  const express = app as NestExpressApplication;

  if (cfg.trustProxy) express.set('trust proxy', cfg.trustProxy);
  express.disable('x-powered-by');
  express.useBodyParser('json', { limit: '100kb' });

  app.use(requestId);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: cfg.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Requested-With', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(globalValidationPipe());

  // Request log: id, method, path, status, duration, user. Never bodies, cookies or tokens.
  if (cfg.nodeEnv !== 'test') {
    const log = new Logger('HTTP');
    app.use(
      (
        req: RequestWithId & { user?: { id: string } },
        res: Response,
        next: NextFunction,
      ) => {
        const start = process.hrtime.bigint();
        res.on('finish', () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          const path = req.originalUrl.replace(
            /\/api\/tracking\/[^/?]+/,
            '/api/tracking/:token',
          );
          const user = req.user?.id ? ` user=${req.user.id}` : '';
          log.log(
            `${req.id} ${req.method} ${path} ${res.statusCode} ${ms.toFixed(0)}ms${user}`,
          );
        });
        next();
      },
    );
  }

  if (cfg.enableSwagger) setupSwagger(app);
}

/** Interactive API docs at /api/docs (off in production unless ENABLE_SWAGGER=true). */
function setupSwagger(app: INestApplication): void {
  const doc = new DocumentBuilder()
    .setTitle('WapsiLoad API')
    .setDescription(
      'Binding contract: docs/API_CONTRACT.md. Auth is an httpOnly `access_token` cookie set by ' +
        '/api/auth/login. Every POST/PATCH/PUT/DELETE must send `X-Requested-With: wapsiload`. ' +
        'Money is integer paisa; weights are integer kg.',
    )
    .setVersion('1.0')
    .addCookieAuth('access_token')
    .addGlobalParameters({
      in: 'header',
      name: 'X-Requested-With',
      required: false,
      description: 'Required on mutating requests (CSRF defence).',
      schema: { type: 'string', default: 'wapsiload' },
    })
    .build();
  const document = SwaggerModule.createDocument(app, doc);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { withCredentials: true, persistAuthorization: true },
  });
}
