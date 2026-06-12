import { ipcMain } from 'electron';
import { IPC, type GraphData, type GraphBuildOptions } from '@workspace/shared';
import * as gitCore from '@workspace/git-core';
import { ensureRepoExists } from './repo.ipc';

export function registerGraphIpc() {
  ipcMain.handle(
    IPC.GRAPH_BUILD,
    async (_e, payload: { repoId: string } & GraphBuildOptions): Promise<GraphData> => {
      const repo = await ensureRepoExists(payload.repoId);
      const { maxCommits, includeRemote, refs } = payload;
      return gitCore.walkerBuild(repo.path, {
        maxCommits,
        includeRemote,
        refs,
      });
    },
  );
}
