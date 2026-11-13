import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { logger } from '../config/logger';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, type Language } from '../config';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
      language: Language;
      sessionId: string;
    }
  }
}

export function requestContext(req: Request, res: Response, next: NextFunction) {
  req.requestId = (req.header('x-request-id') as string) || randomUUID();
  res.setHeader('X-Request-Id', req.requestId);

  const raw =
    (req.query.lang as string) ||
    req.header('x-language') ||
    req.header('accept-language')?.split(',')[0]?.split('-')[0] ||
    DEFAULT_LANGUAGE;
  req.language = (SUPPORTED_LANGUAGES as readonly string[]).includes(raw)
    ? (raw as Language)
    : DEFAULT_LANGUAGE;

  req.sessionId = (req.header('x-session-id') as string) || 'anonymous';

  const start = Date.now();
  res.on('finish', () => {
    logger.info(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms [${req.requestId}]`
    );
  });

  next();
}
