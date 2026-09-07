export const stockFixtures = [
  { ticker: 'RELIANCE', name: 'Reliance Industries', price: 1496.4, changePercent: 1.34, condition: 'Trend building', setupQualityBand: 'high', setupQualityLabel: 'High historical similarity', riskLevel: 'medium', volatility: 'Medium', alert: 'MACD crossover condition detected' },
  { ticker: 'TCS', name: 'Tata Consultancy Services', price: 3214.8, changePercent: 0.62, condition: 'Steady trend', setupQualityBand: 'medium', setupQualityLabel: 'Medium historical similarity', riskLevel: 'low', volatility: 'Low', alert: 'Price remains above 20-day average' },
  { ticker: 'HDFCBANK', name: 'HDFC Bank', price: 956.15, changePercent: -0.41, condition: 'Range-bound', setupQualityBand: 'medium', setupQualityLabel: 'Medium historical similarity', riskLevel: 'low', volatility: 'Low', alert: 'Volume near recent average' },
  { ticker: 'INFY', name: 'Infosys', price: 1427.2, changePercent: 2.08, condition: 'Momentum improving', setupQualityBand: 'high', setupQualityLabel: 'High historical similarity', riskLevel: 'medium', volatility: 'Medium', alert: 'Unusual volume detected' },
  { ticker: 'ICICIBANK', name: 'ICICI Bank', price: 1388.3, changePercent: 0.27, condition: 'Steady trend', setupQualityBand: 'medium', setupQualityLabel: 'Medium historical similarity', riskLevel: 'medium', volatility: 'Medium', alert: 'RSI is in the neutral range' },
  { ticker: 'ITC', name: 'ITC', price: 416.7, changePercent: -0.19, condition: 'Cooling off', setupQualityBand: 'low', setupQualityLabel: 'Low historical similarity', riskLevel: 'low', volatility: 'Low', alert: 'RSI entered oversold range' },
];

export const candles = [
  { date: '2026-08-04', open: 1449.2, high: 1461.8, low: 1441.4, close: 1457.6, volume: 1258423 },
  { date: '2026-08-11', open: 1458.4, high: 1478.2, low: 1448.1, close: 1470.3, volume: 1183291 },
  { date: '2026-08-18', open: 1471.1, high: 1492.6, low: 1467.8, close: 1488.5, volume: 1413999 },
  { date: '2026-08-25', open: 1489.6, high: 1503.9, low: 1472.65, close: 1496.4, volume: 1840000 },
];
