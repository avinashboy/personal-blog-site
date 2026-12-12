// Findings from the security review of secrets in the code and git history (T51). Each failing finding is marked it.fails until its fix task lands.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SCAN = join(ROOT, 'scripts', 'secret-scan.mjs');
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const git = (cwd: string, ...args: string[]) =>
  spawnSync('git', ['-c', 'user.email=t51@example.com', '-c', 'user.name=t51', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' });

/** Commits one file to a throwaway repo and runs the project's secret scan (`npm run secrets`) over it. */
function scanRepoWith(file: string, content: string) {
  const dir = mkdtempSync(join(tmpdir(), 'plainpost-t51-'));
  dirs.push(dir);
  git(dir, 'init', '-q');
  writeFileSync(join(dir, file), content);
  git(dir, 'add', file);
  git(dir, 'commit', '-q', '-m', 'add config');
  const run = spawnSync(process.execPath, [SCAN], { cwd: dir, encoding: 'utf8' });
  const out = `${run.stdout}${run.stderr}`;
  expect(out, 'gitleaks must be on PATH for this test').not.toMatch(/could not run/);
  return run.status;
}

// Fake values, assembled at run time so this file never trips the history scan once the scanner learns these shapes.
const FAKE_URI = ['mongodb+srv://plainpost_app', ':Qx7vLm2Rt9KpWz4N', '@cluster0.ab1cd.mongodb.net/plainpost'].join('');
const FAKE_RESEND_KEY = ['re_', '9fKq2LmXv7TzR4pWb8NcY3hJ6sDgA1eU'].join('');

describe('T51: the secret scan catches the app\'s own credentials', () => {
  it('control: a committed session secret assignment fails the scan', () => {
    expect(scanRepoWith('app.ts', `app.use(session({ secret: '${'f3a9c1e7b2d84a6f'.repeat(4)}' }));\n`)).not.toBe(0);
  });

  it('a committed MongoDB Atlas connection string with its password fails the scan', () => {
    expect(scanRepoWith('db.ts', `export const uri = '${FAKE_URI}';\n`)).not.toBe(0);
  });

  it('a MongoDB address with a short, weak password fails the scan too', () => {
    expect(scanRepoWith('db.ts', `export const uri = '${['mongodb://root', ':admin', '@db.internal:27017/plainpost'].join('')}';\n`)).not.toBe(0);
  });

  it('an example domain elsewhere in a real address does not hide its password', () => {
    expect(scanRepoWith('db.ts', `export const uri = '${FAKE_URI}?appName=@example.com/';\n`)).not.toBe(0);
  });

  it('control: a MongoDB address without a password (as in .env.example) passes the scan', () => {
    expect(scanRepoWith('db.ts', "export const uri = 'mongodb://localhost:27017/plainpost';\n")).toBe(0);
  });

  it('a committed Resend API key fails the scan', () => {
    expect(scanRepoWith('mail.ts', `const sender = resendSender('${FAKE_RESEND_KEY}', 'hello@example.com');\n`)).not.toBe(0);
  });

  it.fails('an unsaved secret in a tracked file fails the scan even when git warns about line endings in another file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'plainpost-t51-'));
    dirs.push(dir);
    git(dir, 'init', '-q');
    writeFileSync(join(dir, 'notes.md'), 'x\n');
    writeFileSync(join(dir, 'app.ts'), 'y\n');
    git(dir, 'add', '.');
    git(dir, 'commit', '-q', '-m', 'start');
    git(dir, 'config', 'core.autocrlf', 'input');
    // Windows line endings in an edited file make `git diff` print a warning, as happens on this machine.
    writeFileSync(join(dir, 'notes.md'), 'hello\r\nworld\r\n');
    writeFileSync(join(dir, 'app.ts'), `app.use(session({ secret: '${'f3a9c1e7b2d84a6f'.repeat(4)}' }));\n`);
    const run = spawnSync(process.execPath, [SCAN], { cwd: dir, encoding: 'utf8' });
    expect(`${run.stdout}${run.stderr}`).not.toMatch(/could not run/);
    expect(run.status).not.toBe(0);
  });
});
