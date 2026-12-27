// The first `npm run dev` works without any preparation: the example values
// match docker-compose.yml. An existing .env is never touched.
import { copyFileSync, existsSync } from 'node:fs';

if (!existsSync('.env')) {
  copyFileSync('.env.example', '.env');
  console.log('Created .env from .env.example');
}
