'use strict';

const path = require('path');
const dotenv = require('dotenv');

const SERVER_ROOT = path.resolve(__dirname, '..');
const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

// Load .env from the project root (if present). Real environment variables win.
dotenv.config({ path: path.join(PROJECT_ROOT, '.env'), quiet: true });

function resolveFromServerRoot(value, fallback) {
  const raw = (value && value.trim()) || fallback;
  return path.isAbsolute(raw) ? raw : path.resolve(SERVER_ROOT, raw);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const parsedPort = Number.parseInt(process.env.PORT || '3000', 10);

const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000,
  // Relative DB_PATH values are resolved from the `server/` directory,
  // so `./data/tasks.db` always points to server/data/tasks.db regardless of cwd.
  dbPath: resolveFromServerRoot(process.env.DB_PATH, './data/tasks.db'),
  clientDir: path.resolve(PROJECT_ROOT, 'client'),
  // Comma-separated list of allowed origins. Empty = CORS disabled (same-origin only).
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

module.exports = config;
