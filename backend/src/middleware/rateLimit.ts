import rateLimit from 'express-rate-limit';
import { config } from '../config';

const message = {
  success: false,
  error: { code: 'RATE_LIMITED', message: 'คำขอถี่เกินไป กรุณาลองใหม่อีกครั้ง / Too many requests' },
};

export const publicLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimit.publicPerMin,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message,
});

/** เข้มกว่า เพราะทุก request คือค่าใช้จ่าย BytePlus API */
export const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimit.chatPerMin,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message,
});
