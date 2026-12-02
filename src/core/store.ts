import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parseDecisionMarkdown, decisionToMarkdown } from './markdown.js';
import type { Decision } from './types.js';

export function decisionsDir(dir?: string): string {
  return dir ?? process.env.DECISIONDECK_DIR ?? 'decisions';
}

export function loadDecisions(dir?: string): Decision[] {
  const d = decisionsDir(dir);
  if (!existsSync(d)) return [];
  const files = readdirSync(d).filter((f) => f.endsWith('.md')).sort();
  const out: Decision[] = [];
  for (const f of files) {
    const p = join(d, f);
    try {
      out.push(parseDecisionMarkdown(readFileSync(p, 'utf8'), p));
    } catch {
      // skip unparseable files; lint will surface them
    }
  }
  return out;
}

export function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'decision';
}

export function addDecision(dir: string | undefined, input: {
  title: string; status: Decision['status']; owner: string; date: string;
  alternatives: string[]; links: Decision['links']; body: string;
}, options?: { force?: boolean; backup?: boolean }): Decision {
  const d = decisionsDir(dir);
  mkdirSync(d, { recursive: true });
  const file = `${input.date}-${slugify(input.title)}.md`;
  const p = join(d, file);
  if (existsSync(p)) {
    if (options?.backup) {
      const bak = `${p}.bak`;
      renameSync(p, bak);
    } else if (!options?.force) {
      throw new Error(`Decision file already exists: ${p} (use --force to overwrite or --backup to keep a .bak copy)`);
    }
  }
  const decision: Decision = { ...input, path: p };
  writeFileSync(p, decisionToMarkdown(decision));
  return decision;
}

export function findDecision(decisions: Decision[], query: string): Decision | undefined {
  const q = query.toLowerCase();
  return decisions.find((d) => d.path && basename(d.path).toLowerCase() === q)
    ?? decisions.find((d) => d.title.toLowerCase() === q)
    ?? decisions.find((d) => d.title.toLowerCase().includes(q));
}
