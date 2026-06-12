import * as vscode from 'vscode';
import * as path from 'node:path';
import { isRepo } from '@workspace/git-core/repo';
import type { RepoEntry } from '@workspace/shared';

const STATE_KEY = 'gm-editor.repos';

interface RepoTreeItem extends RepoEntry {
  isCurrent: boolean;
}

export class ReposProvider implements vscode.TreeDataProvider<RepoTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<RepoTreeItem | undefined | null>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private readonly context: vscode.ExtensionContext) {}

  refresh(): void {
    this._onDidChangeTreeData.fire(null);
  }

  getTreeItem(item: RepoTreeItem): vscode.TreeItem {
    const treeItem = new vscode.TreeItem(item.name, vscode.TreeItemCollapsibleState.None);
    treeItem.tooltip = item.path;
    treeItem.description = item.isCurrent ? '(current)' : '';
    treeItem.iconPath = new vscode.ThemeIcon('git-branch');
    treeItem.contextValue = 'repo';
    treeItem.command = {
      command: 'gm-editor.openGraph',
      title: 'Open Graph',
      arguments: [item.id],
    };
    return treeItem;
  }

  async getChildren(): Promise<RepoTreeItem[]> {
    const repos = this.getAll();
    const currentPath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    return repos.map((r) => ({ ...r, isCurrent: r.path === currentPath }));
  }

  getAll(): RepoEntry[] {
    return this.context.workspaceState.get<RepoEntry[]>(STATE_KEY, []);
  }

  async addIfRepo(folderPath: string): Promise<RepoEntry | null> {
    if (!(await isRepo(folderPath))) return null;
    return this.add({ path: folderPath });
  }

  async add(req: { path: string; name?: string }): Promise<RepoEntry> {
    const list = this.getAll();
    const abs = path.resolve(req.path);
    const existing = list.find((r) => r.path === abs);
    if (existing) {
      const updated = { ...existing, lastOpenedAt: Date.now() };
      await this.save(list.map((r) => (r.id === existing.id ? updated : r)));
      return updated;
    }
    const entry: RepoEntry = {
      id: crypto.randomUUID(),
      name: req.name ?? path.basename(abs),
      path: abs,
      lastOpenedAt: Date.now(),
    };
    await this.save([...list, entry]);
    this.refresh();
    return entry;
  }

  async remove(id: string): Promise<void> {
    const list = this.getAll().filter((r) => r.id !== id);
    await this.save(list);
    this.refresh();
  }

  private async save(list: RepoEntry[]): Promise<void> {
    await this.context.workspaceState.update(STATE_KEY, list);
  }
}
