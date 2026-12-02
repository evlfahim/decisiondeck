import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CLI = new URL('../dist/cli.js', import.meta.url).pathname;

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'dd-e2e-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function run(args: string[]) {
  const r = spawnSync('node', [CLI, ...args], { env: { ...process.env, DECISIONDECK_DIR: dir }, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function add(title: string, owner: string, extra: string[] = []) {
  const r = run(['add', '--title', title, '--owner', owner, ...extra]);
  expect(r.code).toBe(0);
  return r;
}

describe('CLI end-to-end', { timeout: 30000 }, () => {
  it('add then list shows the decision', () => {
    add('Use SQLite', 'alice', ['--status', 'accepted', '--date', '2026-01-01']);
    const r = run(['list']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('Use SQLite');
    expect(r.out).toContain('alice');
  });

  it('show prints details', () => {
    add('Pick Postgres', 'bob', ['--date', '2026-01-01', '--alternatives', 'MySQL,SQLite']);
    const r = run(['show', 'Pick Postgres']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('# Pick Postgres');
    expect(r.out).toContain('MySQL');
  });

  it('stale flags old decisions and missing evidence', () => {
    add('Old decision', 'alice', ['--date', '2020-01-01']);
    const r = run(['stale']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('Old decision');
    expect(r.out).toMatch(/age|missing evidence/);
  });

  it('lint reports missing evidence and broken local links', () => {
    add('No evidence', 'alice', ['--date', '2026-01-01']);
    add('Broken link', 'bob', ['--date', '2026-01-01', '--link', 'doc:./nope.md']);
    const r = run(['lint']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('missing evidence');
    expect(r.out).toContain('local path not found');
  });

  it('export json produces parseable JSON', () => {
    add('Export me', 'alice', ['--date', '2026-01-01']);
    const r = run(['export', '--format', 'json']);
    expect(r.code).toBe(0);
    const parsed = JSON.parse(r.out);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0].title).toBe('Export me');
  });

  it('export adr produces ADR-compatible markdown', () => {
    add('ADR me', 'alice', ['--date', '2026-01-01']);
    const r = run(['export', '--format', 'adr']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('# ADR-');
    expect(r.out).toContain('ADR me');
  });

  it('index builds a SQLite index', () => {
    add('Index me', 'alice', ['--date', '2026-01-01']);
    const r = run(['index']);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/Indexed 1 decision/);
  });

  it('stale excludes fresh decisions with closed evidence', () => {
    add('Fresh', 'alice', ['--date', new Date().toISOString().slice(0, 10), '--link', 'issue:https://example.com/1|closed']);
    const r = run(['stale']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('No stale decisions');
  });
});
