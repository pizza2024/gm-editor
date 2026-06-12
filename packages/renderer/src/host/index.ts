/**
 * Factory that returns the appropriate HostAdapter for the current host.
 */
import type { HostAdapter, HostKind } from '@workspace/shared';
import { createElectronAdapter } from './electron-adapter';
import { createVsCodeAdapter } from './vscode-adapter';
import type { ElectronBridge } from './electron-bridge';

export function createAdapter(): HostAdapter {
  if (typeof window === 'undefined') {
    throw new Error('gm-editor renderer: must run in a browser context');
  }
  const w = window as unknown as { gm?: ElectronBridge; __VSCODE__?: boolean };
  if (w.gm && w.gm.kind === 'electron') {
    return createElectronAdapter(w.gm);
  }
  if (w.__VSCODE__ || typeof w.gm !== 'undefined' && w.gm.kind !== 'electron') {
    // Will be re-detected by vscode-adapter using acquireVsCodeApi
  }
  if (
    typeof (window as unknown as { acquireVsCodeApi?: unknown }).acquireVsCodeApi === 'function'
  ) {
    return createVsCodeAdapter();
  }
  throw new Error(
    'gm-editor renderer: no host adapter detected. Are you running inside Electron or a VSCode Webview?',
  );
}

export function detectKind(): HostKind | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { gm?: { kind: HostKind }; __VSCODE__?: boolean };
  if (w.gm) return w.gm.kind;
  if (w.__VSCODE__) return 'vscode';
  return null;
}

export { createElectronAdapter, createVsCodeAdapter };
export type { ElectronBridge };
