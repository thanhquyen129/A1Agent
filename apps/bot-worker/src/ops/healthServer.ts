import { createServer, type Server } from 'node:http';
import { getEnv } from '../config/env.js';
import { createLogger } from './logger.js';

const log = createLogger('health-server');

export interface HealthPayloadBuilder {
  (): Record<string, unknown> | Promise<Record<string, unknown>>;
}

export interface HealthServerHandle {
  server: Server;
  close: () => Promise<void>;
}

/**
 * Internal health endpoint — MUST bind 127.0.0.1 only (never 0.0.0.0).
 */
export function startHealthServer(
  buildPayload: HealthPayloadBuilder,
  opts?: { host?: string; port?: number },
): Promise<HealthServerHandle> {
  const env = getEnv();
  const host = opts?.host ?? env.HEALTH_BIND_HOST;
  const port = opts?.port ?? env.HEALTH_BIND_PORT;

  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error(`HEALTH_BIND_HOST must be 127.0.0.1 (got ${host})`);
  }

  const server = createServer((req, res) => {
    void (async () => {
      if (req.url !== '/health' || req.method !== 'GET') {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'not_found' }));
        return;
      }
      try {
        const body = await buildPayload();
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
      } catch (err) {
        log.error({ err }, 'health_payload_failed');
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ status: 'DOWN' }));
      }
    })();
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      log.info({ host, port }, 'health_server_listening');
      resolve({
        server,
        close: () =>
          new Promise((res, rej) => {
            server.close((err) => (err ? rej(err) : res()));
          }),
      });
    });
  });
}
