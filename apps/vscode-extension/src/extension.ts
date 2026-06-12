import * as vscode from 'vscode';
import { ReposProvider } from './tree/repos.provider';
import { registerCommands } from './commands';
import { WebviewHost } from './webview-host';

export function activate(context: vscode.ExtensionContext) {
  const reposProvider = new ReposProvider(context);
  vscode.window.registerTreeDataProvider('gm-editor.repos', reposProvider);

  const webviewHost = new WebviewHost(context);

  registerCommands(context, reposProvider, webviewHost);

  // Watch config changes
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('gm-editor')) {
        reposProvider.refresh();
      }
    }),
  );

  // Auto-add workspace folder on first activation
  if (vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0) {
    void reposProvider.addIfRepo(vscode.workspace.workspaceFolders[0]!.uri.fsPath);
  }
}

export function deactivate() {
  // Subscriptions are disposed automatically by VSCode
}
