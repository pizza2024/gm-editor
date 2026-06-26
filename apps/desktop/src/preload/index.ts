import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC,
  type ConfirmOptions,
  type MessageOptions,
  type OpenDiffOptions,
} from '@workspace/shared';

/**
 * Preload script. Exposes a tightly-scoped `window.gm` API to the renderer.
 * The renderer never touches `ipcRenderer` directly; all access goes
 * through this bridge.
 */
const api = {
  kind: 'electron' as const,
  invoke(channel: string, payload?: unknown): Promise<unknown> {
    return ipcRenderer.invoke(channel, payload);
  },
  send(channel: string, payload?: unknown): void {
    void ipcRenderer.send(channel, payload);
  },
  // Convenience for window actions (min/max/close)
  winInvoke(action: string): void {
    void ipcRenderer.send('win:invoke', action);
  },
  on(channel: string, handler: (payload: unknown) => void): () => void {
    const wrapped = (_e: unknown, payload: unknown) => handler(payload);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  confirm(opts: ConfirmOptions): Promise<boolean> {
    return ipcRenderer.invoke(IPC.CONFIRM, opts);
  },
  showMessage(opts: MessageOptions): void {
    void ipcRenderer.invoke(IPC.MESSAGE, opts);
  },
  openDiff(opts: OpenDiffOptions): Promise<void> {
    return ipcRenderer.invoke(IPC.OPEN_DIFF, opts);
  },
  openExternal(url: string): void {
    void ipcRenderer.invoke(IPC.OPEN_EXTERNAL, { url });
  },
  getRepo(_id: string): unknown {
    return undefined; // not needed in Electron (the renderer holds the list)
  },
} as const;

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('gm', api);
  } catch (error) {
    console.error('Failed to expose gm bridge', error);
  }
} else {
  // Fallback for non-isolated contexts (e.g. tests)
  (window as unknown as { gm: typeof api }).gm = api;
}

export type GmApi = typeof api;

// dev watch ping: touch to trigger rebuild
// dev watch ping 2: trigger rebuild restart test
