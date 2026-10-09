import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redact, registerSecret } from '../src/utils/redact.js';

test('masks apikey query params, Authorization header values and DB passwords', () => {
  assert.equal(redact('GET /quote?symbol=AAPL&apikey=abc123XYZ&x=1'), 'GET /quote?symbol=AAPL&apikey=***&x=1');
  assert.equal(redact('Authorization: apikey abc123XYZ'), 'Authorization: apikey ***');
  assert.equal(redact('postgresql://bob:hunter2@db:5432/x'), 'postgresql://bob:***@db:5432/x');
});

test('masks registered secrets anywhere in the text', () => {
  registerSecret('super-secret-value');
  assert.equal(redact('fail: super-secret-value was rejected'), 'fail: *** was rejected');
});
