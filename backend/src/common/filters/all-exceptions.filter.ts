import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { AppException, ErrorCode } from '../errors';

const CODE_BY_STATUS: Record<number, ErrorCode> = {
  400: 'VALIDATION_FAILED',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'ALREADY_EXISTS',
  413: 'VALIDATION_FAILED',
  415: 'VALIDATION_FAILED',
  422: 'VALIDATION_FAILED',
  429: 'TOO_MANY_REQUESTS',
};

/** Produces the uniform error envelope; never leaks stack traces or internals. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();

    let statusCode = 500;
    let code: ErrorCode = 'INTERNAL_ERROR';
    let message = 'Something went wrong. Please try again.';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof AppException) {
      statusCode = exception.getStatus();
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      code =
        CODE_BY_STATUS[statusCode] ??
        (statusCode >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_FAILED');
      const body = exception.getResponse();
      const raw =
        typeof body === 'string'
          ? body
          : (body as { message?: unknown }).message;
      message = Array.isArray(raw)
        ? raw.join('; ')
        : typeof raw === 'string'
          ? raw
          : exception.message;
      if (statusCode === 413) message = 'The uploaded file is too large.';
      if (statusCode === 429)
        message = 'Too many requests. Please wait a moment and try again.';
      if (statusCode === 404 && message.startsWith('Cannot '))
        message = 'Route not found.';
      if (statusCode >= 500)
        message = 'Something went wrong. Please try again.';
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        statusCode = 409;
        code = 'ALREADY_EXISTS';
        message = 'This record already exists.';
      } else if (exception.code === 'P2025') {
        statusCode = 404;
        code = 'NOT_FOUND';
        message = 'Record not found.';
      } else if (exception.code === 'P2003') {
        statusCode = 400;
        code = 'VALIDATION_FAILED';
        message = 'A referenced record does not exist.';
      }
    }

    if (statusCode >= 500) {
      const err =
        exception instanceof Error ? exception : new Error(String(exception));
      this.logger.error(
        `${req.id ?? '-'} ${req.method} ${req.originalUrl} → ${err.name}: ${err.message}`,
        err.stack,
      );
    }

    const payload: Record<string, unknown> = {
      statusCode,
      code,
      message,
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
      requestId: req.id ?? null,
    };
    if (details) payload.details = details;
    res.status(statusCode).json(payload);
  }
}
