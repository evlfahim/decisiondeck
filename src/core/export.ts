import { writeFileSync } from 'node:fs';
import { loadDecisions } from './store.js';
import type { Decision } from './types.js';

export function decisionToAdr(d: Decision, index?: number): string {
  const num = index !== undefined ? `ADR-${String(index + 1).padStart(4, '0')}` : 'ADR';
  const lines: string[] = [];
  lines.push(`# ${num}: ${d.title}`);
  lines.push('');
  lines.push(`- **Status:** ${d.status}`);
  lines.push(`- **Date:** ${d.date}`);
  lines.push(`- **Owner:** ${d.owner}`);
  lines.push('');
  lines.push('## Context');
  lines.push('');
  lines.push(d.body.trim() || '(no context recorded)');
  lines.push('');
  lines.push('## Decision');
  lines.push('');
  lines.push(d.title);
  lines.push('');
  if (d.alternatives.length) {
    lines.push('## Alternatives considered');
    lines.push('');
    for (const a of d.alternatives) lines.push(`- ${a}`);
    lines.push('');
  }
  if (d.links.length) {
    lines.push('## Evidence');
    lines.push('');
    for (const l of d.links) {
      const label = l.label ? ` (${l.label})` : '';
      const state = l.state ? ` [${l.state}]` : '';
      lines.push(`- [${l.type}](${l.url})${label}${state}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function decisionsToAdr(decisions: Decision[]): string {
  return decisions.map((d, i) => decisionToAdr(d, i)).join('\n---\n\n');
}

export function decisionsToJson(decisions: Decision[]): string {
  const payload = decisions.map((d) => ({
    title: d.title,
    status: d.status,
    owner: d.owner,
    date: d.date,
    alternatives: d.alternatives,
    links: d.links,
    body: d.body,
    path: d.path,
  }));
  return JSON.stringify(payload, null, 2);
}

export function exportDecisions(format: 'adr' | 'json', dir?: string, out?: string): string {
  const decisions = loadDecisions(dir);
  const text = format === 'adr' ? decisionsToAdr(decisions) : decisionsToJson(decisions);
  if (out) writeFileSync(out, text + (format === 'json' ? '' : '\n'));
  return text;
}
