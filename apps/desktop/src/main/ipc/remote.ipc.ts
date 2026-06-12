import { ipcMain, safeStorage } from 'electron';
import { IPC, GmError, type RemoteInfo, type CloneRequest } from '@workspace/shared';
import * as gitCore from '@workspace/git-core';
import { addRepo, ensureRepoExists } from './repo.ipc';

export function registerRemoteIpc() {
  ipcMain.handle(IPC.REMOTE_LIST, async (_e, payload: { repoId: string }): Promise<RemoteInfo[]> => {
    const repo = await ensureRepoExists(payload.repoId);
    return gitCore.remoteList(repo.path);
  });

  ipcMain.handle(
    IPC.REMOTE_ADD,
    async (_e, payload: { repoId: string; name: string; url: string }): Promise<RemoteInfo> => {
      const repo = await ensureRepoExists(payload.repoId);
      return gitCore.remoteAdd(repo.path, payload.name, payload.url);
    },
  );

  ipcMain.handle(IPC.REMOTE_REMOVE, async (_e, payload: { repoId: string; name: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    await gitCore.remoteRemove(repo.path, payload.name);
  });

  ipcMain.handle(IPC.CLONE, async (_e, payload: CloneRequest) => {
    const onAuth = makeAuthCallback(payload.url);
    const handle = await gitCore.remoteClone(payload.url, payload.targetDir, {
      ref: payload.ref,
      depth: payload.depth,
      onAuth,
    });
    // Register the freshly cloned repo
    return addRepo({ path: handle.path });
  });

  ipcMain.handle(
    IPC.FETCH,
    async (_e, payload: { repoId: string; remote?: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      await gitCore.remoteFetch(repo.path, payload.remote, makeAuthCallback());
    },
  );

  ipcMain.handle(
    IPC.PULL,
    async (_e, payload: { repoId: string; remote?: string; branch?: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      await gitCore.remotePull(repo.path, payload.remote, payload.branch, makeAuthCallback());
    },
  );

  ipcMain.handle(
    IPC.PUSH,
    async (
      _e,
      payload: { repoId: string; remote?: string; branch?: string; setUpstream?: boolean },
    ) => {
      const repo = await ensureRepoExists(payload.repoId);
      await gitCore.remotePush(
        repo.path,
        payload.remote,
        payload.branch,
        !!payload.setUpstream,
        makeAuthCallback(),
      );
    },
  );
}

function makeAuthCallback(urlHint?: string) {
  return async (url: string) => {
    const key = urlHint && urlHint === url ? urlHint : new URL(url).host;
    const secretKey = `git:${key}`;
    if (!safeStorage.isEncryptionAvailable()) {
      throw new GmError('AUTH_REQUIRED', 'OS encryption not available; cannot store credentials');
    }
    const stored = await getSecretValue(secretKey);
    if (!stored) {
      throw new GmError('AUTH_REQUIRED', `No credentials stored for ${key}`);
    }
    const parsed = JSON.parse(stored) as { username: string; password: string };
    return parsed;
  };
}

async function getSecretValue(key: string): Promise<string | null> {
  // This is defined in secret.ipc.ts; we re-implement the same store
  // via electron's safeStorage + a tiny file in userData. Kept here as
  // a duplicate to keep the file self-contained.
  const { app } = await import('electron');
  const { promises: fs } = await import('node:fs');
  const { join } = await import('node:path');
  const file = join(app.getPath('userData'), 'secrets.json');
  try {
    const raw = await fs.readFile(file, 'utf8');
    const map = JSON.parse(raw) as Record<string, string>;
    return map[key] ?? null;
  } catch {
    return null;
  }
}
