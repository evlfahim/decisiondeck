import type { Decision } from './types.js';

export interface StaleFlag { decision: Decision; reasons: string[]; ageDays: number; }

export function ageDays(d: Decision, now = new Date()): number {
  const t = Date.parse(d.date);
  if (Number.isNaN(t)) return 0;
  return Math.floor((now.getTime() - t) / 86400000);
}

export function isStale(d: Decision, opts: { maxAgeDays?: number; now?: Date } = {}): StaleFlag {
  const maxAge = opts.maxAgeDays ?? 180;
  const now = opts.now ?? new Date();
  const age = ageDays(d, now);
  const reasons: string[] = [];
  if (age > maxAge) reasons.push(`age ${age}d > ${maxAge}d`);
  if (d.status === 'proposed' && age > 30) reasons.push(`proposed for ${age}d`);
  return { decision: d, reasons, ageDays: age };
}

export function staleDecisions(decisions: Decision[], opts: { maxAgeDays?: number; now?: Date } = {}): StaleFlag[] {
  return decisions.map((d) => isStale(d, opts)).filter((f) => f.reasons.length > 0);
}
