import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildIndex, queryIndex, indexDbPath } from '../src/core/index-db.js';
import { addDecision } from '../src/core/store.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'dd-idx-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('SQLite index', () => {
  it('builds and queries the index', () => {
    addDecision(dir, { title: 'Use SQLite', status: 'accepted', owner: 'alice', date: '2026-01-01', alternatives: ['Postgres'], links: [{ type: 'doc', url: 'https://example.com/a' }], body: 'why' });
    addDecision(dir, { title: 'Pick ORM', status: 'proposed', owner: 'bob', date: '2026-06-01', alternatives: [], links: [], body: '' });
    const { count, dbPath } = buildIndex(dir);
    expect(count).toBe(2);
    expect(dbPath).toBe(indexDbPath(dir));
    const all = queryIndex(dir);
    expect(all).toHaveLength(2);
    const alice = queryIndex(dir, { owner: 'alice' });
    expect(alice).toHaveLength(1);
    expect(alice[0]!.links[0]!.url).toBe('https://example.com/a');
    const search = queryIndex(dir, { search: 'sqlite' });
    expect(search).toHaveLength(1);
  });
});
