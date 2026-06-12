import type {
  HostAdapter,
  InvokeChannel,
  InvokePayload,
  InvokeResult,
  ConfirmOptions,
  MessageOptions,
  OpenDiffOptions,
} from '@workspace/shared';
import type { ElectronBridge } from './electron-bridge';

class ElectronHostAdapter implements HostAdapter {
  readonly kind = 'electron' as const;

  constructor(private readonly bridge: ElectronBridge) {}

  async invoke<C extends InvokeChannel>(
    channel: C,
    payload: InvokePayload<C>,
  ): Promise<InvokeResult<C>> {
    return (await this.bridge.invoke(channel, payload)) as InvokeResult<C>;
  }

  on(event: string, handler: (payload: unknown) => void): () => void {
    return this.bridge.on(event, handler);
  }

  async confirm(opts: ConfirmOptions): Promise<boolean> {
    return this.bridge.confirm({
      title: opts.title,
      body: opts.body,
      confirmWord: opts.confirmWord,
      destructive: opts.destructive,
    });
  }

  showMessage(opts: MessageOptions): void {
    this.bridge.showMessage({ level: opts.level, text: opts.text });
  }

  async openDiff(opts: OpenDiffOptions): Promise<void> {
    // The Electron host uses Monaco diff editor; the renderer hands the
    // diff data off via a special invoke. The Monaco component is
    // mounted by the renderer; here we just signal intent.
    await this.bridge.invoke('host:open-diff', opts);
  }

  openExternal(url: string): void {
    this.bridge.openExternal(url);
  }

  getRepo(id: string) {
    return this.bridge.getRepo(id) as never;
  }
}

export function createElectronAdapter(bridge: ElectronBridge): HostAdapter {
  return new ElectronHostAdapter(bridge);
}
