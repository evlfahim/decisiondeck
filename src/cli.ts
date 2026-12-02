#!/usr/bin/env node
import { addDecision, loadDecisions, findDecision, decisionsDir } from './core/store.js';
import { staleDecisions } from './core/stale.js';
import { buildIndex } from './core/index-db.js';
import { lintDecisions } from './core/lint.js';
import { exportDecisions } from './core/export.js';
import { validateDecision } from './core/decision.js';
import type { Decision } from './core/types.js';

const HELP = `DecisionDeck CLI

Usage:
  decisiondeck add --title T --owner O [--status S] [--date YYYY-MM-DD] [--alternatives a,b] [--link type:url[,label[,state]]]... [--body "..."] [--force|--backup]
  decisiondeck list [--status S] [--owner O]
  decisiondeck show <query>
  decisiondeck stale [--max-age-days N] [--proposed-max-age-days N]
  decisiondeck index
  decisiondeck lint
  decisiondeck export --format adr|json [--out file]
  decisiondeck --help

Env: DECISIONDECK_DIR (default: ./decisions)
`;

function parseArgs(argv: string[]): { cmd: string; flags: Record<string, string | string[]> } {
  const [cmd = '', ...rest] = argv;
  const flags: Record<string, string | string[]> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = rest[i + 1];
      if (next === undefined || next.startsWith('--')) {
        flags[key] = 'true';
      } else {
        const prev = flags[key];
        if (prev === undefined) flags[key] = next;
        else if (Array.isArray(prev)) prev.push(next);
        else flags[key] = [prev, next];
        i++;
      }
    }
  }
  return { cmd, flags };
}

function flagStr(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[v.length - 1];
  if (v === 'true') return undefined;
  return v;
}

function flagArr(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

function parseLinks(raw: string[]): Decision['links'] {
  const out: Decision['links'] = [];
  for (const item of raw) {
    const [type, url, label] = item.split(':').length >= 2 ? item.split(':') : ['other', item];
    // url may contain ':' (https://...), so split on first ':' only
    const idx = item.indexOf(':');
    if (idx === -1) { out.push({ type: 'other', url: item }); continue; }
    const t = item.slice(0, idx);
    const rest = item.slice(idx + 1);
    const sep = rest.includes('|') ? '|' : ',';
    const parts = rest.split(sep);
    const u = parts[0]!.trim();
    const l = parts[1]?.trim();
    const st = parts[2]?.trim();
    const link: Decision['links'][number] = { type: (['code','issue','pr','doc','other'].includes(t) ? t : 'other') as Decision['links'][number]['type'], url: u };
    if (l) link.label = l;
    if (st && ['open','closed','unknown'].includes(st)) link.state = st as 'open' | 'closed' | 'unknown';
    out.push(link);
  }
  return out;
}

function cmdAdd(flags: Record<string, string | string[]>): number {
  const title = flagStr(flags.title);
  const owner = flagStr(flags.owner);
  if (!title || !owner) { console.error('add: --title and --owner are required'); return 2; }
  const date = flagStr(flags.date) ?? new Date().toISOString().slice(0, 10);
  const status = (flagStr(flags.status) ?? 'proposed') as Decision['status'];
  const alternatives = flagArr(flags.alternatives).flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean);
  const links = parseLinks(flagArr(flags.link));
  const body = flagStr(flags.body) ?? '';
  const force = flags.force === 'true';
  const backup = flags.backup === 'true';
  try {
    const decision = addDecision(undefined, { title, status, owner, date, alternatives, links, body }, { force, backup });
    console.log(`Added ${decision.path}`);
    return 0;
  } catch (e) {
    console.error(`add: ${(e as Error).message}`);
    return 1;
  }
}

function cmdList(flags: Record<string, string | string[]>): number {
  let ds = loadDecisions();
  const status = flagStr(flags.status);
  const owner = flagStr(flags.owner);
  if (status) ds = ds.filter((d) => d.status === status);
  if (owner) ds = ds.filter((d) => d.owner === owner);
  if (ds.length === 0) { console.log('(no decisions)'); return 0; }
  for (const d of ds) {
    console.log(`${d.date}  [${d.status}]  ${d.title}  (owner: ${d.owner})`);
  }
  return 0;
}

function cmdShow(query: string | undefined): number {
  if (!query) { console.error('show: query required'); return 2; }
  const d = findDecision(loadDecisions(), query);
  if (!d) { console.error(`No decision matching "${query}"`); return 1; }
  console.log(`# ${d.title}`);
  console.log(`Status: ${d.status}  Owner: ${d.owner}  Date: ${d.date}`);
  if (d.alternatives.length) { console.log('\nAlternatives:'); d.alternatives.forEach((a) => console.log(`  - ${a}`)); }
  if (d.links.length) { console.log('\nEvidence:'); d.links.forEach((l) => console.log(`  [${l.type}] ${l.url}${l.label ? ` (${l.label})` : ''}`)); }
  if (d.body.trim()) { console.log(`\n${d.body.trim()}`); }
  return 0;
}

function cmdStale(flags: Record<string, string | string[]>): number {
  const maxAge = Number(flagStr(flags['max-age-days']) ?? '180');
  const proposedMax = flagStr(flags['proposed-max-age-days']);
  const flags2 = staleDecisions(loadDecisions(), { maxAgeDays: maxAge, ...(proposedMax ? { proposedMaxAgeDays: Number(proposedMax) } : {}) });
  if (flags2.length === 0) { console.log('No stale decisions.'); return 0; }
  for (const f of flags2) {
    console.log(`STALE  ${f.decision.date}  ${f.decision.title}  (${f.reasons.join('; ')})`);
  }
  return 0;
}

function cmdLint(): number {
  const report = lintDecisions();
  for (const u of report.unparseable) {
    console.log(`UNPARSEABLE  ${u.path}  (${u.error})`);
  }
  for (const l of report.decisions) {
    for (const issue of l.issues) console.log(`LINT  ${l.path}  ${issue}`);
    for (const li of l.linkIssues) console.log(`LINK  ${l.path}  [${li.link.type}] ${li.link.url}  (${li.reason})`);
  }
  if (report.totalIssues === 0) { console.log('No lint issues.'); return 0; }
  console.log(`\n${report.totalIssues} issue(s) across ${report.decisions.length} decision(s).`);
  return 0;
}

function cmdExport(flags: Record<string, string | string[]>): number {
  const format = (flagStr(flags.format) ?? 'adr') as 'adr' | 'json';
  if (format !== 'adr' && format !== 'json') { console.error('export: --format must be adr or json'); return 2; }
  const out = flagStr(flags.out);
  const text = exportDecisions(format, undefined, out);
  if (out) console.log(`Exported ${format} to ${out}`);
  else process.stdout.write(text + (format === 'json' ? '\n' : ''));
  return 0;
}

function cmdIndex(): number {
  const { count, dbPath } = buildIndex();
  console.log(`Indexed ${count} decision(s) into ${dbPath}`);
  return 0;
}

function main(): number {
  const argv = process.argv.slice(2);
  const { cmd, flags } = parseArgs(argv);
  const positional: string[] = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) { i++; continue; }
    positional.push(a);
  }
  if (cmd === '--help' || cmd === '-h' || cmd === 'help' || !cmd) { console.log(HELP); return 0; }
  switch (cmd) {
    case 'add': return cmdAdd(flags);
    case 'list': return cmdList(flags);
    case 'show': return cmdShow(positional[0]);
    case 'stale': return cmdStale(flags);
    case 'index': return cmdIndex();
    case 'lint': return cmdLint();
    case 'export': return cmdExport(flags);
    default: console.error(`Unknown command: ${cmd}\n\n${HELP}`); return 2;
  }
}

process.exit(main());
