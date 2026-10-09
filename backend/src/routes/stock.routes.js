import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { searchStocksSchema, quoteSchema, timeSeriesSchema } from '../validators/stock.schemas.js';
import { searchStocks, getQuote, getTimeSeries } from '../controllers/stock.controller.js';

const router = Router();

router.get('/search', validate(searchStocksSchema), searchStocks);
router.get('/quote/:symbol', validate(quoteSchema), getQuote);
router.get('/timeseries/:symbol', validate(timeSeriesSchema), getTimeSeries);

export default router;
