import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { validateDecision } from './decision.js';
import type { Decision } from './types.js';

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export interface ParsedMarkdown {
  frontmatter: Record<string, unknown>;
  body: string;
}

export function parseMarkdown(content: string): ParsedMarkdown {
  const match = content.match(FRONTMATTER_RE);
  if (!match) {
    return { frontmatter: {}, body: content };
  }
  const raw = parseYaml(match[1]!);
  const frontmatter = raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  return { frontmatter, body: match[2]! };
}

export function decisionToMarkdown(decision: Decision): string {
  const fm: Record<string, unknown> = {
    title: decision.title,
    status: decision.status,
    owner: decision.owner,
    date: decision.date,
    alternatives: decision.alternatives,
    links: decision.links.map((l) => {
      const o: Record<string, unknown> = { type: l.type, url: l.url };
      if (l.label) o.label = l.label;
      if (l.state) o.state = l.state;
      return o;
    }),
  };
  const body = decision.body.trim();
  const yaml = stringifyYaml(fm).trimEnd();
  return `---\n${yaml}\n---\n${body ? body + '\n' : ''}`;
}

export function parseDecisionMarkdown(content: string, path?: string): Decision {
  const { frontmatter, body } = parseMarkdown(content);
  const decision = validateDecision({ ...frontmatter, body });
  if (path !== undefined) decision.path = path;
  return decision;
}

export function serializeDecision(decision: Decision): string {
  return decisionToMarkdown(decision);
}
