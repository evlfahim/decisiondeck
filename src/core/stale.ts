import type { Decision } from './types.js';

export interface StaleFlag { decision: Decision; reasons: string[]; ageDays: number; }

export interface StaleOptions {
  maxAgeDays?: number;
  proposedMaxAgeDays?: number;
  now?: Date;
}

export function ageDays(d: Decision, now = new Date()): number {
  const t = Date.parse(d.date);
  if (Number.isNaN(t)) return 0;
  return Math.floor((now.getTime() - t) / 86400000);
}

export function isStale(d: Decision, opts: StaleOptions = {}): StaleFlag {
  const maxAge = opts.maxAgeDays ?? 180;
  const proposedMax = opts.proposedMaxAgeDays ?? 30;
  const now = opts.now ?? new Date();
  const age = ageDays(d, now);
  const reasons: string[] = [];
  if (age > maxAge) reasons.push(`age ${age}d > ${maxAge}d`);
  if (d.status === 'proposed' && age > proposedMax) reasons.push(`proposed for ${age}d`);
  if (d.links.length === 0) reasons.push('missing evidence');
  const openIssues = d.links.filter((l) => l.type === 'issue' && (l.state ?? 'unknown') === 'open');
  if (openIssues.length > 0) reasons.push(`${openIssues.length} open linked issue(s)`);
  return { decision: d, reasons, ageDays: age };
}

export function staleDecisions(decisions: Decision[], opts: StaleOptions = {}): StaleFlag[] {
  return decisions.map((d) => isStale(d, opts)).filter((f) => f.reasons.length > 0);
}
