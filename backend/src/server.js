import { env } from './config/env.js';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { twelveDataService } from './services/twelveDataService.js';
import { logger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main() {
  await connectDatabase();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
    logger.info(`CORS allowed origin(s): ${env.clientOrigins.join(', ')}`);
    if (!twelveDataService.isConfigured) {
      logger.warn('TWELVE_DATA_API_KEY is not set: /stocks/* routes will return 503 until it is configured.');
    }
  });

  let shuttingDown = false;
  async function shutdown(reason, exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${reason} received, shutting down gracefully...`);

    // Hard stop if connections refuse to drain.
    setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    // Stop accepting new connections; let in-flight requests finish.
    server.close(async (err) => {
      if (err) logger.error('Error while closing HTTP server', err);
      try {
        await disconnectDatabase();
      } catch (dbErr) {
        logger.error('Error while closing database connection', dbErr);
        exitCode = 1;
      }
      process.exit(err ? 1 : exitCode);
    });
    server.closeIdleConnections();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', reason instanceof Error ? reason : new Error(String(reason)));
    shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', err);
    shutdown('uncaughtException', 1);
  });
}

main().catch(async (err) => {
  logger.error('Failed to start server', err);
  try {
    await disconnectDatabase();
  } catch {
    /* nothing to clean up */
  }
  process.exit(1);
});
