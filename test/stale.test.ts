import { describe, it, expect } from 'vitest';
import { isStale, staleDecisions, ageDays } from '../src/core/stale.js';
import type { Decision } from '../src/core/types.js';

const base: Decision = {
  title: 'T', status: 'accepted', owner: 'alice', date: '2026-01-01',
  alternatives: [], links: [{ type: 'issue', url: 'https://example.com/1', state: 'closed' }], body: '',
};

describe('staleness rules', () => {
  it('flags age over max', () => {
    const f = isStale(base, { now: new Date('2026-12-01'), maxAgeDays: 180 });
    expect(f.reasons.some((r) => r.startsWith('age '))).toBe(true);
  });
  it('flags missing evidence', () => {
    const f = isStale({ ...base, links: [] }, { now: new Date('2026-01-02') });
    expect(f.reasons).toContain('missing evidence');
  });
  it('flags open linked issues', () => {
    const f = isStale({ ...base, links: [{ type: 'issue', url: 'u', state: 'open' }] }, { now: new Date('2026-01-02') });
    expect(f.reasons.some((r) => r.includes('open linked issue'))).toBe(true);
  });
  it('flags proposed too long', () => {
    const f = isStale({ ...base, status: 'proposed' }, { now: new Date('2026-03-01') });
    expect(f.reasons.some((r) => r.startsWith('proposed for'))).toBe(true);
  });
  it('clean decision has no reasons', () => {
    const f = isStale(base, { now: new Date('2026-01-05') });
    expect(f.reasons).toEqual([]);
  });
  it('ageDays computes days', () => {
    expect(ageDays(base, new Date('2026-01-11'))).toBe(10);
  });
  it('staleDecisions filters', () => {
    const out = staleDecisions([base, { ...base, title: 'ok', links: [{ type: 'doc', url: 'u' }], date: '2026-11-30' }], { now: new Date('2026-12-01') });
    expect(out.map((f) => f.decision.title)).toEqual(['T']);
  });
});
