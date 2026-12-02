import { describe, expect, it } from 'vitest';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateDecision, tryValidateDecision, DecisionValidationError } from '../src/core/decision.js';

const valid = {
  title: 'Use SQLite for index',
  status: 'accepted',
  owner: 'sentry',
  date: '2026-12-02',
  alternatives: ['Postgres', 'JSON file'],
  links: [
    { type: 'issue', url: 'https://example.com/issues/1', label: 'tracking' },
    'https://example.com/docs/adr',
  ],
  body: 'We chose SQLite for local-first.',
};

describe('validateDecision', () => {
  it('accepts a valid decision', () => {
    const d = validateDecision(valid);
    expect(d.title).toBe('Use SQLite for index');
    expect(d.status).toBe('accepted');
    expect(d.alternatives).toHaveLength(2);
    expect(d.links).toHaveLength(2);
    expect(d.links[1]).toEqual({ type: 'other', url: 'https://example.com/docs/adr' });
  });

  it('rejects non-object input', () => {
    expect(() => validateDecision('nope')).toThrow(DecisionValidationError);
  });

  it('reports multiple issues', () => {
    const r = tryValidateDecision({ title: '', status: 'bogus', owner: '', date: 'not-a-date' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('rejects bad link entries', () => {
    const r = tryValidateDecision({ ...valid, links: [{ url: '' }, { type: 'weird', url: 'x' }, 42] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects bad alternatives', () => {
    const r = tryValidateDecision({ ...valid, alternatives: ['ok', 5] });
    expect(r.ok).toBe(false);
  });
});

describe('addDecision collision handling', () => {
  it('fails when file exists without force/backup', async () => {
    const { addDecision } = await import('../src/core/store.js');
    const dir = mkdtempSync(join(tmpdir(), 'dd-'));
    const input = { title: 'Same', status: 'proposed' as const, owner: 'a', date: '2026-01-01', alternatives: [], links: [], body: '' };
    addDecision(dir, input);
    expect(() => addDecision(dir, input)).toThrow(/already exists/);
  });
  it('backs up existing file with backup option', async () => {
    const { addDecision } = await import('../src/core/store.js');
    const dir = mkdtempSync(join(tmpdir(), 'dd-'));
    const input = { title: 'Same', status: 'proposed' as const, owner: 'a', date: '2026-01-01', alternatives: [], links: [], body: '' };
    addDecision(dir, input);
    addDecision(dir, { ...input, body: 'new' }, { backup: true });
    expect(existsSync(join(dir, '2026-01-01-same.md.bak'))).toBe(true);
    expect(readFileSync(join(dir, '2026-01-01-same.md'), 'utf8')).toContain('new');
  });
  it('overwrites with force', async () => {
    const { addDecision } = await import('../src/core/store.js');
    const dir = mkdtempSync(join(tmpdir(), 'dd-'));
    const input = { title: 'Same', status: 'proposed' as const, owner: 'a', date: '2026-01-01', alternatives: [], links: [], body: '' };
    addDecision(dir, input);
    addDecision(dir, { ...input, body: 'new' }, { force: true });
    expect(existsSync(join(dir, '2026-01-01-same.md.bak'))).toBe(false);
    expect(readFileSync(join(dir, '2026-01-01-same.md'), 'utf8')).toContain('new');
  });
});
