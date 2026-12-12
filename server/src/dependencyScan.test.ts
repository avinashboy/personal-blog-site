// The dependency scan (`npm run audit`) run over a scratch project outside the repo: moderate fails in production dependencies, dev ones fail at high.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const AUDIT: string = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts.audit;
// micromatch 4.0.5 has only a moderate advisory. shortcut: relies on the registry's rating, swap the package if it is re-rated.
const MODERATE = { name: 'micromatch', version: '4.0.5' };
const HIGH = { name: 'nanoid', version: '3.1.30' };
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Writes a one-package project (as a production or dev dependency) and runs the project's audit command in it. */
function auditWith(pkg: { name: string; version: string }, kind: 'dependencies' | 'devDependencies', env: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'plainpost-audit-'));
  dirs.push(dir);
  const deps = { [pkg.name]: pkg.version };
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'scratch', version: '1.0.0', private: true, [kind]: deps }));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({
    name: 'scratch', version: '1.0.0', lockfileVersion: 3, requires: true,
    packages: {
      '': { name: 'scratch', version: '1.0.0', [kind]: deps },
      [`node_modules/${pkg.name}`]: { version: pkg.version, ...(kind === 'devDependencies' ? { dev: true } : {}) },
    },
  }));
  return spawnSync(AUDIT, { cwd: dir, shell: true, encoding: 'utf8', env: { ...process.env, ...env } }).status;
}

describe('the dependency scan', () => {
  it('fails on a moderate advisory in a production dependency', () => {
    expect(auditWith(MODERATE, 'dependencies')).not.toBe(0);
  }, 60_000);

  it('lets a moderate advisory in a dev-only dependency pass (dev ones fail at high)', () => {
    expect(auditWith(MODERATE, 'devDependencies')).toBe(0);
  }, 60_000);

  it('fails on a high advisory in a dev-only dependency', () => {
    expect(auditWith(HIGH, 'devDependencies')).not.toBe(0);
  }, 60_000);

  it('fails when the registry cannot be reached', () => {
    expect(auditWith(MODERATE, 'dependencies', { npm_config_registry: 'http://127.0.0.1:9/', npm_config_fetch_retries: '0' })).not.toBe(0);
  }, 60_000);
});

describe('the scheduled dependency scan', () => {
  const workflow = () => readFileSync(join(ROOT, '.github', 'workflows', 'audit.yml'), 'utf8');

  it('runs npm ci and npm run audit on every push and once a day, with no secret', () => {
    const text = workflow();
    expect(text).toMatch(/^on:\s*\n(\s+.*\n)*?\s+push:/m);
    expect(text).toMatch(/schedule:\s*\n\s+- cron: '\d+ \d+ \* \* \*'/);
    expect(text).toMatch(/run: npm ci\n/);
    expect(text).toMatch(/run: npm run audit\n/);
    expect(text).not.toMatch(/secrets\.|continue-on-error/);
  });
});
