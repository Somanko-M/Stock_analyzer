// Full-stack test: real Express app + real PostgreSQL + a stub Twelve Data server.
// Opt-in: set TEST_DATABASE_URL (the schema must already be migrated). It may point at
// your dev database: the test only touches its own throwaway user and deletes it afterwards.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const enabled = Boolean(process.env.TEST_DATABASE_URL);
const SECRET = process.env.TWELVE_DATA_API_KEY;

let upstream, upstreamHits, server, base, prisma;

before(async () => {
  if (!enabled) return;
  upstreamHits = [];
  upstream = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    upstreamHits.push({ path: url.pathname, auth: req.headers.authorization, query: url.search });
    const send = (body, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    const symbol = url.searchParams.get('symbol');
    if (symbol === 'LIMITED') return send({ code: 429, message: `credits exhausted for key ${SECRET}`, status: 'error' });
    if (symbol === 'MISSING') return send({ code: 404, message: 'symbol not found', status: 'error' });
    if (url.pathname === '/quote') return send({ symbol, name: 'Test Co', exchange: url.searchParams.get('exchange') ?? 'NASDAQ', close: '10.5', open: '10', high: '11', low: '9.5', volume: '1000', change: '0.5', percent_change: '5.0', previous_close: '10', is_market_open: true });
    if (url.pathname === '/time_series') return send({ meta: { symbol, interval: url.searchParams.get('interval') }, values: [{ datetime: '2026-10-08', open: '1', high: '2', low: '1', close: '2', volume: '5' }], status: 'ok' });
    if (url.pathname === '/symbol_search') return send({ data: [{ symbol: 'TEST', instrument_name: 'Test Co', exchange: 'NASDAQ' }], status: 'ok' });
    send({ code: 400, message: 'unknown endpoint', status: 'error' }, 400);
  });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  process.env.TWELVE_DATA_BASE_URL = `http://127.0.0.1:${upstream.address().port}`;

  ({ prisma } = await import('../src/config/database.js'));
  await prisma.$connect();
  const { createApp } = await import('../src/app.js');
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  if (!enabled) return;
  await prisma.user.deleteMany({ where: { email: process.env.DEFAULT_USER_EMAIL } });
  await prisma.$disconnect();
  server.close();
  upstream.close();
});

const call = async (path, init) => {
  const res = await fetch(`${base}${path}`, init);
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null, text };
};
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('health', { skip: !enabled }, async () => {
  const { status, body } = await call('/health');
  assert.equal(status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(body.database, 'up');
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
});

test('stocks: search / quote / timeseries proxy + cache', { skip: !enabled }, async () => {
  const search = await call('/stocks/search?q=test');
  assert.equal(search.status, 200);
  assert.equal(search.body.data[0].name, 'Test Co');

  const q1 = await call('/stocks/quote/test?exchange=nyse');
  assert.equal(q1.status, 200);
  assert.equal(q1.body.data.price, 10.5);
  assert.equal(q1.body.data.exchange, 'NYSE');
  assert.equal(q1.body.meta.cached, false);

  const before = upstreamHits.length;
  const q2 = await call('/stocks/quote/TEST?exchange=NYSE');
  assert.equal(q2.body.meta.cached, true);
  assert.equal(upstreamHits.length, before, 'cached quote must not hit upstream');

  // key sent as header, never in the query string
  assert.ok(upstreamHits.every((h) => h.auth === `apikey ${SECRET}` && !h.query.includes(SECRET)));

  const ts = await call('/stocks/timeseries/test?interval=5min&outputsize=10');
  assert.equal(ts.status, 200);
  assert.equal(ts.body.data.values[0].close, 2);
  assert.equal(ts.body.data.meta.interval, '5min');
});

test('stocks: validation errors are 400 with details', { skip: !enabled }, async () => {
  for (const path of ['/stocks/search', '/stocks/search?q=', '/stocks/quote/BAD%20SYM!', '/stocks/timeseries/AAPL?interval=2days', '/stocks/timeseries/AAPL?outputsize=0']) {
    const { status, body } = await call(path);
    assert.equal(status, 400, path);
    assert.equal(body.error.code, 'VALIDATION_ERROR', path);
    assert.ok(body.error.details.length > 0, path);
    assert.ok(body.error.requestId);
  }
});

test('upstream rate limit -> 429 + Retry-After, API key masked in response', { skip: !enabled }, async () => {
  const res = await call('/stocks/quote/LIMITED');
  assert.equal(res.status, 429);
  assert.equal(res.body.error.code, 'UPSTREAM_RATE_LIMITED');
  assert.equal(res.headers.get('retry-after'), '60');
  assert.ok(!res.text.includes(SECRET), 'response must not contain the API key');
});

test('upstream not found -> 404', { skip: !enabled }, async () => {
  const res = await call('/stocks/quote/MISSING');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'SYMBOL_NOT_FOUND');
});

test('watchlist: add (idempotent), list, remove, 404 on missing', { skip: !enabled }, async () => {
  assert.deepEqual((await call('/watchlist')).body.data, []);

  const add1 = await call('/watchlist', json('POST', { symbol: ' reliance ' }));
  assert.equal(add1.status, 201);
  assert.equal(add1.body.data.symbol, 'RELIANCE');

  const add2 = await call('/watchlist', json('POST', { symbol: 'RELIANCE' }));
  assert.equal(add2.status, 200, 'duplicate add is idempotent');
  assert.equal(add2.body.meta.created, false);

  await call('/watchlist', json('POST', { symbol: 'TCS' }));
  const list = await call('/watchlist');
  assert.equal(list.body.meta.count, 2);
  assert.deepEqual(list.body.data.map((i) => i.symbol).sort(), ['RELIANCE', 'TCS']);

  const del = await call('/watchlist/tcs', { method: 'DELETE' });
  assert.equal(del.status, 200);
  assert.equal((await call('/watchlist')).body.meta.count, 1);

  const again = await call('/watchlist/TCS', { method: 'DELETE' });
  assert.equal(again.status, 404);
  assert.equal(again.body.error.code, 'NOT_IN_WATCHLIST');
});

test('watchlist: bad bodies', { skip: !enabled }, async () => {
  assert.equal((await call('/watchlist', json('POST', {}))).status, 400);
  assert.equal((await call('/watchlist', json('POST', { symbol: 123 }))).status, 400);
  const bad = await call('/watchlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{nope' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.code, 'INVALID_JSON');
  assert.equal((await call('/watchlist', { method: 'POST' })).status, 400, 'missing body');
});

test('unknown route -> JSON 404; CORS allow/deny', { skip: !enabled }, async () => {
  const nf = await call('/nope');
  assert.equal(nf.status, 404);
  assert.equal(nf.body.error.code, 'ROUTE_NOT_FOUND');

  const ok = await fetch(`${base}/health`, { headers: { Origin: 'http://localhost:5173' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:5173');

  const denied = await fetch(`${base}/health`, { headers: { Origin: 'https://evil.example' } });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('access-control-allow-origin'), null);

  const preflight = await fetch(`${base}/watchlist`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'DELETE' } });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-methods'), /DELETE/);
});
