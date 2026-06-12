import type { HostAdapter } from '@workspace/shared';
import { createRoot } from 'react-dom/client';
import { App } from './App';

export interface MountOptions {
  /** Container element (defaults to #root) */
  container?: HTMLElement;
  /** Required: the host adapter implementation */
  adapter: HostAdapter;
}

export function mount(opts: MountOptions) {
  const container = opts.container ?? document.getElementById('root');
  if (!container) {
    throw new Error('gm-editor renderer: no container element found (expected #root or opts.container)');
  }
  // Expose adapter for downstream consumers (hooks, lib)
  // We set it on the global object so non-React code can import it.
  (globalThis as Record<string, unknown>).__GM_ADAPTER__ = opts.adapter;
  const root = createRoot(container);
  root.render(<App adapter={opts.adapter} />);
}
