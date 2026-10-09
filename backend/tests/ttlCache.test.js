import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TTLCache } from '../src/utils/ttlCache.js';

test('wrap caches a value and reports hits', async () => {
  const cache = new TTLCache();
  let calls = 0;
  const loader = async () => ++calls;
  assert.deepEqual(await cache.wrap('k', 1000, loader), { value: 1, cached: false });
  assert.deepEqual(await cache.wrap('k', 1000, loader), { value: 1, cached: true });
  assert.equal(calls, 1);
});

test('entries expire after the TTL', async () => {
  const cache = new TTLCache();
  let calls = 0;
  await cache.wrap('k', 20, async () => ++calls);
  await new Promise((r) => setTimeout(r, 40));
  const res = await cache.wrap('k', 20, async () => ++calls);
  assert.equal(res.cached, false);
  assert.equal(calls, 2);
});

test('concurrent misses share one loader call', async () => {
  const cache = new TTLCache();
  let calls = 0;
  const loader = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 20));
    return 'v';
  };
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => cache.wrap('k', 1000, loader)));
  assert.equal(calls, 1);
  assert.ok(results.every((r) => r.value === 'v'));
});

test('failures are not cached', async () => {
  const cache = new TTLCache();
  await assert.rejects(cache.wrap('k', 1000, async () => { throw new Error('boom'); }), /boom/);
  const res = await cache.wrap('k', 1000, async () => 'ok');
  assert.deepEqual(res, { value: 'ok', cached: false });
});

test('ttl of 0 disables caching; maxEntries evicts oldest', async () => {
  const cache = new TTLCache({ maxEntries: 2 });
  await cache.wrap('a', 0, async () => 1);
  assert.equal(cache.size, 0);
  cache.set('a', 1, 1000);
  cache.set('b', 2, 1000);
  cache.set('c', 3, 1000);
  assert.equal(cache.size, 2);
  assert.equal(cache.get('a'), undefined);
  assert.equal(cache.get('c'), 3);
});
