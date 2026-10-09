import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TwelveDataService } from '../src/services/twelveDataService.js';
import { TTLCache } from '../src/utils/ttlCache.js';

const KEY = 'sk_live_very_secret_key_123';
const silent = { info() {}, warn() {}, error() {} };

/** Build a service whose fetch returns the queued responses and records requests. */
function makeService(responses, overrides = {}) {
  const calls = [];
  const queue = Array.isArray(responses) ? [...responses] : null;
  const fetchImpl = async (url, init) => {
    calls.push({ url: new URL(url), init });
    const next = queue ? queue.shift() : responses;
    if (next instanceof Error) throw next;
    const { status = 200, body, headers = {} } = next;
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
  };
  const service = new TwelveDataService({
    apiKey: KEY,
    baseUrl: 'https://api.twelvedata.test',
    fetchImpl,
    cache: new TTLCache(),
    ttlSeconds: { quote: 60, timeSeries: 300, search: 3600 },
    log: silent,
    ...overrides,
  });
  return { service, calls };
}

const quoteBody = {
  symbol: 'AAPL', name: 'Apple Inc', exchange: 'NASDAQ', currency: 'USD', datetime: '2026-10-08',
  timestamp: 1759900000, open: '230.1', high: '233.5', low: '229.9', close: '232.4', volume: '51234000',
  previous_close: '231.0', change: '1.4', percent_change: '0.6060', average_volume: '48000000',
  is_market_open: false, fifty_two_week: { low: '164.08', high: '237.23' },
};

test('getQuote normalises numbers, sends the key in a header (not the URL) and caches', async () => {
  const { service, calls } = makeService({ body: quoteBody });
  const first = await service.getQuote('AAPL', { exchange: 'NASDAQ' });
  const second = await service.getQuote('AAPL', { exchange: 'NASDAQ' });

  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(calls.length, 1, 'second call must be served from cache');

  assert.equal(first.data.price, 232.4);
  assert.equal(first.data.percentChange, 0.606);
  assert.equal(first.data.volume, 51234000);
  assert.deepEqual(first.data.fiftyTwoWeek, { low: 164.08, high: 237.23 });

  const { url, init } = calls[0];
  assert.equal(url.pathname, '/quote');
  assert.equal(url.searchParams.get('symbol'), 'AAPL');
  assert.equal(url.searchParams.get('exchange'), 'NASDAQ');
  assert.ok(!url.toString().includes(KEY), 'API key must never appear in the URL');
  assert.equal(init.headers.Authorization, `apikey ${KEY}`);
});

test('getTimeSeries maps OHLCV values and forwards interval/order', async () => {
  const { service, calls } = makeService({
    body: {
      meta: { symbol: 'AAPL', interval: '1h', currency: 'USD', exchange: 'NASDAQ', exchange_timezone: 'America/New_York', type: 'Common Stock' },
      values: [{ datetime: '2026-10-08 10:00:00', open: '1', high: '2', low: '0.5', close: '1.5', volume: '100' }],
      status: 'ok',
    },
  });
  const { data } = await service.getTimeSeries('AAPL', { interval: '1h', outputsize: 5, order: 'asc' });
  assert.equal(calls[0].url.searchParams.get('interval'), '1h');
  assert.equal(calls[0].url.searchParams.get('order'), 'ASC');
  assert.equal(calls[0].url.searchParams.get('outputsize'), '5');
  assert.equal(data.meta.exchangeTimezone, 'America/New_York');
  assert.deepEqual(data.values[0], { datetime: '2026-10-08 10:00:00', open: 1, high: 2, low: 0.5, close: 1.5, volume: 100 });
});

test('searchSymbols maps results and uses the "symbol" query param', async () => {
  const { service, calls } = makeService({
    body: { data: [{ symbol: 'AAPL', instrument_name: 'Apple Inc', exchange: 'NASDAQ', mic_code: 'XNGS', country: 'United States', currency: 'USD', instrument_type: 'Common Stock' }], status: 'ok' },
  });
  const { data } = await service.searchSymbols('apple', { limit: 5 });
  assert.equal(calls[0].url.pathname, '/symbol_search');
  assert.equal(calls[0].url.searchParams.get('symbol'), 'apple');
  assert.equal(data[0].name, 'Apple Inc');
  assert.equal(data[0].micCode, 'XNGS');
});

test('429 inside a JSON body (HTTP 200) becomes a friendly rate-limit error with Retry-After', async () => {
  const { service } = makeService({ body: { code: 429, message: 'You have run out of API credits for the current minute.', status: 'error' } });
  await assert.rejects(service.getQuote('AAPL'), (err) => {
    assert.equal(err.statusCode, 429);
    assert.equal(err.code, 'UPSTREAM_RATE_LIMITED');
    assert.equal(err.retryAfter, 60);
    assert.match(err.message, /rate limit/i);
    return true;
  });
});

test('real HTTP 429 honours the upstream Retry-After header', async () => {
  const { service } = makeService({ status: 429, body: { message: 'slow down' }, headers: { 'retry-after': '17' } });
  await assert.rejects(service.getQuote('AAPL'), (err) => err.statusCode === 429 && err.retryAfter === 17);
});

test('upstream failures never leak the API key, even if the provider echoes it', async () => {
  const { service } = makeService({ body: { code: 400, message: `bad request apikey=${KEY} and ${KEY}`, status: 'error' } });
  const { redact } = await import('../src/utils/redact.js');
  await assert.rejects(service.getQuote('AAPL'), (err) => {
    assert.equal(err.statusCode, 400);
    assert.ok(!redact(err.message).includes(KEY));
    assert.ok(!JSON.stringify(err.details ?? {}).includes(KEY) || redact(JSON.stringify(err.details)).includes('***'));
    return true;
  });
});

test('error mapping: 404 -> 404, 401 -> 502 (our credentials), 403 -> 403, 500 -> 502', async () => {
  const cases = [
    [{ code: 404, message: 'symbol not found', status: 'error' }, 404, 'SYMBOL_NOT_FOUND'],
    [{ code: 401, message: 'invalid apikey', status: 'error' }, 502, 'UPSTREAM_AUTH_FAILED'],
    [{ code: 403, message: 'plan', status: 'error' }, 403, 'UPSTREAM_PLAN_RESTRICTED'],
    [{ code: 500, message: 'oops', status: 'error' }, 502, 'UPSTREAM_ERROR'],
  ];
  for (const [body, status, code] of cases) {
    const { service } = makeService({ body });
    await assert.rejects(service.getQuote('X'), (err) => err.statusCode === status && err.code === code, `case ${body.code}`);
  }
});

test('errors are not cached (next call hits upstream again)', async () => {
  const { service, calls } = makeService([
    { body: { code: 429, message: 'limit', status: 'error' } },
    { body: quoteBody },
  ]);
  await assert.rejects(service.getQuote('AAPL'));
  const { data } = await service.getQuote('AAPL');
  assert.equal(data.symbol, 'AAPL');
  assert.equal(calls.length, 2);
});

test('timeouts -> 504, network failures -> 502, non-JSON -> 502', async () => {
  const timeout = Object.assign(new Error('The operation timed out'), { name: 'TimeoutError' });
  let { service } = makeService([timeout]);
  await assert.rejects(service.getQuote('A'), (e) => e.statusCode === 504 && e.code === 'UPSTREAM_TIMEOUT');

  ({ service } = makeService([new TypeError('fetch failed')]));
  await assert.rejects(service.getQuote('A'), (e) => e.statusCode === 502 && e.code === 'UPSTREAM_UNREACHABLE');

  ({ service } = makeService([{ body: '<html>gateway error</html>' }]));
  await assert.rejects(service.getQuote('A'), (e) => e.statusCode === 502);
});

test('missing API key -> 503 without any outbound request', async () => {
  const { service, calls } = makeService({ body: quoteBody }, { apiKey: '' });
  assert.equal(service.isConfigured, false);
  await assert.rejects(service.getQuote('AAPL'), (e) => e.statusCode === 503 && e.code === 'UPSTREAM_NOT_CONFIGURED');
  assert.equal(calls.length, 0);
});
