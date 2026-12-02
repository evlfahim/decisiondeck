import { describe, expect, it } from 'vitest';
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
