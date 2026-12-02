import { Plugin, Notice, Modal, Setting } from 'obsidian';
import { parseDecisionMarkdown } from '../src/core/markdown.js';
import { staleDecisions, type StaleFlag } from '../src/core/stale.js';
import { lintDecision, type DecisionLint } from '../src/core/lint.js';
import type { Decision } from '../src/core/types.js';

const DECISIONS_FOLDER = 'decisions';

export default class DecisionDeckPlugin extends Plugin {
  async onload() {
    this.addCommand({
      id: 'show-stale-decisions',
      name: 'Show stale decisions',
      callback: () => this.showStale(),
    });
    this.addCommand({
      id: 'lint-evidence',
      name: 'Lint evidence links',
      callback: () => this.showLint(),
    });
    this.addCommand({
      id: 'list-decisions',
      name: 'List decisions',
      callback: () => this.showList(),
    });
  }

  private async loadVaultDecisions(): Promise<Decision[]> {
    const files = this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(`${DECISIONS_FOLDER}/`));
    const out: Decision[] = [];
    for (const f of files) {
      try {
        const content = await this.app.vault.read(f);
        out.push(parseDecisionMarkdown(content, f.path));
      } catch {
        // skip unparseable
      }
    }
    return out;
  }

  private async showStale() {
    const decisions = await this.loadVaultDecisions();
    const stale = staleDecisions(decisions);
    new StaleModal(this.app, stale).open();
    new Notice(`DecisionDeck: ${stale.length} stale of ${decisions.length} decisions`);
  }

  private async showLint() {
    const decisions = await this.loadVaultDecisions();
    const lints: DecisionLint[] = decisions.map((d) => lintDecision(d));
    const total = lints.reduce((n, l) => n + l.issues.length + l.linkIssues.length, 0);
    new LintModal(this.app, lints).open();
    new Notice(`DecisionDeck: ${total} lint issue(s)`);
  }

  private async showList() {
    const decisions = await this.loadVaultDecisions();
    new ListModal(this.app, decisions).open();
  }
}

class StaleModal extends Modal {
  constructor(app: any, private stale: StaleFlag[]) { super(app); }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: 'Stale decisions' });
    if (this.stale.length === 0) {
      contentEl.createEl('p', { text: 'No stale decisions.' });
      return;
    }
    for (const s of this.stale) {
      const div = contentEl.createDiv({ cls: 'decisiondeck-stale-item' });
      div.createEl('strong', { text: s.decision.title });
      div.createEl('p', { text: `${s.reasons.join('; ')} (${s.ageDays}d old)` });
    }
  }
  onClose() { this.contentEl.empty(); }
}

class LintModal extends Modal {
  constructor(app: any, private lints: DecisionLint[]) { super(app); }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: 'Evidence lint' });
    if (this.lints.length === 0) { contentEl.createEl('p', { text: 'No decisions found.' }); return; }
    for (const d of this.lints) {
      const div = contentEl.createDiv();
      div.createEl('strong', { text: d.title ?? d.path });
      for (const issue of d.issues) div.createEl('p', { text: `• ${issue}` });
      for (const li of d.linkIssues) div.createEl('p', { text: `• ${li.link.url}: ${li.reason}` });
      if (d.issues.length === 0 && d.linkIssues.length === 0) div.createEl('p', { text: '✓ clean' });
    }
  }
  onClose() { this.contentEl.empty(); }
}

class ListModal extends Modal {
  constructor(app: any, private decisions: Decision[]) { super(app); }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: 'Decisions' });
    for (const d of this.decisions) {
      const div = contentEl.createDiv();
      div.createEl('strong', { text: d.title });
      div.createEl('p', { text: `${d.status} · ${d.owner} · ${d.date} · ${d.links.length} evidence link(s)` });
    }
  }
  onClose() { this.contentEl.empty(); }
}
