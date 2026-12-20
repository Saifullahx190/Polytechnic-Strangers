/**
 * Production PM2 process configuration for Polytechnic Strangers.
 *
 * Single-node quick start (zero external dependencies):
 *   npm run build && pm2 start ecosystem.config.cjs --env production
 *
 * Horizontal scaling (multi-core / multi-node):
 *   1. Set REDIS_URL in your server .env (and install `redis` or `ioredis`).
 *   2. Place Nginx / Cloudflare in front with sticky WebSocket sessions.
 *   3. Switch `instances` to `'max'` and `exec_mode` to `'cluster'`.
 */
module.exports = {
  apps: [
    {
      name: 'polytechnic-strangers',
      script: 'server.ts',
      // Node 22+ executes server.ts natively; on Node 20 use: interpreter: './node_modules/.bin/tsx'
      interpreter: 'node',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      max_restarts: 20,
      min_uptime: '15s',
      restart_delay: 2000,
      // Auto-restart cleanly if RSS ever crosses 512 MB (guards against host OOM)
      max_memory_restart: '512M',
      // Give active WebSockets up to 12 seconds to drain cleanly on SIGINT/SIGTERM
      kill_timeout: 12000,
      listen_timeout: 8000,
      merge_logs: true,
      time: true,
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
        MAX_CONNECTIONS_PER_IP: 25,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        MAX_CONNECTIONS_PER_IP: 25,
      },
    },
  ],
};
