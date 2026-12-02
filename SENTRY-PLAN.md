# DecisionDeck

> A local-first decision log that keeps every choice tied to evidence and surfaces stale decisions before they rot.

Task: DecisionDeck: local-first decision log that captures choices, alternatives, owner, date and links to code/issues; better than ADRs by keeping decisions tied to evidence and surfacing stale ones #productivity #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Plain ADRs that stop at the decision and ignore evidence
- Notion/Confluence logs that are cloud-bound and hard to diff
- Issue trackers that store tasks but not alternatives or rationale
- Obsidian notes without a queryable index or staleness signal

## Features
- Markdown-first decisions with YAML frontmatter: title, status, owner, date, alternatives, links
- Evidence links to code, issues, PRs and docs with missing/broken-link lint
- Staleness surfacing by age, open linked issues and missing evidence
- Local SQLite index for fast search, filters and stale reports
- CLI plus local web viewer and Obsidian-compatible notes
- Export to ADR-compatible Markdown and JSON
- No paid services; everything stays in the repo/vault

## Stack
TypeScript/Node core with Markdown+YAML storage, SQLite index, Vitest tests, tiny local web viewer; no paid services

## Becoming a plugin
Keep all logic in src/core as a UI-agnostic TypeScript package; CLI, web viewer and Obsidian plugin are thin adapters that import the same core, so the Obsidian plugin can be wrapped by registering a command/view that calls core and renders the same notes/index.

## Steps
- [x] 1. Run npm init -y, install typescript and vitest, and run npx tsc --init
- [x] 2. Install better-sqlite3 and type definitions; run npm ls better-sqlite3
- [x] 3. Add src/core/types.ts and decision.ts with schema validation; run npx vitest run
- [x] 4. Implement Markdown frontmatter read/write; run npx vitest run
- [x] 5. Add CLI commands add, list, show and stale; run node dist/cli.js --help
- [x] 6. Build SQLite index from Markdown decisions; run node dist/cli.js index
- [x] 7. Add staleness rules for age, open linked issues and missing evidence; run node dist/cli.js stale
- [x] 8. Add evidence/link lint and missing-evidence report; run node dist/cli.js lint
- [x] 9. Add local web viewer with search and stale filter; run npm run web
- [x] 10. Add Obsidian plugin adapter that reads the same core and vault notes; run npm run build:plugin
- [x] 11. Add ADR-compatible Markdown and JSON export; run node dist/cli.js export --format adr
- [x] 12. Add end-to-end tests for stale detection, evidence lint and CLI output; run npx vitest run
- [x] 13. Write README.md with how to run locally, how to use the CLI/web viewer, and how to wrap the core as an Obsidian plugin; run cat README.md
- [x] 14. Fix the --link parser or README example so type:url|label|state matches the documented comma-separated form
- [x] 15. Make `add` fail or back up when a same-slug decision file already exists
- [x] 16. Document PORT and print a friendly EADDRINUSE message in the web viewer
- [x] 17. Strengthen lint: validate URL syntax and only treat real local paths as local links
