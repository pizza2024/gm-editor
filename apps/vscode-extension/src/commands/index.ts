import * as vscode from 'vscode';
import type { ReposProvider } from '../tree/repos.provider';
import type { WebviewHost } from '../webview-host';

export function registerCommands(
  context: vscode.ExtensionContext,
  reposProvider: ReposProvider,
  webviewHost: WebviewHost,
) {
  context.subscriptions.push(
    vscode.commands.registerCommand('gm-editor.openGraph', async (repoId?: string) => {
      if (!repoId) {
        // Use current workspace
        const folder = vscode.workspace.workspaceFolders?.[0];
        if (!folder) {
          vscode.window.showErrorMessage('No workspace folder open');
          return;
        }
        const entry = await reposProvider.addIfRepo(folder.uri.fsPath);
        if (!entry) {
          vscode.window.showErrorMessage('Current folder is not a git repository');
          return;
        }
        repoId = entry.id;
      }
      await webviewHost.open(repoId);
    }),

    vscode.commands.registerCommand('gm-editor.addRepo', async () => {
      const folder = vscode.workspace.workspaceFolders?.[0];
      if (!folder) {
        vscode.window.showErrorMessage('No workspace folder open');
        return;
      }
      const entry = await reposProvider.addIfRepo(folder.uri.fsPath);
      if (entry) {
        vscode.window.showInformationMessage(`Added ${entry.name} to gm-editor`);
      } else {
        vscode.window.showErrorMessage('Current folder is not a git repository');
      }
    }),

    vscode.commands.registerCommand('gm-editor.refresh', () => {
      reposProvider.refresh();
    }),
  );
}
