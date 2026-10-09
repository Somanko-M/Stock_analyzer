// Loaded via `node --import ./tests/setup.js --test`. Runs before any module reads env,
// so tests never pick up a developer's real .env values or touch their data.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://test:test@localhost:5432/test';
process.env.TWELVE_DATA_API_KEY = 'test_key_1234567890';
process.env.DEFAULT_EXCHANGE = '';
process.env.DEFAULT_USER_EMAIL = 'integration-test@example.invalid';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.RATE_LIMIT_PER_MINUTE = '1000';
