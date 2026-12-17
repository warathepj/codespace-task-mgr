'use strict';

const config = require('./config');
const db = require('./db');
const app = require('./app');

const server = app.listen(config.port, () => {
  console.log(
    `Task Manager server listening on http://localhost:${config.port} (${config.nodeEnv})`
  );
  console.log(`SQLite database: ${config.dbPath}`);
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nReceived ${signal}, shutting down...`);
  server.close(() => {
    try {
      db.close();
    } catch (error) {
      console.error('Failed to close database:', error);
    }
    process.exit(0);
  });
  // Force exit if connections do not close in time.
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
