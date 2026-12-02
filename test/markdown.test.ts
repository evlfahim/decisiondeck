import { describe, it, expect } from 'vitest';
import { parseMarkdown, parseDecisionMarkdown, decisionToMarkdown, serializeDecision } from '../src/core/markdown.js';
import type { Decision } from '../src/core/types.js';

const sample: Decision = {
  title: 'Use SQLite for index',
  status: 'accepted',
  owner: 'alice',
  date: '2026-12-01',
  alternatives: ['Postgres', 'JSON file'],
  links: [
    { type: 'issue', url: 'https://example.com/issues/1', label: 'discussion' },
    { type: 'code', url: 'https://example.com/repo/src/index.ts' },
  ],
  body: 'We need a local index.\n\nKeep it simple.',
};

describe('parseMarkdown', () => {
  it('parses frontmatter and body', () => {
    const md = '---\ntitle: Hello\nstatus: proposed\n---\nBody text\n';
    const { frontmatter, body } = parseMarkdown(md);
    expect(frontmatter.title).toBe('Hello');
    expect(body).toBe('Body text\n');
  });

  it('returns empty frontmatter when no frontmatter', () => {
    const { frontmatter, body } = parseMarkdown('just a body');
    expect(frontmatter).toEqual({});
    expect(body).toBe('just a body');
  });
});

describe('decisionToMarkdown / parseDecisionMarkdown round-trip', () => {
  it('round-trips a decision', () => {
    const md = decisionToMarkdown(sample);
    const parsed = parseDecisionMarkdown(md);
    expect(parsed.title).toBe(sample.title);
    expect(parsed.status).toBe(sample.status);
    expect(parsed.owner).toBe(sample.owner);
    expect(parsed.date).toBe(sample.date);
    expect(parsed.alternatives).toEqual(sample.alternatives);
    expect(parsed.links).toEqual(sample.links);
    expect(parsed.body.trim()).toBe(sample.body.trim());
  });

  it('sets path when provided', () => {
    const md = decisionToMarkdown(sample);
    const parsed = parseDecisionMarkdown(md, 'decisions/001.md');
    expect(parsed.path).toBe('decisions/001.md');
  });

  it('serializeDecision matches decisionToMarkdown', () => {
    expect(serializeDecision(sample)).toBe(decisionToMarkdown(sample));
  });
});
