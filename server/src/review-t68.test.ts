// Findings from the security recheck of the logs and the two scans (T68). Each is an expected failure until it is fixed.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const SCAN = fileURLToPath(new URL('../../scripts/secret-scan.mjs', import.meta.url));
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function git(cwd: string, ...args: string[]) {
  const run = spawnSync('git', ['-c', 'user.email=t68@example.com', '-c', 'user.name=t68', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`git ${args[0]} failed: ${run.stderr}`);
}

function newRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'plainpost-t68-'));
  dirs.push(dir);
  git(dir, 'init', '-q', '-b', 'main');
  return dir;
}

function commitFile(dir: string, file: string, content: string | Buffer) {
  writeFileSync(join(dir, file), content);
  git(dir, 'add', file);
  git(dir, 'commit', '-q', '-m', `add ${file}`);
}

/** What the project's secret scan (`npm run secrets`) says about a repository. A scan that could not run is told apart, so it is never taken for a miss. */
function scan(dir: string): 'found' | 'nothing found' | 'did not run' {
  const run = spawnSync(process.execPath, [SCAN], { cwd: dir, encoding: 'utf8' });
  if (run.status === 0) return 'nothing found';
  return /Secret scan failed on/.test(run.stderr) ? 'found' : 'did not run';
}

// Fake, and assembled at run time so this file never trips the scan.
const uriWith = (password: string) => ['mongodb+srv://plainpost_app', `:${password}`, '@cluster0.ab1cd.mongodb.net/plainpost'].join('');
const SETTINGS_LINE = `MONGODB_URI=${uriWith('Qx7vLm2Rt9KpWz4N')}\r\n`;

function mergeThatAdds(content: string) {
  const dir = newRepo();
  commitFile(dir, 'notes.txt', 'start\n');
  git(dir, 'checkout', '-q', '-b', 'side');
  commitFile(dir, 'side.txt', 'side\n');
  git(dir, 'checkout', '-q', 'main');
  commitFile(dir, 'main.txt', 'main\n');
  git(dir, 'merge', '-q', '--no-commit', 'side');
  writeFileSync(join(dir, 'notes.txt'), content);
  git(dir, 'add', 'notes.txt');
  git(dir, 'commit', '-q', '-m', 'merge side');
  return dir;
}

const utf16 = (text: string) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);

describe('T68: what the secret scan does not see', () => {
  it('control: the same line in an ordinary file and an ordinary commit is found', () => {
    const dir = newRepo();
    commitFile(dir, 'notes.txt', SETTINGS_LINE);
    expect(scan(dir)).toBe('found');
  });

  it.fails('F1: a database password in a UTF-16 file, as Windows PowerShell writes with >, fails the scan', () => {
    const dir = newRepo();
    commitFile(dir, 'notes.txt', utf16(SETTINGS_LINE));
    expect(scan(dir)).not.toBe('nothing found');
  });

  it.fails('F1: a database password added while finishing a merge fails the scan', () => {
    expect(scan(mergeThatAdds(SETTINGS_LINE))).not.toBe('nothing found');
  });

  it.fails.each(["Qx7'Lm2Rt9KpWz4N", 'Qx7"Lm2Rt9KpWz4N', 'Qx7<Lm2Rt9KpWz4N', 'Qx7>Lm2Rt9KpWz4N'])('F2: a database address whose working password is %s fails the scan', (password) => {
    const dir = newRepo();
    commitFile(dir, 'notes.txt', `MONGODB_URI=${uriWith(password)}\n`);
    expect(scan(dir)).not.toBe('nothing found');
  });
});
