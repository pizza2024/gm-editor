/**
 * IPC registration entry point. Splits handlers by domain to keep files
 * small and tests focused.
 */
import { ipcMain, dialog, shell, safeStorage } from 'electron';
import { IPC } from '@workspace/shared';
import { registerRepoIpc } from './repo.ipc';
import { registerGitIpc } from './git.ipc';
import { registerRemoteIpc } from './remote.ipc';
import { registerGraphIpc } from './graph.ipc';
import { registerSecretIpc } from './secret.ipc';
import { registerFsIpc } from './fs.ipc';
import { registerHostIpc } from './host.ipc';

export function registerIpcHandlers() {
  registerRepoIpc();
  registerGitIpc();
  registerRemoteIpc();
  registerGraphIpc();
  registerSecretIpc();
  registerFsIpc();
  registerHostIpc();

  // Generic fallback: surface unknown channels as errors.
  ipcMain.handle(IPC.MESSAGE, async (_e, opts: { level: string; text: string }) => {
    if (opts.level === 'error') console.error('[renderer]', opts.text);
    else if (opts.level === 'warn') console.warn('[renderer]', opts.text);
    else console.info('[renderer]', opts.text);
  });

  ipcMain.handle(IPC.OPEN_EXTERNAL, async (_e, payload: { url: string }) => {
    await shell.openExternal(payload.url).catch(() => {});
  });
}

// Re-export the dialog module so host.ipc can use it for confirm()
export { dialog, safeStorage };
