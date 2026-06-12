import type {
  HostAdapter,
  InvokeChannel,
  InvokePayload,
  InvokeResult,
  ConfirmOptions,
  MessageOptions,
  OpenDiffOptions,
} from '@workspace/shared';

interface VsCodeApi {
  postMessage(message: unknown): void;
  setState(state: unknown): void;
  getState(): unknown;
}

declare global {
  interface Window {
    acquireVsCodeApi?: () => VsCodeApi;
    __VSCODE__?: boolean;
  }
}

class VsCodeHostAdapter implements HostAdapter {
  readonly kind = 'vscode' as const;
  private readonly api: VsCodeApi;
  private readonly pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private readonly listeners = new Map<string, Set<(p: unknown) => void>>();

  constructor() {
    if (!window.acquireVsCodeApi) {
      throw new Error('VSCode acquireVsCodeApi not available');
    }
    this.api = window.acquireVsCodeApi();

    // Listen for messages from extension host
    window.addEventListener('message', (e: MessageEvent) => {
      const data = e.data as { type: string; id?: string; result?: unknown; error?: { message: string }; payload?: unknown };
      if (data.type === 'invoke:result' && data.id) {
        const p = this.pending.get(data.id);
        if (p) {
          this.pending.delete(data.id);
          if (data.error) p.reject(new Error(data.error.message));
          else p.resolve(data.result);
        }
      } else if (data.type === 'event' && data.payload && typeof data.payload === 'object') {
        const ev = (data.payload as { event: string }).event;
        if (ev) {
          const set = this.listeners.get(ev);
          if (set) {
            for (const h of set) h(data.payload);
          }
        }
      }
    });
  }

  async invoke<C extends InvokeChannel>(channel: C, payload: InvokePayload<C>): Promise<InvokeResult<C>> {
    const id = `${channel}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.api.postMessage({ type: 'invoke', id, channel, payload });
    }) as Promise<InvokeResult<C>>;
  }

  on(event: string, handler: (payload: unknown) => void): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    return () => {
      set!.delete(handler);
      if (set!.size === 0) this.listeners.delete(event);
    };
  }

  async confirm(opts: ConfirmOptions): Promise<boolean> {
    return this.invoke('host:confirm', opts);
  }

  showMessage(opts: MessageOptions): void {
    this.invoke('host:message', opts).catch(() => {});
  }

  async openDiff(opts: OpenDiffOptions): Promise<void> {
    await this.invoke('host:open-diff', opts);
  }

  openExternal(url: string): void {
    this.invoke('host:open-external', { url }).catch(() => {});
  }

  getRepo(id: string) {
    // The extension host injects the repo list into the webview's initial state.
    const state = this.api.getState() as { repos?: unknown[] } | undefined;
    if (!state) return undefined;
    return (state.repos as Array<{ id: string }> | undefined)?.find((r) => r.id === id) as never;
  }
}

export function createVsCodeAdapter(): HostAdapter {
  return new VsCodeHostAdapter();
}
