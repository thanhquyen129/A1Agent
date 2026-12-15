import pino from 'pino';
import { getEnv } from '../config/env.js';

const REDACT_PATHS = [
  'apiKey',
  'token',
  'cookie',
  'sessionKey',
  'password',
  'secret',
  'qrBase64',
  'authorization',
  '*.apiKey',
  '*.token',
  '*.cookie',
  '*.sessionKey',
  '*.password',
  '*.secret',
  '*.qrBase64',
  '*.authorization',
];

export function createLogger(name = 'bot-worker') {
  const env = getEnv();
  return pino({
    name,
    level: env.LOG_LEVEL,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
  });
}

export type AppLogger = ReturnType<typeof createLogger>;
