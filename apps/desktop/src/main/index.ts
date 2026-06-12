import { app, BrowserWindow, shell } from 'electron';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { createWindow } from './window';
import { registerIpcHandlers } from './ipc';

app.whenReady().then(() => {
  electronApp.setAppUserModelId('dev.gm-editor.app');

  app.on('browser-window-created', (_event, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// In production, refuse navigation to external URLs from the renderer.
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event, url) => {
    const u = new URL(url);
    if (u.protocol !== 'file:' && u.host !== 'localhost:5173' && !is.dev) {
      void shell.openExternal(url).catch(() => {});
      event.preventDefault();
    }
  });
});
