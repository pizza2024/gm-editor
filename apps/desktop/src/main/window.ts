import { app, BrowserWindow, shell } from 'electron';
import { electronApp, is } from '@electron-toolkit/utils';
import { join } from 'node:path';
import { buildCspHeader } from './security/csp';

const isDev = is.dev;

export function createWindow(): BrowserWindow {
  const isMac = process.platform === 'darwin';
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    autoHideMenuBar: !isDev,
    // Use native frame on Windows/Linux for standard window controls and dragging
    frame: !isMac,
    titleBarStyle: isMac ? 'hidden' : undefined,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: !isDev, // dev: off (Vite HMR); prod: on
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  win.on('ready-to-show', () => {
    win.show();
  });

  win.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url);
    return { action: 'deny' };
  });

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
    if (!isDev) {
      // Production CSP: only set when serving the bundled HTML, not in dev
      win.webContents.session.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [buildCspHeader()],
          },
        });
      });
    }
  }

  return win;
}

void electronApp;
void app;
