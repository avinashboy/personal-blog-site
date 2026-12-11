// `npm run make-admin -- <email>`: gives that account the admin role. Uses MONGODB_URI from the environment or .env.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectDb, disconnectDb } from '../src/db/connect.ts';
import { makeAdmin } from '../src/admin/service.ts';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
// A MONGODB_URI already set (the tests' throwaway database) wins over .env.
if (!process.env.MONGODB_URI && existsSync(envFile)) process.loadEnvFile(envFile);

const email = process.argv[2];
const uri = process.env.MONGODB_URI;
if (!email) {
  console.error('Give the account\'s email, like this: npm run make-admin -- you@example.com');
  process.exit(1);
}
if (!uri) {
  console.error('MONGODB_URI is missing. Copy .env.example to .env and fill it in, then run this again.');
  process.exit(1);
}

try {
  await connectDb(uri);
  const result = await makeAdmin(email);
  if (result.ok && result.already) console.log(`${result.username} is already an admin. Nothing changed.`);
  else if (result.ok) console.log(`Done: ${result.username} is now an admin. Log out and log in again to see the Staff link.`);
  else if (result.reason === 'invalid') console.error(`"${email}" is not an email address. Nothing changed.`);
  else console.error(`No account uses ${email}. Sign up with it first, then run this again. Nothing changed.`);
  process.exitCode = result.ok ? 0 : 1;
} catch {
  // The error text can carry the database address, so it is not printed.
  console.error("Couldn't reach the database. Check MONGODB_URI in .env and your connection. Nothing changed.");
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
