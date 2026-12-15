/**
 * PM2 process file for A1Agent bot-worker on Oracle Cloud Always Free.
 * max_memory_restart 450M keeps headroom under 1GB RAM + 2GB swap.
 *
 * Run from repo root:
 *   pm2 start infra/oracle/ecosystem.config.cjs --env production
 */
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

module.exports = {
  apps: [
    {
      name: 'a1agent-worker',
      cwd: root,
      script: 'apps/bot-worker/dist/index.js',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '450M',
      exp_backoff_restart_delay: 2000,
      kill_timeout: 16000,
      listen_timeout: 10000,
      time: true,
      // bot-worker loads .env.production (fallback .env) at bootstrap when NODE_ENV=production.
      // Keep file at repo root: ~/a1agent/.env.production (chmod 600). BOT_MODE=live is implied.
      env: {
        NODE_ENV: 'production',
        BOT_MODE: 'live',
        TZ: 'Asia/Ho_Chi_Minh',
      },
      env_production: {
        NODE_ENV: 'production',
        BOT_MODE: 'live',
        TZ: 'Asia/Ho_Chi_Minh',
      },
      error_file: path.join(root, 'logs/a1agent-worker-error.log'),
      out_file: path.join(root, 'logs/a1agent-worker-out.log'),
      merge_logs: true,
      log_date_format: 'YYYY-MM-DDTHH:mm:ssZ',
    },
  ],
};
