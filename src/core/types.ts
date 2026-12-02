export type DecisionStatus = 'proposed' | 'accepted' | 'deprecated' | 'superseded';

export type EvidenceLinkState = 'open' | 'closed' | 'unknown';

export interface EvidenceLink {
  type: 'code' | 'issue' | 'pr' | 'doc' | 'other';
  url: string;
  label?: string;
  state?: EvidenceLinkState;
}

export interface Decision {
  title: string;
  status: DecisionStatus;
  owner: string;
  date: string; // ISO date YYYY-MM-DD
  alternatives: string[];
  links: EvidenceLink[];
  body: string;
  path?: string; // source markdown path (set by loader)
}

export const DECISION_STATUSES: readonly DecisionStatus[] = [
  'proposed',
  'accepted',
  'deprecated',
  'superseded',
];

export const EVIDENCE_TYPES: readonly EvidenceLink['type'][] = ['code', 'issue', 'pr', 'doc', 'other'];

export const EVIDENCE_STATES: readonly EvidenceLinkState[] = ['open', 'closed', 'unknown'];
