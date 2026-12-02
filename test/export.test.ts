import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decisionsToAdr, decisionsToJson, exportDecisions } from '../src/core/export.js';
import type { Decision } from '../src/core/types.js';

const sample: Decision = {
  title: 'Use SQLite', status: 'accepted', owner: 'sentry', date: '2026-01-01',
  alternatives: ['Postgres'], links: [{ type: 'issue', url: 'https://example.com/1', state: 'open' }],
  body: 'Context here', path: '/tmp/x.md',
};

describe('export', () => {
  it('renders ADR markdown', () => {
    const adr = decisionsToAdr([sample]);
    expect(adr).toContain('# ADR-0001: Use SQLite');
    expect(adr).toContain('**Status:** accepted');
    expect(adr).toContain('- Postgres');
    expect(adr).toContain('[issue](https://example.com/1) [open]');
  });
  it('renders JSON', () => {
    const parsed = JSON.parse(decisionsToJson([sample]));
    expect(parsed[0].title).toBe('Use SQLite');
    expect(parsed[0].links[0].state).toBe('open');
  });
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'dd-export-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  it('exportDecisions reads from dir', () => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'a.md'), `---\ntitle: T\nstatus: proposed\nowner: o\ndate: 2026-01-01\nalternatives: []\nlinks: []\n---\nbody\n`);
    const text = exportDecisions('adr', dir);
    expect(text).toContain('# ADR-0001: T');
  });
});
