import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { searchStocksSchema, quoteSchema, timeSeriesSchema } from '../validators/stock.schemas.js';
import { searchStocks, getQuote, getTimeSeries, getApprovedStocks, getPriceHistory, getAnalysis, getIndicators } from '../controllers/stock.controller.js';

const router = Router();

router.get('/search', validate(searchStocksSchema), searchStocks);
router.get('/quote/:symbol', validate(quoteSchema), getQuote);
router.get('/timeseries/:symbol', validate(timeSeriesSchema), getTimeSeries);
// UI endpoints: backend owns both market-data access and the ML-service call.
router.get('/', getApprovedStocks);
router.get('/:symbol/price-history', getPriceHistory);
router.get('/:symbol/analysis', getAnalysis);
router.get('/:symbol/indicators', getIndicators);

export default router;
