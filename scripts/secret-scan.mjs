// Secret scan for `npm run check`: runs gitleaks (found on PATH) over the git history and over
// tracked files with uncommitted changes, with the rules in .gitleaks.toml. Ignored files such as .env are never read.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

// The project's rules (defaults plus the app's own keys), whichever folder the scan runs in.
const config = fileURLToPath(new URL('../.gitleaks.toml', import.meta.url));
const base = ['--no-banner', '--redact', '-v', '--config', config];
const scans = [
  { name: 'git history', args: ['git', ...base] },
  { name: 'staged changes', args: ['git', '--pre-commit', '--staged', ...base] },
  { name: 'unstaged changes to tracked files', args: ['git', '--pre-commit', ...base] },
];

// gitleaks quits a scan at the first thing git writes to stderr, so git must not warn about line endings (core.safecrlf).
const env = { ...process.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.safecrlf', GIT_CONFIG_VALUE_0: 'false' };
const ERROR_LINE = /^\S+ (ERR|FTL) /m;

for (const scan of scans) {
  console.log(`gitleaks: scanning ${scan.name}`);
  const result = spawnSync('gitleaks', scan.args, { stdio: ['ignore', 'inherit', 'pipe'], encoding: 'utf8', env });
  process.stderr.write(result.stderr ?? '');
  if (result.error) {
    const hint = result.error.code === 'ENOENT' ? 'gitleaks is not on PATH. Install it (see docs/tasks/T03-install-gitleaks.md) and try again.' : result.error.message;
    console.error(`Secret scan could not run: ${hint}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`Secret scan failed on ${scan.name}.`);
    process.exit(result.status ?? 1);
  }
  // A scan that stopped early still says "no leaks found" and exits 0; only its error lines tell.
  if (ERROR_LINE.test(stripVTControlCharacters(result.stderr))) {
    console.error(`Secret scan stopped early on ${scan.name}, so secrets may be missed. See the error above.`);
    process.exit(1);
  }
}
console.log('gitleaks: no secrets found');
