// `npm run dev` for playing with real phones: on a phone "localhost" is the
// phone itself, so every address has to name this computer in the network.
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const address = Object.values(networkInterfaces())
  .flat()
  .find(
    ({ family, internal, address }) =>
      family === 'IPv4' &&
      !internal &&
      /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(address),
  )?.address;

if (!address) {
  console.error('This computer is not in a home or office network.');
  process.exit(1);
}

const site = `http://${address}:3200`;
console.log(`\nOpen ${site} here and on phones in the same Wi-Fi.\n`);

const child = spawn('npm', ['run', 'dev'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    SITE_URL: site,
    CORS_ORIGIN: site,
    NEXT_PUBLIC_API_URL: `http://${address}:4200`,
  },
});
child.on('exit', (code) => process.exit(code ?? 0));
