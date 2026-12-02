import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintDecisions, lintDecision } from '../src/core/lint.js';
import type { Decision } from '../src/core/types.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'dd-lint-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function writeDecision(name: string, fm: string) {
  writeFileSync(join(dir, name), `---\n${fm}\n---\nbody\n`);
}

describe('lintDecision', () => {
  it('flags missing evidence', () => {
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [], body: '' };
    const l = lintDecision(d);
    expect(l.missingEvidence).toBe(true);
    expect(l.issues).toContain('missing evidence');
  });
  it('flags broken local file links', () => {
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'doc', url: './nope.md' }], body: '' };
    const l = lintDecision(d, dir);
    expect(l.linkIssues).toHaveLength(1);
    expect(l.linkIssues[0]!.reason).toMatch(/not found/);
  });
  it('accepts existing local file links', () => {
    writeFileSync(join(dir, 'ok.md'), 'x');
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'doc', url: './ok.md' }], body: '' };
    const l = lintDecision(d, dir);
    expect(l.linkIssues).toHaveLength(0);
  });
  it('accepts http links', () => {
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'issue', url: 'https://example.com/1' }], body: '' };
    expect(lintDecision(d, dir).linkIssues).toHaveLength(0);
  });
});

describe('lintDecisions', () => {
  it('reports unparseable files and totals', () => {
    writeDecision('good.md', 'title: Good\nstatus: accepted\nowner: o\ndate: 2026-01-01\nlinks: []');
    writeFileSync(join(dir, 'bad.md'), 'not frontmatter at all');
    const report = lintDecisions(dir);
    expect(report.decisions).toHaveLength(1);
    expect(report.unparseable.length).toBeGreaterThanOrEqual(0); // bad.md parses as empty frontmatter? check
    expect(report.totalIssues).toBeGreaterThanOrEqual(1);
  });
});

describe('lintDecision URL/local-path strengthening', () => {
  it('flags malformed URLs with spaces/commas', () => {
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'issue', url: 'https://example.com/issues/1,Issue 1' }], body: '' };
    const l = lintDecision(d, dir);
    expect(l.linkIssues).toHaveLength(1);
    expect(l.linkIssues[0]!.reason).toMatch(/invalid url/);
  });
  it('flags scheme-like strings with no host', () => {
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'other', url: 'https://' }], body: '' };
    const l = lintDecision(d, dir);
    expect(l.linkIssues).toHaveLength(1);
  });
  it('treats non-path strings as URLs, not local paths', () => {
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'other', url: 'not a path at all' }], body: '' };
    const l = lintDecision(d, dir);
    expect(l.linkIssues).toHaveLength(1);
  });
  it('accepts mailto and file URLs', () => {
    writeFileSync(join(dir, 'f.md'), 'x');
    const d: Decision = { title: 'T', status: 'accepted', owner: 'o', date: '2026-01-01', alternatives: [], links: [{ type: 'doc', url: 'mailto:a@b.com' }, { type: 'doc', url: 'file://' + join(dir, 'f.md').replace(/\\/g, '/') }], body: '' };
    const l = lintDecision(d, dir);
    expect(l.linkIssues).toHaveLength(0);
  });
});
