// Secret scan for `npm run check`: runs gitleaks (found on PATH) over the git history and over
// tracked files with uncommitted changes. Ignored files such as .env are never read.
import { spawnSync } from 'node:child_process';

const base = ['--no-banner', '--redact', '-v'];
const scans = [
  { name: 'git history', args: ['git', ...base] },
  { name: 'staged changes', args: ['git', '--pre-commit', '--staged', ...base] },
  { name: 'unstaged changes to tracked files', args: ['git', '--pre-commit', ...base] },
];

for (const scan of scans) {
  console.log(`gitleaks: scanning ${scan.name}`);
  const result = spawnSync('gitleaks', scan.args, { stdio: 'inherit' });
  if (result.error) {
    const hint = result.error.code === 'ENOENT' ? 'gitleaks is not on PATH. Install it (see docs/tasks/T03-install-gitleaks.md) and try again.' : result.error.message;
    console.error(`Secret scan could not run: ${hint}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`Secret scan failed on ${scan.name}.`);
    process.exit(result.status ?? 1);
  }
}
console.log('gitleaks: no secrets found');
