import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import healthRoutes from './health.routes.js';
import stockRoutes from './stock.routes.js';
import watchlistRoutes from './watchlist.routes.js';
import authRoutes from './auth.routes.js';

const router = Router();

// Health is registered first so load balancers/uptime probes are never throttled.
router.use(healthRoutes);

// Protects your Twelve Data quota from a single noisy client.
router.use(
  rateLimit({
    windowMs: 60_000,
    limit: env.RATE_LIMIT_PER_MINUTE,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new AppError(429, 'Too many requests. Please slow down.', { code: 'RATE_LIMITED', retryAfter: 60 })),
  }),
);

router.use('/stocks', stockRoutes);
router.use('/auth', authRoutes);
router.use('/watchlist', watchlistRoutes);

export default router;
