import { ipcMain } from 'electron';
import { IPC, GmError, type StatusResult, type FileStatusItem } from '@workspace/shared';
import * as gitCore from '@workspace/git-core';
import { ensureRepoExists } from './repo.ipc';

export function registerGitIpc() {
  ipcMain.handle(IPC.STATUS, async (_e, payload: { repoId: string }): Promise<StatusResult> => {
    const repo = await ensureRepoExists(payload.repoId);
    const { branch, files, conflicted } = await gitCore.status(repo.path);
    return {
      branch,
      files: files.map<FileStatusItem>((f) => ({
        path: f.path,
        status: f.status,
        oldPath: f.oldPath,
        staged: f.staged,
      })),
      conflicted,
    };
  });

  ipcMain.handle(IPC.LOG, async (_e, payload: { repoId: string; depth?: number; ref?: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    return gitCore.commitLog(repo.path, { depth: payload.depth, ref: payload.ref });
  });

  ipcMain.handle(IPC.DIFF, async (_e, payload: { repoId: string; path?: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    // Single-file vs all-files: for now, only single-file is implemented.
    if (!payload.path) {
      throw new GmError('UNSUPPORTED_OPERATION', 'Diff-all is not yet supported; specify a path');
    }
    return [await gitCore.diffFile(repo.path, payload.path, 'HEAD', false)];
  });

  ipcMain.handle(
    IPC.DIFF_FILE,
    async (_e, payload: { repoId: string; path: string; staged?: boolean }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.diffFile(repo.path, payload.path, 'HEAD', !!payload.staged);
    },
  );

  ipcMain.handle(IPC.SHOW, async (_e, payload: { repoId: string; sha: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    const commit = await gitCore.getCommit(repo.path, payload.sha);
    const diffs = await Promise.all(
      commit.parents.map((p) =>
        gitCore.diffFile(repo.path, payload.sha /* not quite right but illustrative */, p),
      ),
    ).catch(() => []);
    return { commit, diff: diffs };
  });

  ipcMain.handle(IPC.STAGE, async (_e, payload: { repoId: string; paths: string[] }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.stageFiles(repo.path, payload.paths);
    return statusOf(repo.path);
  });

  ipcMain.handle(IPC.UNSTAGE, async (_e, payload: { repoId: string; paths: string[] }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.unstageFiles(repo.path, payload.paths);
    return statusOf(repo.path);
  });

  ipcMain.handle(IPC.COMMIT, async (_e, payload: { repoId: string; message: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    const sha = await gitCore.commit(repo.path, payload.message);
    return { sha };
  });

  ipcMain.handle(IPC.DISCARD, async (_e, payload: { repoId: string; paths: string[] }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.discardChanges(repo.path, payload.paths);
    return statusOf(repo.path);
  });

  ipcMain.handle(IPC.BRANCH_LIST, async (_e, payload: { repoId: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    return gitCore.branchList(repo.path);
  });

  ipcMain.handle(
    IPC.BRANCH_CREATE,
    async (_e, payload: { repoId: string; name: string; sha?: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.branchCreate(repo.path, payload.name, payload.sha, false);
    },
  );

  ipcMain.handle(
    IPC.BRANCH_DELETE,
    async (_e, payload: { repoId: string; name: string; force?: boolean }) => {
      const repo = await ensureRepoExists(payload.repoId);
      await gitCore.branchRemove(repo.path, payload.name, !!payload.force);
    },
  );

  ipcMain.handle(IPC.BRANCH_CHECKOUT, async (_e, payload: { repoId: string; ref: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.branchCheckout(repo.path, payload.ref);
  });

  ipcMain.handle(
    IPC.BRANCH_RENAME,
    async (_e, payload: { repoId: string; oldName: string; newName: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.branchRename(repo.path, payload.oldName, payload.newName);
    },
  );

  ipcMain.handle(IPC.TAG_LIST, async (_e, payload: { repoId: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    return gitCore.tagList(repo.path);
  });

  ipcMain.handle(
    IPC.TAG_CREATE,
    async (_e, payload: { repoId: string; name: string; sha?: string; message?: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.tagCreate(repo.path, payload.name, payload.sha, payload.message);
    },
  );

  ipcMain.handle(IPC.TAG_DELETE, async (_e, payload: { repoId: string; name: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.tagRemove(repo.path, payload.name);
  });

  ipcMain.handle(IPC.STASH_LIST, async (_e, payload: { repoId: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    return gitCore.stashList(repo.path);
  });

  ipcMain.handle(
    IPC.STASH_PUSH,
    async (_e, payload: { repoId: string; message?: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.stashPush(repo.path, payload.message);
    },
  );

  ipcMain.handle(IPC.STASH_POP, async (_e, payload: { repoId: string; index?: number }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.stashPop(repo.path, payload.index ?? 0);
  });

  ipcMain.handle(IPC.STASH_APPLY, async (_e, payload: { repoId: string; index?: number }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.stashApply(repo.path, payload.index ?? 0);
  });

  ipcMain.handle(IPC.STASH_DROP, async (_e, payload: { repoId: string; index?: number }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.stashDrop(repo.path, payload.index ?? 0);
  });

  ipcMain.handle(
    IPC.MERGE,
    async (_e, payload: { repoId: string; req: Parameters<typeof gitCore.mergeMerge>[1] }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.mergeMerge(repo.path, payload.req);
    },
  );

  ipcMain.handle(
    IPC.REBASE,
    async (
      _e,
      payload: { repoId: string; upstream: string; branch?: string },
    ) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.rebaseRebase(repo.path, payload.upstream, payload.branch);
    },
  );

  ipcMain.handle(
    IPC.REBASE_REORDER,
    async (
      _e,
      payload: { repoId: string; newBase: string; branch: string; survivingShas: string[]; dropShas?: string[] },
    ) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.rebaseReorder(repo.path, {
        newBase: payload.newBase,
        branch: payload.branch,
        survivingShas: payload.survivingShas,
        dropShas: payload.dropShas ?? [],
      });
    },
  );

  ipcMain.handle(IPC.REBASE_ABORT, async (_e, payload: { repoId: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.rebaseAbort(repo.path);
  });

  ipcMain.handle(
    IPC.REBASE_CONTINUE,
    async (
      _e,
      payload: { repoId: string; files: Array<{ path: string; content: string }> },
    ) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.continueRebase(repo.path, payload.files);
    },
  );

  ipcMain.handle(
    IPC.CHERRY_PICK,
    async (_e, payload: { repoId: string; req: Parameters<typeof gitCore.cherryPickPick>[1] }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.cherryPickPick(repo.path, payload.req);
    },
  );

  ipcMain.handle(
    IPC.RESET,
    async (_e, payload: { repoId: string; sha: string; mode: 'soft' | 'mixed' | 'hard' }) => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.resetReset(repo.path, payload.sha, payload.mode);
    },
  );

  ipcMain.handle(IPC.REVERT, async (_e, payload: { repoId: string; sha: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    return { sha: await gitCore.revertRevert(repo.path, payload.sha) };
  });

  ipcMain.handle(IPC.SUBMODULE_LIST, async (_e, payload: { repoId: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    return gitCore.submoduleList(repo.path);
  });

  ipcMain.handle(
    IPC.SUBMODULE_UPDATE,
    async (_e, payload: { repoId: string; name?: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      await gitCore.submoduleUpdate(repo.path, payload.name);
    },
  );
}

async function statusOf(path: string): Promise<StatusResult> {
  const { branch, files, conflicted } = await gitCore.status(path);
  return { branch, files, conflicted };
}
