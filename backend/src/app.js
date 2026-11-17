import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { AppError } from './utils/AppError.js';
import { requestId } from './middlewares/requestId.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import apiRoutes from './routes/index.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);

  app.use(requestId);
  app.use(helmet());

  // CORS: only the configured frontend origin(s). Requests with no Origin header
  // (curl, server-to-server, health probes) are not browser requests and pass through.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientOrigins.includes(origin)) return callback(null, true);
        callback(new AppError(403, `Origin ${origin} is not allowed by CORS.`, { code: 'CORS_ORIGIN_DENIED' }));
      },
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'Retry-After'],
      maxAge: 600,
    }),
  );

  if (!env.isTest) {
    morgan.token('id', (req) => req.id);
    app.use(morgan(env.isProduction ? ':id :remote-addr ":method :url" :status :res[content-length] :response-time ms' : 'dev'));
  }

  app.use(express.json({ limit: '10kb' }));

  app.use('/api/v1', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
