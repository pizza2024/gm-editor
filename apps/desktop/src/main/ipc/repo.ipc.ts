/**
 * Multi-repo registry backed by electron-store. Persists to userData.
 */
import Store from 'electron-store';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { IPC, GmError, type RepoEntry, type RepoAddRequest } from '@workspace/shared';
import { ipcMain } from 'electron';
import { isRepo } from '@workspace/git-core';

interface Schema {
  repos: RepoEntry[];
}

const store = new Store<Schema>({
  name: 'repos',
  defaults: { repos: [] },
});

export function getAllRepos(): RepoEntry[] {
  return store.get('repos');
}

export function addRepo(req: RepoAddRequest): RepoEntry {
  const absPath = path.resolve(req.path);
  const existing = getAllRepos().find((r) => r.path === absPath);
  if (existing) {
    // Touch lastOpenedAt and return
    const updated = { ...existing, lastOpenedAt: Date.now() };
    const list = getAllRepos().map((r) => (r.id === existing.id ? updated : r));
    store.set('repos', list);
    return updated;
  }
  const entry: RepoEntry = {
    id: randomUUID(),
    name: req.name ?? path.basename(absPath),
    path: absPath,
    lastOpenedAt: Date.now(),
  };
  store.set('repos', [...getAllRepos(), entry]);
  return entry;
}

export function removeRepo(id: string): void {
  store.set(
    'repos',
    getAllRepos().filter((r) => r.id !== id),
  );
}

export function updateRepo(entry: RepoEntry): RepoEntry {
  const list = getAllRepos().map((r) => (r.id === entry.id ? entry : r));
  store.set('repos', list);
  return entry;
}

export async function ensureRepoExists(id: string): Promise<RepoEntry> {
  const repo = getAllRepos().find((r) => r.id === id);
  if (!repo) throw new GmError('NOT_FOUND', `Repo not registered: ${id}`);
  // Verify the path still exists and is a repo
  try {
    const stat = await fs.stat(repo.path);
    if (!stat.isDirectory()) {
      throw new GmError('NOT_FOUND', `Repo path is not a directory: ${repo.path}`);
    }
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new GmError('NOT_FOUND', `Repo path no longer exists: ${repo.path}`);
    }
    throw cause;
  }
  if (!(await isRepo(repo.path))) {
    throw new GmError('NOT_A_REPO', `Not a git repository: ${repo.path}`);
  }
  return repo;
}

export function registerRepoIpc() {
  ipcMain.handle(IPC.REPO_LIST, () => getAllRepos());
  ipcMain.handle(IPC.REPO_ADD, async (_e, req: RepoAddRequest) => addRepo(req));
  ipcMain.handle(IPC.REPO_REMOVE, async (_e, id: string) => removeRepo(id));
  ipcMain.handle(IPC.REPO_UPDATE, async (_e, entry: RepoEntry) => updateRepo(entry));
}
