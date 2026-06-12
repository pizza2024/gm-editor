/**
 * Manages the lifecycle of the gm-editor webview. The webview hosts the
 * same React app that the Electron renderer uses, but its `HostAdapter`
 * implementation talks to the extension host via postMessage.
 */
import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { registerWebviewMessageRouter } from './ipc';

/**
 * Get the path for a registered repo by ID. We scan the workspaceState
 * of the extension context to find the matching entry. Naive
 * implementation; a real one would cache this in memory.
 */
export async function resolveRepoPathFromContext(
  context: vscode.ExtensionContext,
  repoId: string,
): Promise<string> {
  const repos = context.workspaceState.get<{ id: string; path: string }[]>('gm-editor.repos', []);
  const entry = repos.find((r) => r.id === repoId);
  if (!entry) {
    // Fall back to first workspace folder
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) throw new Error('No workspace folder open and repo not found in state');
    return folder.uri.fsPath;
  }
  return entry.path;
}

export class WebviewHost {
  private panel: vscode.WebviewPanel | null = null;
  private disposables: vscode.Disposable[] = [];

  constructor(private readonly context: vscode.ExtensionContext) {}

  async open(repoId?: string) {
    if (this.panel) {
      this.panel.reveal();
      if (repoId) this.panel.webview.postMessage({ type: 'select-repo', repoId });
      return;
    }

    const distPath = path.join(this.context.extensionPath, 'dist', 'webview');
    const localResourceRoots = [
      vscode.Uri.file(distPath),
      vscode.Uri.file(path.join(distPath, 'assets')),
    ];

    const panel = vscode.window.createWebviewPanel(
      'gm-editor.graph',
      'gm-editor',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots,
      },
    );

    const csp = [
      "default-src 'none'",
      `script-src 'self' 'unsafe-inline' 'unsafe-eval'`,
      `style-src 'self' 'unsafe-inline'`,
      `font-src 'self' data:`,
      `img-src 'self' data: https:`,
      `connect-src 'self'`,
    ].join('; ');

    panel.webview.html = this.buildHtml(panel.webview, csp, distPath);

    // Wire the message router that handles the webview's `invoke` messages
    registerWebviewMessageRouter(panel, this.context);

    panel.onDidDispose(() => {
      this.panel = null;
      this.disposables.forEach((d) => d.dispose());
      this.disposables = [];
    }, null, this.disposables);

    this.panel = panel;
    if (repoId) panel.webview.postMessage({ type: 'select-repo', repoId });
  }

  postMessage(msg: unknown): void {
    this.panel?.webview.postMessage(msg);
  }

  private buildHtml(webview: vscode.Webview, csp: string, distPath: string): string {
    const indexPath = path.join(distPath, 'index.html');
    if (!fs.existsSync(indexPath)) {
      return `<!doctype html><html><body>
<h1>gm-editor webview not built</h1>
<p>Run <code>pnpm --filter @gm-editor/renderer build</code> first, then copy <code>packages/renderer/dist</code> into <code>apps/vscode-extension/dist/webview</code>.</p>
</body></html>`;
    }
    let html = fs.readFileSync(indexPath, 'utf8');

    // Rewrite /assets/* references to use webview URIs
    html = html.replace(/(?:src|href)="(\/(?:assets|@vite|@id)\/[^"]+)"/g, (match, srcPath: string) => {
      const filePath = path.join(distPath, srcPath);
      try {
        const uri = webview.asWebviewUri(vscode.Uri.file(filePath));
        return match.replace(srcPath, uri.toString());
      } catch {
        return match;
      }
    });
    // Also handle relative ./assets/
    html = html.replace(/(?:src|href)="(\.\/assets\/[^"]+)"/g, (match, srcPath: string) => {
      const filePath = path.join(distPath, srcPath);
      const uri = webview.asWebviewUri(vscode.Uri.file(filePath));
      return match.replace(srcPath, uri.toString());
    });

    html = html.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`);
    html = html.replace('</body>', `<script>window.__VSCODE__ = true;</script></body>`);
    return html;
  }
}
