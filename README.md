# DecisionDeck

**A local-first decision log that keeps every choice tied to evidence — and surfaces stale decisions before they rot.**

![Desktop view](docs/screenshots/desktop.png)

![Mobile view](docs/screenshots/mobile.png)

## Why it's better

| Alternative | Limitation | DecisionDeck |
| --- | --- | --- |
| Plain ADRs | Stop at the decision; ignore evidence | Every decision links to code, issues, PRs and docs |
| Notion / Confluence logs | Cloud-bound, hard to diff | Plain Markdown files in your repo/vault — diffable, greppable, offline |
| Issue trackers | Store tasks, not alternatives or rationale | Captures alternatives, owner, date and rationale alongside the decision |
| Obsidian notes | No queryable index or staleness signal | SQLite index + stale/lint reports over the same notes |

## Features

- Markdown-first decisions with YAML frontmatter: title, status, owner, date, alternatives, links
- Evidence links to code, issues, PRs and docs, with missing/broken-link lint
- Staleness surfacing by age, open linked issues and missing evidence
- Local SQLite index for fast search, filters and stale reports
- CLI plus local web viewer and Obsidian-compatible notes
- Export to ADR-compatible Markdown and JSON
- No paid services; everything stays in the repo/vault

## Install

Requires Node.js 20+ and npm.

```sh
npm install
npm run build
```

## Run

```sh
npm run web          # local web viewer (default port 4173, override with PORT=...)
node dist/cli.js --help
```

The web viewer is a zero-dependency Node HTTP server. It listens on port 4173 by default; set the `PORT` environment variable to use a different port (e.g. `PORT=8080 npm run web`). If the port is already in use, it exits with a friendly error telling you to set `PORT`. It serves a single-page UI with a search box, status filter, stale/fresh filter, and a JSON endpoint at `/api/decisions`.

## CLI

The CLI is `dist/cli.js` (also exposed as the `decisiondeck` bin). Data lives in `./decisions` by default; set `DECISIONDECK_DIR` to use another folder (e.g. an Obsidian vault's `decisions/` folder).

```sh
# Add a decision
node dist/cli.js add --title "Use SQLite for the index" --owner alice \
  --status accepted --date 2026-12-01 \
  --alternatives "Postgres,JSON file" \
  --link issue:https://github.com/org/repo/issues/42,"Index discussion" \
  --body "Rationale: zero-config, local-first."

# List / filter
node dist/cli.js list
node dist/cli.js list --status accepted --owner alice

# Show one decision
node dist/cli.js show "SQLite"

# Stale report (age, open linked issues, missing evidence)
node dist/cli.js stale
node dist/cli.js stale --max-age-days 180

# Build the SQLite index
node dist/cli.js index

# Evidence/link lint (missing evidence, broken local links)
node dist/cli.js lint

# Export
node dist/cli.js export --format adr > decisions.md
node dist/cli.js export --format json --out decisions.json
```

If a decision file for the same date+slug already exists, `add` fails with an error; pass `--force` to overwrite or `--backup` to move the existing file to `.bak` and write a fresh one.

Links use `type:url,label,state` (comma-separated; `state` is `open|closed|unknown`, optional). Pipes (`|`) are also accepted.

## Tests

```sh
npm test   # Vitest suite (unit + end-to-end)
```

## Obsidian plugin

The core logic lives in `src/core` as a UI-agnostic TypeScript package. The Obsidian plugin (`plugin/main.ts`) is a thin adapter that imports the same core and reads decisions from the vault's `decisions/` folder.

```sh
npm run build:plugin   # bundles plugin/main.ts -> plugin/main.js via esbuild
```

Install: copy `plugin/main.js`, `plugin/manifest.json` and `plugin/styles.css` into your vault's `.obsidian/plugins/decisiondeck/` folder, then enable "DecisionDeck" in Obsidian's community plugins settings.

Commands: **Show stale decisions**, **Lint evidence links**, **List decisions**.

To wrap the core as an Obsidian plugin in another project, register a command/view that imports `src/core` (e.g. `staleDecisions`, `lintDecision`, `loadDecisions`) and renders the same notes/index — no core changes needed.

## Project layout

```
src/core/     UI-agnostic core (types, markdown, store, stale, lint, index-db, export)
src/cli.ts    CLI adapter
src/web.ts    Local web viewer adapter
plugin/       Obsidian plugin adapter
test/         Vitest suite (unit + end-to-end)
```
