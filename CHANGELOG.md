# Changelog

## 0.1.0

Initial release.

- Markdown-first decisions with YAML frontmatter (title, status, owner, date, alternatives, links)
- Evidence links to code, issues, PRs and docs, with missing/broken-link lint (URL syntax validation, local-path checks)
- Staleness surfacing by age, open linked issues and missing evidence
- Local SQLite index for fast search, filters and stale reports
- CLI (`add`, `list`, `show`, `stale`, `index`, `lint`, `export`) plus local web viewer with search and stale filter
- Obsidian plugin adapter reading the same core and vault notes
- ADR-compatible Markdown and JSON export
- Collision handling on `add` (`--force` / `--backup`), friendly EADDRINUSE handling in the web viewer
