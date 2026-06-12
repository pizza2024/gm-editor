/**
 * IPC handlers for messages coming from the webview. Each handler calls
 * the corresponding function in @workspace/git-core and returns the
 * result (or throws, which the adapter wraps into a rejected promise).
 *
 * Messages are correlated by an `id` field; the webview's HostAdapter
 * awaits a `invoke:result` reply with the matching id.
 */
import * as vscode from 'vscode';
import { IPC, GmError } from '@workspace/shared';
import * as gitCore from '@workspace/git-core';
import { resolveRepoPathFromContext } from './webview-host';
import type { WebviewPanel } from 'vscode';

interface InvokeMessage {
  type: 'invoke';
  id: string;
  channel: string;
  payload: unknown;
}

export function registerWebviewMessageRouter(
  panel: WebviewPanel,
  context: vscode.ExtensionContext,
) {
  panel.webview.onDidReceiveMessage(async (msg: InvokeMessage) => {
    if (msg.type !== 'invoke') return;
    try {
      const result = await dispatch(msg.channel, msg.payload, context);
      panel.webview.postMessage({ type: 'invoke:result', id: msg.id, result });
    } catch (err) {
      const e =
        err instanceof GmError
          ? err
          : new GmError('UNKNOWN', (err as Error).message ?? String(err));
      panel.webview.postMessage({
        type: 'invoke:result',
        id: msg.id,
        error: { message: e.message, code: e.code, details: e.details },
      });
    }
  });
}

async function dispatch(channel: string, payload: unknown, context: vscode.ExtensionContext): Promise<unknown> {
  const p = payload as Record<string, unknown> | undefined;
  switch (channel) {
    // -- Repo registry (multi-repo) ---------------------------------------
    case IPC.REPO_LIST:
      // For the VSCode path, read from the workspace state via the
      // ReposProvider (we don't have a reference here; the renderer
      // has its own copy in its window state, so this just echoes it).
      return [];

    // -- Status / Log / Diff -----------------------------------------------
    case IPC.STATUS: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      const { branch, files, conflicted } = await gitCore.status(repoPath);
      return { branch, files, conflicted };
    }
    case IPC.LOG: {
      const { repoId, depth, ref } = p as { repoId: string; depth?: number; ref?: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.commitLog(repoPath, { depth, ref });
    }
    case IPC.DIFF_FILE: {
      const { repoId, path: filePath, staged } = p as { repoId: string; path: string; staged?: boolean };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.diffFile(repoPath, filePath, 'HEAD', !!staged);
    }
    case IPC.STAGE: {
      const { repoId, paths } = p as { repoId: string; paths: string[] };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.stageFiles(repoPath, paths);
      const s = await gitCore.status(repoPath);
      return s;
    }
    case IPC.UNSTAGE: {
      const { repoId, paths } = p as { repoId: string; paths: string[] };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.unstageFiles(repoPath, paths);
      const s = await gitCore.status(repoPath);
      return s;
    }
    case IPC.COMMIT: {
      const { repoId, message } = p as { repoId: string; message: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return { sha: await gitCore.commit(repoPath, message) };
    }
    case IPC.DISCARD: {
      const { repoId, paths } = p as { repoId: string; paths: string[] };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.discardChanges(repoPath, paths);
      return gitCore.status(repoPath);
    }
    case IPC.BRANCH_LIST: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.branchList(repoPath);
    }
    case IPC.BRANCH_CREATE: {
      const { repoId, name, sha } = p as { repoId: string; name: string; sha?: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.branchCreate(repoPath, name, sha, false);
    }
    case IPC.BRANCH_DELETE: {
      const { repoId, name, force } = p as { repoId: string; name: string; force?: boolean };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.branchRemove(repoPath, name, !!force);
      return;
    }
    case IPC.BRANCH_CHECKOUT: {
      const { repoId, ref } = p as { repoId: string; ref: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.branchCheckout(repoPath, ref);
      return;
    }
    case IPC.TAG_LIST: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.tagList(repoPath);
    }
    case IPC.TAG_CREATE: {
      const { repoId, name, sha, message } = p as { repoId: string; name: string; sha?: string; message?: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.tagCreate(repoPath, name, sha, message);
    }
    case IPC.TAG_DELETE: {
      const { repoId, name } = p as { repoId: string; name: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.tagRemove(repoPath, name);
      return;
    }
    case IPC.STASH_LIST: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.stashList(repoPath);
    }
    case IPC.STASH_PUSH: {
      const { repoId, message } = p as { repoId: string; message?: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.stashPush(repoPath, message);
    }
    case IPC.STASH_POP: {
      const { repoId, index } = p as { repoId: string; index?: number };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.stashPop(repoPath, index ?? 0);
      return;
    }
    case IPC.STASH_DROP: {
      const { repoId, index } = p as { repoId: string; index?: number };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.stashDrop(repoPath, index ?? 0);
      return;
    }
    case IPC.REMOTE_LIST: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.remoteList(repoPath);
    }
    case IPC.REMOTE_ADD: {
      const { repoId, name, url } = p as { repoId: string; name: string; url: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.remoteAdd(repoPath, name, url);
    }
    case IPC.REMOTE_REMOVE: {
      const { repoId, name } = p as { repoId: string; name: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.remoteRemove(repoPath, name);
      return;
    }
    case IPC.GRAPH_BUILD: {
      const { repoId, maxCommits, includeRemote, refs } = p as {
        repoId: string;
        maxCommits?: number;
        includeRemote?: boolean;
        refs?: string[];
      };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.walkerBuild(repoPath, { maxCommits, includeRemote, refs });
    }
    case IPC.RESET: {
      const { repoId, sha, mode } = p as { repoId: string; sha: string; mode: 'soft' | 'mixed' | 'hard' };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.resetReset(repoPath, sha, mode);
      return;
    }
    case IPC.REVERT: {
      const { repoId, sha } = p as { repoId: string; sha: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return { sha: await gitCore.revertRevert(repoPath, sha) };
    }
    case IPC.MERGE: {
      const { repoId, req } = p as { repoId: string; req: Parameters<typeof gitCore.mergeMerge>[1] };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.mergeMerge(repoPath, req);
    }
    case IPC.REBASE: {
      const { repoId, upstream, branch } = p as { repoId: string; upstream: string; branch?: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.rebaseRebase(repoPath, upstream, branch);
    }
    case IPC.REBASE_REORDER: {
      const { repoId, newBase, branch, survivingShas, dropShas } = p as {
        repoId: string;
        newBase: string;
        branch: string;
        survivingShas: string[];
        dropShas?: string[];
      };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.rebaseReorder(repoPath, { newBase, branch, survivingShas, dropShas: dropShas ?? [] });
    }
    case IPC.REBASE_ABORT: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      await gitCore.rebaseAbort(repoPath);
      return;
    }
    case IPC.REBASE_CONTINUE: {
      const { repoId, files } = p as { repoId: string; files: Array<{ path: string; content: string }> };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.continueRebase(repoPath, files);
    }
    case IPC.CHERRY_PICK: {
      const { repoId, req } = p as { repoId: string; req: Parameters<typeof gitCore.cherryPickPick>[1] };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.cherryPickPick(repoPath, req);
    }
    case IPC.SUBMODULE_LIST: {
      const { repoId } = p as { repoId: string };
      const repoPath = await resolveRepoPathFromContext(context, repoId);
      return gitCore.submoduleList(repoPath);
    }

    // -- Host UI (VSCode native) -----------------------------------------
    case IPC.CONFIRM: {
      const opts = p as { title: string; body: string; confirmWord?: string; destructive?: boolean };
      const result = await vscode.window.showInformationMessage(
        opts.title,
        { modal: true, detail: opts.body },
        opts.confirmWord ?? (opts.destructive ? 'Delete' : 'OK'),
      );
      return result !== undefined;
    }
    case IPC.MESSAGE: {
      const opts = p as { level: 'info' | 'warn' | 'error'; text: string };
      if (opts.level === 'error') vscode.window.showErrorMessage(opts.text);
      else if (opts.level === 'warn') vscode.window.showWarningMessage(opts.text);
      else vscode.window.showInformationMessage(opts.text);
      return;
    }
    case IPC.OPEN_DIFF: {
      const opts = p as { title: string; filePath?: string; leftContent: string; rightContent: string };
      // Use VSCode's built-in diff editor: open two untitled documents
      // side by side. The user can save back if needed.
      const left = await vscode.workspace.openTextDocument({
        content: opts.leftContent,
        language: opts.filePath ? undefined : 'plaintext',
      });
      const right = await vscode.workspace.openTextDocument({
        content: opts.rightContent,
        language: opts.filePath ? undefined : 'plaintext',
      });
      await vscode.commands.executeCommand(
        'vscode.diff',
        left.uri,
        right.uri,
        opts.title,
      );
      return;
    }
    case IPC.OPEN_EXTERNAL: {
      const { url } = p as { url: string };
      await vscode.env.openExternal(vscode.Uri.parse(url));
      return;
    }
    default:
      throw new GmError('UNSUPPORTED_OPERATION', `Unhandled channel: ${channel}`);
  }
}

async function getRepoPath(_repoId: string): Promise<string> {
  // Legacy: kept for compatibility; delegates to context-based resolver
  // (not actually called after the replaceAll above).
  throw new GmError('NOT_FOUND', 'getRepoPath should not be called directly');
}
