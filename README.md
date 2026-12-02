# DecisionDeck

Local-first decision log that keeps every choice tied to evidence and surfaces stale decisions before they rot.

Decisions are Markdown files with YAML frontmatter (title, status, owner, date, alternatives, evidence links). A local SQLite index powers fast search, filters and stale reports. Everything stays in your repo/vault — no paid services.

## Requirements

- Node.js 20+
- npm

## Setup

```sh
npm install
npm run build
```

## Running locally

```sh
npm run build        # compile TypeScript to dist/
npm test             # run the Vitest suite
npm run web          # start the local web viewer (default port 4173, override with PORT=...)
```

The web viewer is a zero-dependency Node HTTP server. It listens on port 4173 by default; set the `PORT` environment variable to use a different port (e.g. `PORT=8080 npm run web`). If the port is already in use, it exits with a friendly error telling you to set `PORT`. It serves a single-page UI with a search box, status filter, stale/fresh filter, and a JSON endpoint at `/api/decisions` (decisions + stale reasons + lint results).

## CLI

The CLI is `dist/cli.js` (also exposed as the `decisiondeck` bin). Data lives in `./decisions` by default; set `DECISIONDECK_DIR` to use another folder (e.g. an Obsidian vault's `decisions/` folder).

```sh
node dist/cli.js --help

# Add a decision
node dist/cli.js add --title "Use SQLite for the index" --owner alice \
  --status accepted --date 2026-12-01 \
  --alternatives "Postgres,JSON file" \
  --link issue:https://github.com/org/repo/issues/42,"Index discussion" \
  --body "Rationale: zero-config, local-first."

If a decision file for the same date+slug already exists, `add` fails with an error; pass `--force` to overwrite or `--backup` to move the existing file to `.bak` and write a fresh one.

Links use `type:url,label,state` (comma-separated; `state` is `open|closed|unknown`, optional). Pipes (`|`) are also accepted.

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

## Data model

Each decision is a Markdown file:

```markdown
---
title: Use SQLite for the index
status: accepted
owner: alice
date: 2026-12-01
alternatives:
  - Postgres
  - JSON file
links:
  - type: issue
    url: https://github.com/org/repo/issues/42
    label: Index discussion
---

Rationale: zero-config, local-first.
```

Statuses: `proposed`, `accepted`, `deprecated`, `superseded`.

## Staleness & lint

- **Stale**: decision is older than the age threshold, has open linked issues, or is missing evidence.
- **Lint**: flags missing evidence links and broken local file links.

## Obsidian plugin

The core logic lives in `src/core` as a UI-agnostic TypeScript package. The Obsidian plugin (`plugin/main.ts`) is a thin adapter that imports the same core and reads decisions from the vault's `decisions/` folder.

Build it:

```sh
npm run build:plugin   # bundles plugin/main.ts -> plugin/main.js via esbuild
```

Install: copy `plugin/main.js`, `plugin/manifest.json` and `plugin/styles.css` into your vault's `.obsidian/plugins/decisiondeck/` folder, then enable "DecisionDeck" in Obsidian's community plugins settings.

Commands:
- **Show stale decisions** — modal with stale decisions and reasons
- **Lint evidence links** — modal with lint findings
- **List decisions** — modal listing all decisions

To wrap the core as an Obsidian plugin in another project, register a command/view that imports `src/core` (e.g. `staleDecisions`, `lintDecision`, `loadDecisions`) and renders the same notes/index — no core changes needed.

## Project layout

```
src/core/     UI-agnostic core (types, markdown, store, stale, lint, index-db, export)
src/cli.ts    CLI adapter
src/web.ts    Local web viewer adapter
plugin/       Obsidian plugin adapter
test/         Vitest suite (unit + end-to-end)
```
