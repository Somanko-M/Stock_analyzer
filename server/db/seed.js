// import { db } from './index.js';
// import { stockFixtures, candles } from '../data/marketFixtures.js';

// const insertStock = db.prepare(`
//   INSERT INTO stocks (ticker, name, price, change_percent, condition, setup_quality_band, setup_quality_label, risk_level, volatility, alert)
//   VALUES (@ticker, @name, @price, @changePercent, @condition, @setupQualityBand, @setupQualityLabel, @riskLevel, @volatility, @alert)
//   ON CONFLICT(ticker) DO UPDATE SET
//     name = excluded.name, price = excluded.price, change_percent = excluded.change_percent,
//     condition = excluded.condition, setup_quality_band = excluded.setup_quality_band,
//     setup_quality_label = excluded.setup_quality_label, risk_level = excluded.risk_level,
//     volatility = excluded.volatility, alert = excluded.alert
// `);

// const insertCandle = db.prepare(`
//   INSERT INTO candles (stock_ticker, date, open, high, low, close, volume)
//   VALUES (@ticker, @date, @open, @high, @low, @close, @volume)
// `);

// const seed = db.transaction(() => {
//   for (const stock of stockFixtures) {
//     insertStock.run(stock);
//   }

//   // Fixtures me candles sirf ek generic set hai (RELIANCE ke liye tha originally)
//   // Filhaal isi set ko har stock ke liye duplicate kar rahe hain, taaki price-history route kaam kare.
//   // Baad me real historical data se replace karna.
//   db.prepare('DELETE FROM candles').run();
//   for (const stock of stockFixtures) {
//     for (const candle of candles) {
//       insertCandle.run({ ticker: stock.ticker, ...candle });
//     }
//   }

//   console.log(`Seeded ${stockFixtures.length} stocks and ${stockFixtures.length * candles.length} candles.`);
// });

// seed();


import { db } from './index.js';
import { stockFixtures, candles } from '../data/marketFixtures.js';

const insertStock = db.prepare(`
  INSERT INTO stocks (ticker, name, price, change_percent, condition, setup_quality_band, setup_quality_label, risk_level, volatility, alert)
  VALUES (@ticker, @name, @price, @changePercent, @condition, @setupQualityBand, @setupQualityLabel, @riskLevel, @volatility, @alert)
  ON CONFLICT(ticker) DO UPDATE SET
    name = excluded.name, price = excluded.price, change_percent = excluded.change_percent,
    condition = excluded.condition, setup_quality_band = excluded.setup_quality_band,
    setup_quality_label = excluded.setup_quality_label, risk_level = excluded.risk_level,
    volatility = excluded.volatility, alert = excluded.alert
`);

const insertCandle = db.prepare(`
  INSERT INTO candles (stock_ticker, date, open, high, low, close, volume)
  VALUES (@ticker, @date, @open, @high, @low, @close, @volume)
`);

const insertDefaultUser = db.prepare(`
  INSERT INTO users (id, email, password_hash, name)
  VALUES (1, 'arjun@example.com', 'not-set-prototype-only', 'Arjun Sharma')
  ON CONFLICT(id) DO NOTHING
`);

const insertDefaultWatchlist = db.prepare(`
  INSERT INTO watchlist_items (user_id, stock_ticker)
  VALUES (1, @ticker)
  ON CONFLICT(user_id, stock_ticker) DO NOTHING
`);

const seed = db.transaction(() => {
  for (const stock of stockFixtures) {
    insertStock.run(stock);
  }

  // Fixtures me candles sirf ek generic set hai (RELIANCE ke liye tha originally)
  // Filhaal isi set ko har stock ke liye duplicate kar rahe hain, taaki price-history route kaam kare.
  // Baad me real historical data se replace karna.
  db.prepare('DELETE FROM candles').run();
  for (const stock of stockFixtures) {
    for (const candle of candles) {
      insertCandle.run({ ticker: stock.ticker, ...candle });
    }
  }

  // Prototype user, jab tak real auth nahi banta.
  insertDefaultUser.run();
  for (const ticker of ['RELIANCE', 'TCS', 'HDFCBANK']) {
    insertDefaultWatchlist.run({ ticker });
  }

  console.log(`Seeded ${stockFixtures.length} stocks, ${stockFixtures.length * candles.length} candles, 1 default user, and starter watchlist.`);
});

seed();