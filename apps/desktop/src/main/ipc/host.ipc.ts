import { ipcMain, dialog, BrowserWindow } from 'electron';
import { IPC, type ConfirmOptions, type OpenDiffOptions } from '@workspace/shared';

/**
 * Host-level UI actions that the renderer can request. In Electron we use
 * native dialogs (dialog.showMessageBox). In VSCode, the host implements
 * these via the VSCode UI API.
 */
export function registerHostIpc() {
  ipcMain.handle(
    IPC.CONFIRM,
    async (event, opts: ConfirmOptions): Promise<boolean> => {
      const win = BrowserWindow.fromWebContents(event.sender);
      const buttons = opts.destructive ? ['Cancel', opts.confirmWord ?? 'Confirm'] : ['OK'];
      if (!opts.destructive && opts.confirmWord) buttons[0] = 'Cancel';
      const result = await dialog.showMessageBox(win!, {
        type: opts.destructive ? 'warning' : 'question',
        title: opts.title,
        message: opts.title,
        detail: opts.body,
        buttons,
        defaultId: 0,
        cancelId: 0,
      });
      return result.response === 1;
    },
  );

  ipcMain.handle(IPC.OPEN_DIFF, async (event, opts: OpenDiffOptions) => {
    // The actual diff view is rendered in the renderer (Monaco) using these
    // contents. The Monaco component is mounted in the renderer; we just
    // forward to a renderer-side event so a top-level <DiffOverlay> can
    // pop up. Implementation lives in the renderer's app.
    event.sender.send('host:show-diff', opts);
  });
}
