import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadLocalEnvironment() {
  try {
    const content = readFileSync(resolve(process.cwd(), '.env.local'), 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
    }
  } catch {
    // .env.local is optional in CI and is intentionally never committed.
  }
}

loadLocalEnvironment();

export const config = {
  port: Number(process.env.PORT || 3001),
  marketDataProvider: process.env.MARKET_DATA_PROVIDER || 'mock',
  twelveDataApiKey: process.env.TWELVE_DATA_API_KEY,
  mlServiceUrl: (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, ''),
  mlServiceTimeoutMs: Number(process.env.ML_SERVICE_TIMEOUT_MS || 30000),
};
