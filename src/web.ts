#!/usr/bin/env node
import { createServer } from 'node:http';
import { loadDecisions } from './core/store.js';
import { staleDecisions } from './core/stale.js';
import { lintDecisions } from './core/lint.js';

const PORT = Number(process.env.PORT ?? '4173');

function page(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>DecisionDeck</title>
<style>
  :root { color-scheme: light dark; }
  body { font-family: ui-sans-serif, system-ui, sans-serif; max-width: 960px; margin: 0 auto; padding: 2rem 1rem; line-height: 1.5; }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
  h1 { font-size: 1.6rem; margin: 0; }
  .controls { display: flex; gap: .5rem; margin: 1rem 0; flex-wrap: wrap; }
  input[type=search] { flex: 1; min-width: 200px; padding: .5rem .75rem; font-size: 1rem; border-radius: .5rem; border: 1px solid #8884; background: transparent; color: inherit; }
  select, button { padding: .5rem .75rem; border-radius: .5rem; border: 1px solid #8884; background: transparent; color: inherit; font-size: 1rem; cursor: pointer; }
  .card { border: 1px solid #8884; border-radius: .75rem; padding: 1rem; margin: .75rem 0; }
  .card h2 { font-size: 1.1rem; margin: 0 0 .25rem; }
  .meta { color: #888; font-size: .85rem; margin-bottom: .5rem; }
  .badge { display: inline-block; padding: .1rem .5rem; border-radius: 999px; font-size: .75rem; margin-right: .25rem; background: #8882; }
  .stale { border-color: #d97706; }
  .reasons { color: #b45309; font-size: .85rem; margin-top: .5rem; }
  .links a { color: inherit; }
  .empty { color: #888; padding: 2rem 0; text-align: center; }
  .count { color: #888; font-size: .85rem; }
</style></head><body>
<header><h1>DecisionDeck</h1><div class="count" id="count"></div></header>
<div class="controls">
  <input type="search" id="q" placeholder="Search title, owner, alternatives, links...">
  <select id="status"><option value="">All statuses</option><option>proposed</option><option>accepted</option><option>deprecated</option><option>superseded</option></select>
  <select id="stale"><option value="">All decisions</option><option value="stale">Stale only</option><option value="fresh">Fresh only</option></select>
</div>
<main id="list"></main>
<script>
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data = { decisions: [], stale: [] };
async function load() {
  const res = await fetch('/api/decisions');
  data = await res.json();
  render();
}
function render() {
  const q = document.getElementById('q').value.trim().toLowerCase();
  const status = document.getElementById('status').value;
  const stale = document.getElementById('stale').value;
  const staleMap = new Map(data.stale.map((s) => [s.path, s]));
  const filtered = data.decisions.filter((d) => {
    if (status && d.status !== status) return false;
    const staleInfo = staleMap.get(d.path);
    if (stale === 'stale' && !staleInfo) return false;
    if (stale === 'fresh' && staleInfo) return false;
    if (q) {
      const hay = [d.title, d.owner, d.body, d.alternatives.join(' '), d.links.map((l) => l.url + ' ' + (l.label ?? '')).join(' ')].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  document.getElementById('count').textContent = filtered.length + ' of ' + data.decisions.length + ' decision(s)';
  const list = document.getElementById('list');
  if (!filtered.length) { list.innerHTML = '<div class="empty">No decisions match.</div>'; return; }
  list.innerHTML = filtered.map((d) => {
    const s = staleMap.get(d.path);
    const links = d.links.map((l) => '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">[' + esc(l.type) + '] ' + esc(l.label || l.url) + '</a>').join(' ');
    const alts = d.alternatives.length ? '<div><strong>Alternatives:</strong> ' + d.alternatives.map(esc).join(', ') + '</div>' : '';
    const reasons = s ? '<div class="reasons">Stale: ' + s.reasons.map(esc).join('; ') + '</div>' : '';
    return '<article class="card' + (s ? ' stale' : '') + '"><h2>' + esc(d.title) + '</h2>'
      + '<div class="meta"><span class="badge">' + esc(d.status) + '</span> ' + esc(d.date) + ' · owner: ' + esc(d.owner) + '</div>'
      + alts
      + (links ? '<div class="links">' + links + '</div>' : '<div class="meta">No evidence links</div>')
      + reasons
      + (d.body ? '<div class="meta" style="margin-top:.5rem">' + esc(d.body).slice(0, 500) + '</div>' : '')
      + '</article>';
  }).join('');
}
for (const id of ['q', 'status', 'stale']) document.getElementById(id).addEventListener('input', render);
document.getElementById('stale').addEventListener('change', render);
document.getElementById('status').addEventListener('change', render);
load();
</script></body></html>`;
}

function apiDecisions() {
  const decisions = loadDecisions();
  const stale = staleDecisions(decisions).map((f) => ({ path: f.decision.path, reasons: f.reasons, ageDays: f.ageDays }));
  const lint = lintDecisions();
  const lintByPath = new Map(lint.decisions.map((l) => [l.path, l]));
  return {
    decisions: decisions.map((d) => ({ ...d, lint: lintByPath.get(d.path ?? '') ?? null })),
    stale,
  };
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(page());
    return;
  }
  if (url.pathname === '/api/decisions') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(apiDecisions()));
    return;
  }
  res.writeHead(404); res.end('not found');
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Set the PORT environment variable to pick another port, e.g.:`);
    console.error(`  PORT=${PORT + 1} npm run web`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`DecisionDeck web viewer running at http://localhost:${PORT}/`);
  console.log(`(set PORT to change the port; default is 4173)`);
});
