import Database from 'better-sqlite3';
import { join } from 'node:path';
import { loadDecisions, decisionsDir } from './store.js';
import type { Decision } from './types.js';

export function indexDbPath(dir?: string): string {
  return join(decisionsDir(dir), '.decisiondeck-index.db');
}

export function openIndex(dir?: string): Database.Database {
  const p = indexDbPath(dir);
  const db = new Database(p);
  db.exec(`
    CREATE TABLE IF NOT EXISTS decisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      owner TEXT NOT NULL,
      date TEXT NOT NULL,
      alternatives TEXT NOT NULL DEFAULT '[]',
      body TEXT NOT NULL DEFAULT '',
      path TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      decision_id INTEGER NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      url TEXT NOT NULL,
      label TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_decisions_status ON decisions(status);
    CREATE INDEX IF NOT EXISTS idx_decisions_owner ON decisions(owner);
    CREATE INDEX IF NOT EXISTS idx_decisions_date ON decisions(date);
    CREATE INDEX IF NOT EXISTS idx_links_url ON links(url);
  `);
  return db;
}

export function buildIndex(dir?: string): { count: number; dbPath: string } {
  const decisions = loadDecisions(dir);
  const db = openIndex(dir);
  try {
    db.exec('DELETE FROM links; DELETE FROM decisions;');
    const insertDecision = db.prepare(
      'INSERT INTO decisions (title, status, owner, date, alternatives, body, path) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const insertLink = db.prepare(
      'INSERT INTO links (decision_id, type, url, label) VALUES (?, ?, ?, ?)'
    );
    const tx = db.transaction((ds: Decision[]) => {
      for (const d of ds) {
        const info = insertDecision.run(d.title, d.status, d.owner, d.date, JSON.stringify(d.alternatives), d.body, d.path ?? '');
        const id = Number(info.lastInsertRowid);
        for (const l of d.links) insertLink.run(id, l.type, l.url, l.label ?? null);
      }
    });
    tx(decisions);
    return { count: decisions.length, dbPath: indexDbPath(dir) };
  } finally {
    db.close();
  }
}

export function queryIndex(dir: string | undefined, opts: { status?: string; owner?: string; search?: string } = {}) {
  const db = openIndex(dir);
  try {
    let sql = 'SELECT * FROM decisions WHERE 1=1';
    const params: unknown[] = [];
    if (opts.status) { sql += ' AND status = ?'; params.push(opts.status); }
    if (opts.owner) { sql += ' AND owner = ?'; params.push(opts.owner); }
    if (opts.search) { sql += ' AND (title LIKE ? OR body LIKE ?)'; params.push(`%${opts.search}%`, `%${opts.search}%`); }
    sql += ' ORDER BY date DESC';
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const linkStmt = db.prepare('SELECT type, url, label FROM links WHERE decision_id = ?');
    return rows.map((r) => ({
      ...r,
      alternatives: JSON.parse(String(r.alternatives)) as string[],
      links: linkStmt.all(r.id) as Array<{ type: string; url: string; label: string | null }>,
    }));
  } finally {
    db.close();
  }
}
