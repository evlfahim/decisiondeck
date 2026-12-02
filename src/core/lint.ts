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

const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const LOCAL_PATH_RE = /^[\w.\-\/\\]+$/;

function isLocalPath(url: string): boolean {
  if (SCHEME_RE.test(url)) return false;
  return LOCAL_PATH_RE.test(url);
}

function checkLink(link: EvidenceLink, baseDir: string): string | null {
  const url = link.url.trim();
  if (!url) return 'empty url';
  if (url.startsWith('file://')) {
    try {
      const u = new URL(url);
      const p = decodeURIComponent(u.pathname);
      if (!existsSync(resolve(baseDir, p))) return `local file not found: ${p}`;
      return null;
    } catch {
      return `invalid file url: ${url}`;
    }
  }
  if (isLocalPath(url)) {
    const resolved = resolve(baseDir, url);
    if (!existsSync(resolved)) return `local path not found: ${url}`;
    return null;
  }
  if (SCHEME_RE.test(url)) {
    if (/[\s,]/.test(url)) return `invalid url (contains whitespace/comma): ${url}`;
    try {
      const u = new URL(url);
      if (u.protocol === 'mailto:') {
        if (!u.pathname && !u.host) return `invalid mailto url: ${url}`;
        return null;
      }
      if (!u.hostname) return `invalid url (missing host): ${url}`;
      return null;
    } catch {
      return `invalid url syntax: ${url}`;
    }
  }
  return `unrecognized url: ${url}`;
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
