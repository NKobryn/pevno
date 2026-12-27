import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// .env lives in the repo root; a local apps/api/.env (if any) wins
config({ path: ['.env', '../../.env'], quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Empty where only the client is generated, as on the hosting of the site.
    url: process.env.DATABASE_URL ?? '',
  },
});
