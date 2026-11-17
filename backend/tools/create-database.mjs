import pg from 'pg';

const connection = new URL(process.env.DATABASE_URL);
connection.pathname = '/postgres';
connection.search = '';

const pool = new pg.Pool({ connectionString: connection.toString() });

try {
  const existing = await pool.query("SELECT 1 FROM pg_database WHERE datname = 'stock_analyzer'");
  if (existing.rowCount) {
    console.log('DATABASE_ALREADY_EXISTS stock_analyzer');
  } else {
    await pool.query('CREATE DATABASE stock_analyzer');
    console.log('DATABASE_CREATED stock_analyzer');
  }
} finally {
  await pool.end();
}
