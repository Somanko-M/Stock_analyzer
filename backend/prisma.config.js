import { config as loadEnv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'prisma/config';

const configDir = dirname(fileURLToPath(import.meta.url));
// Neon CLI writes generated local service values at the repository root.
// Explicit deployment variables remain higher priority than either local file.
loadEnv({ path: resolve(configDir, '../.env.local') });
loadEnv({ path: resolve(configDir, '.env') });

// Prisma 7 reads the connection URL from here (not from schema.prisma).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.js' },
  datasource: { url: process.env.DATABASE_URL },
});
