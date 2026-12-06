import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type RequestWithId = Request & { id?: string };

const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Accepts a well-formed incoming X-Request-Id (e.g. from a proxy) or generates
 * one, exposes it on the request and echoes it in the response header so a
 * user-reported error can be matched to a log line.
 */
export function requestId(
  req: RequestWithId,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.get('x-request-id');
  const id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
}
