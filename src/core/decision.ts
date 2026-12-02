import {
  DECISION_STATUSES,
  EVIDENCE_TYPES,
  EVIDENCE_STATES,
  type Decision,
  type DecisionStatus,
  type EvidenceLink,
  type EvidenceLinkState,
} from './types.js';

export class DecisionValidationError extends Error {
  constructor(
    message: string,
    public readonly issues: string[] = [message],
  ) {
    super(message);
    this.name = 'DecisionValidationError';
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseLink(raw: unknown, idx: number, issues: string[]): EvidenceLink | null {
  if (typeof raw === 'string') {
    if (!raw.trim()) {
      issues.push(`links[${idx}]: empty link`);
      return null;
    }
    return { type: 'other', url: raw.trim() };
  }
  if (!isRecord(raw)) {
    issues.push(`links[${idx}]: must be a string or an object`);
    return null;
  }
  const url = raw.url;
  if (typeof url !== 'string' || !url.trim()) {
    issues.push(`links[${idx}]: missing url`);
    return null;
  }
  const type = raw.type === undefined ? 'other' : raw.type;
  if (typeof type !== 'string' || !EVIDENCE_TYPES.includes(type as EvidenceLink['type'])) {
    issues.push(`links[${idx}]: unknown type "${String(raw.type)}"`);
    return null;
  }
  const link: EvidenceLink = { type: type as EvidenceLink['type'], url: url.trim() };
  if (raw.label !== undefined) {
    if (typeof raw.label !== 'string') {
      issues.push(`links[${idx}]: label must be a string`);
      return null;
    }
    link.label = raw.label;
  }
  if (raw.state !== undefined) {
    if (typeof raw.state !== 'string' || !EVIDENCE_STATES.includes(raw.state as EvidenceLinkState)) {
      issues.push(`links[${idx}]: unknown state "${String(raw.state)}"`);
      return null;
    }
    link.state = raw.state as EvidenceLinkState;
  }
  return link;
}

export function validateDecision(raw: unknown): Decision {
  const issues: string[] = [];
  if (!isRecord(raw)) {
    throw new DecisionValidationError('decision must be an object', ['decision must be an object']);
  }

  const title = raw.title;
  if (typeof title !== 'string' || !title.trim()) issues.push('title: required non-empty string');

  const status = raw.status;
  if (typeof status !== 'string' || !DECISION_STATUSES.includes(status as DecisionStatus)) {
    issues.push(`status: must be one of ${DECISION_STATUSES.join(', ')}`);
  }

  const owner = raw.owner;
  if (typeof owner !== 'string' || !owner.trim()) issues.push('owner: required non-empty string');

  const date = raw.date;
  if (typeof date !== 'string' || !DATE_RE.test(date) || Number.isNaN(Date.parse(date))) {
    issues.push('date: required YYYY-MM-DD string');
  }

  let alternatives: string[] = [];
  if (raw.alternatives !== undefined) {
    if (!Array.isArray(raw.alternatives) || raw.alternatives.some((a) => typeof a !== 'string')) {
      issues.push('alternatives: must be an array of strings');
    } else {
      alternatives = raw.alternatives.map((a) => a.trim()).filter(Boolean);
    }
  }

  let links: EvidenceLink[] = [];
  if (raw.links !== undefined) {
    if (!Array.isArray(raw.links)) {
      issues.push('links: must be an array');
    } else {
      const parsed: EvidenceLink[] = [];
      raw.links.forEach((l, i) => {
        const p = parseLink(l, i, issues);
        if (p) parsed.push(p);
      });
      links = parsed;
    }
  }

  const body = raw.body;
  if (body !== undefined && typeof body !== 'string') issues.push('body: must be a string');

  if (issues.length > 0) {
    throw new DecisionValidationError(`invalid decision: ${issues.join('; ')}`, issues);
  }

  const decision: Decision = {
    title: (title as string).trim(),
    status: status as DecisionStatus,
    owner: (owner as string).trim(),
    date: date as string,
    alternatives,
    links,
    body: typeof body === 'string' ? body : '',
  };
  if (typeof raw.path === 'string') decision.path = raw.path;
  return decision;
}

export function tryValidateDecision(raw: unknown): { ok: true; decision: Decision } | { ok: false; issues: string[] } {
  try {
    return { ok: true, decision: validateDecision(raw) };
  } catch (err) {
    if (err instanceof DecisionValidationError) return { ok: false, issues: err.issues };
    throw err;
  }
}
