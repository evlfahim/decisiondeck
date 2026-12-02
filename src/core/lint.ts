import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { parseDecisionMarkdown } from './markdown.js';
import { decisionsDir } from './store.js';
import type { Decision, EvidenceLink } from './types.js';

export interface LinkIssue {
  link: EvidenceLink;
  reason: string;
}

export interface DecisionLint {
  path: string;
  title?: string;
  issues: string[];
  linkIssues: LinkIssue[];
  missingEvidence: boolean;
}

export interface LintReport {
  decisions: DecisionLint[];
  unparseable: { path: string; error: string }[];
  totalIssues: number;
}

const URL_RE = /^(https?|mailto|file):\/\/|^[a-z][a-z0-9+.-]*:/i;

function isLocalPath(url: string): boolean {
  return !/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('file:');
}

function checkLink(link: EvidenceLink, baseDir: string): string | null {
  const url = link.url.trim();
  if (!url) return 'empty url';
  if (url.startsWith('file://')) {
    const p = url.replace(/^file:\/\//, '');
    if (!existsSync(resolve(baseDir, p))) return `local file not found: ${p}`;
    return null;
  }
  if (isLocalPath(url)) {
    const p = url.startsWith('./') || url.startsWith('../') ? url : url;
    const resolved = resolve(baseDir, p);
    if (!existsSync(resolved)) return `local path not found: ${url}`;
    return null;
  }
  if (!URL_RE.test(url)) return `unrecognized url scheme: ${url}`;
  return null;
}

export function lintDecision(decision: Decision, baseDir?: string): DecisionLint {
  const issues: string[] = [];
  const linkIssues: LinkIssue[] = [];
  const base = baseDir ?? (decision.path ? dirname(decision.path) : process.cwd());
  for (const link of decision.links) {
    const reason = checkLink(link, base);
    if (reason) linkIssues.push({ link, reason });
  }
  const missingEvidence = decision.links.length === 0;
  if (missingEvidence) issues.push('missing evidence');
  return { path: decision.path ?? '', title: decision.title, issues, linkIssues, missingEvidence };
}

export function lintDecisions(dir?: string): LintReport {
  const d = decisionsDir(dir);
  const report: LintReport = { decisions: [], unparseable: [], totalIssues: 0 };
  if (!existsSync(d)) return report;
  const files = readdirSync(d).filter((f) => f.endsWith('.md')).sort();
  for (const f of files) {
    const p = join(d, f);
    try {
      const decision = parseDecisionMarkdown(readFileSync(p, 'utf8'), p);
      const lint = lintDecision(decision, dirname(p));
      report.decisions.push(lint);
    } catch (err) {
      report.unparseable.push({ path: p, error: err instanceof Error ? err.message : String(err) });
    }
  }
  report.totalIssues = report.decisions.reduce((n, l) => n + l.issues.length + l.linkIssues.length, 0) + report.unparseable.length;
  return report;
}
