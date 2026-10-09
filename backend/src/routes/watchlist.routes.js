import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { currentUser } from '../middlewares/currentUser.js';
import { addToWatchlistSchema, removeFromWatchlistSchema } from '../validators/watchlist.schemas.js';
import { getWatchlist, addToWatchlist, removeFromWatchlist } from '../controllers/watchlist.controller.js';

const router = Router();

router.use(currentUser);
router.get('/', getWatchlist);
router.post('/', validate(addToWatchlistSchema), addToWatchlist);
router.delete('/:symbol', validate(removeFromWatchlistSchema), removeFromWatchlist);

export default router;
