import { existsSync } from 'node:fs';
import { ConsoleLogger, Logger, LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { AppConfig, config } from './config/env';

const LOG_LEVELS: Record<AppConfig['logLevel'], LogLevel[]> = {
  error: ['error', 'fatal'],
  warn: ['error', 'fatal', 'warn'],
  info: ['error', 'fatal', 'warn', 'log'],
  debug: ['error', 'fatal', 'warn', 'log', 'debug'],
};

async function bootstrap() {
  // Local development: load backend/.env if present. On Render, variables come from the dashboard.
  if (existsSync('.env')) process.loadEnvFile('.env');

  const log = new Logger('Bootstrap');
  let cfg: AppConfig;
  try {
    cfg = config(); // validates every variable; exits with a clear message if invalid
  } catch (e) {
    log.error((e as Error).message);
    process.exit(1);
  }

  // JSON log lines in production (Render log search); colourised text locally.
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      logLevels: LOG_LEVELS[cfg.logLevel],
      json: cfg.isProd,
    }),
  });
  configureApp(app);
  app.enableShutdownHooks();

  await app.listen(cfg.port, '0.0.0.0');
  log.log(`WapsiLoad API listening on port ${cfg.port} (${cfg.nodeEnv})`);
}

bootstrap().catch((e: unknown) => {
  console.error('Fatal startup error:', e instanceof Error ? e.message : e);
  process.exit(1);
});
