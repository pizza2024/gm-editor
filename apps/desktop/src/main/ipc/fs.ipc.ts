import { ipcMain } from 'electron';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { IPC } from '@workspace/shared';
import { ensureRepoExists } from './repo.ipc';

export function registerFsIpc() {
  ipcMain.handle(IPC.READ_FILE, async (_e, payload: { repoId: string; path: string }) => {
    const repo = await ensureRepoExists(payload.repoId);
    const full = join(repo.path, payload.path);
    return fs.readFile(full, 'utf8');
  });

  ipcMain.handle(
    IPC.WRITE_FILE,
    async (_e, payload: { repoId: string; path: string; content: string }) => {
      const repo = await ensureRepoExists(payload.repoId);
      const full = join(repo.path, payload.path);
      await fs.mkdir(join(full, '..'), { recursive: true });
      await fs.writeFile(full, payload.content, 'utf8');
    },
  );
}
