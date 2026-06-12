/**
 * HostAdapter is the contract the renderer uses to talk to its host.
 * Two implementations live in `@gm-editor/renderer/host`:
 *  - `electron-adapter.ts`  -> talks to `window.gm` exposed by preload
 *  - `vscode-adapter.ts`    -> posts messages to a VSCode Webview
 *
 * The renderer never imports `electron` or `vscode` directly. All host
 * specific code is confined to the adapter implementations.
 */
import type {
  CloneRequest,
  CherryPickRequest,
  ConflictFile,
  ConflictState,
  DiffResult,
  GraphBuildOptions,
  GraphData,
  MergeRequest,
  RebaseReorderRequest,
  RebaseRequest,
  RepoAddRequest,
  RepoEntry,
  ResetRequest,
  StatusResult,
} from './git-types';
import type { CommitNode, StashEntry, TagRef, BranchRef, RemoteInfo, SubmoduleInfo } from './git-types';

/** Standard channel-based invoke pattern. */
export interface InvokeMap {
  // Repo registry
  'repo:list': () => RepoEntry[];
  'repo:add': (req: RepoAddRequest) => RepoEntry;
  'repo:remove': (id: string) => void;
  'repo:update': (entry: RepoEntry) => RepoEntry;

  // Basic git
  'git:status': (repoId: string) => StatusResult;
  'git:log': (repoId: string, opts?: { depth?: number; ref?: string }) => CommitNode[];
  'git:diff': (repoId: string, path?: string) => DiffResult[];
  'git:diff-file': (repoId: string, path: string, staged?: boolean) => DiffResult;
  'git:show': (repoId: string, sha: string) => { commit: CommitNode; diff: DiffResult[] };
  'git:stage': (repoId: string, paths: string[]) => StatusResult;
  'git:unstage': (repoId: string, paths: string[]) => StatusResult;
  'git:commit': (repoId: string, message: string) => { sha: string };
  'git:discard': (repoId: string, paths: string[]) => StatusResult;

  // Branches
  'branch:list': (repoId: string) => BranchRef[];
  'branch:create': (repoId: string, name: string, sha?: string) => BranchRef;
  'branch:delete': (repoId: string, name: string, force?: boolean) => void;
  'branch:checkout': (repoId: string, ref: string) => void;
  'branch:rename': (repoId: string, oldName: string, newName: string) => BranchRef;

  // Tags
  'tag:list': (repoId: string) => TagRef[];
  'tag:create': (repoId: string, name: string, sha?: string, message?: string) => TagRef;
  'tag:delete': (repoId: string, name: string) => void;

  // Stash
  'stash:list': (repoId: string) => StashEntry[];
  'stash:push': (repoId: string, message?: string) => StashEntry;
  'stash:pop': (repoId: string, index?: number) => void;
  'stash:apply': (repoId: string, index?: number) => void;
  'stash:drop': (repoId: string, index?: number) => void;

  // Remotes
  'remote:list': (repoId: string) => RemoteInfo[];
  'remote:add': (repoId: string, name: string, url: string) => RemoteInfo;
  'remote:remove': (repoId: string, name: string) => void;
  'remote:clone': (req: CloneRequest) => RepoEntry;
  'remote:fetch': (repoId: string, remote?: string) => void;
  'remote:pull': (repoId: string, remote?: string, branch?: string) => void;
  'remote:push': (repoId: string, remote?: string, branch?: string, setUpstream?: boolean) => void;

  // Merge / Rebase
  'merge:merge': (repoId: string, req: MergeRequest) => { ok: true } | { ok: false; conflict: ConflictState };
  'rebase:rebase': (repoId: string, req: RebaseRequest) => { ok: true } | { ok: false; conflict: ConflictState };
  'rebase:reorder': (repoId: string, req: RebaseReorderRequest) => { ok: true } | { ok: false; conflict: ConflictState };
  'rebase:continue': (repoId: string, files: ConflictFile[]) => { ok: true } | { ok: false; conflict: ConflictState };
  'rebase:abort': (repoId: string) => void;
  'rebase:skip': (repoId: string) => { ok: true } | { ok: false; conflict: ConflictState };
  'cherry-pick:cherry-pick': (repoId: string, req: CherryPickRequest) => { ok: true } | { ok: false; conflict: ConflictState };
  'cherry-pick:continue': (repoId: string, files: ConflictFile[]) => { ok: true } | { ok: false; conflict: ConflictState };
  'cherry-pick:abort': (repoId: string) => void;

  // Reset / Revert
  'reset:reset': (repoId: string, req: ResetRequest) => void;
  'revert:revert': (repoId: string, sha: string) => { sha: string };

  // Graph
  'graph:build': (repoId: string, opts?: GraphBuildOptions) => GraphData;

  // Submodule
  'submodule:list': (repoId: string) => SubmoduleInfo[];
  'submodule:update': (repoId: string, name?: string) => void;

  // File IO (for conflict resolution roundtrip)
  'fs:read-file': (repoId: string, path: string) => string;
  'fs:write-file': (repoId: string, path: string, content: string) => void;

  // Secrets
  'secret:get': (key: string) => string | null;
  'secret:set': (key: string, value: string) => void;
  'secret:delete': (key: string) => void;

  // Host UI (renderer -> host)
  'host:confirm': (opts: ConfirmOptions) => boolean;
  'host:message': (opts: MessageOptions) => void;
  'host:open-diff': (opts: OpenDiffOptions) => void;
  'host:open-external': (opts: { url: string }) => void;
}

export type InvokeChannel = keyof InvokeMap;
export type InvokePayload<C extends InvokeChannel> = Parameters<InvokeMap[C]>[0];
export type InvokeResult<C extends InvokeChannel> = Awaited<ReturnType<InvokeMap[C]>>;

export type HostKind = 'electron' | 'vscode' | 'web';

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmWord?: string;
  destructive?: boolean;
}

export interface MessageOptions {
  level: 'info' | 'warn' | 'error';
  text: string;
  /** Optional action button label */
  action?: string;
}

export interface OpenDiffOptions {
  title: string;
  leftLabel: string;
  rightLabel: string;
  leftContent: string;
  rightContent: string;
  /** For VSCode: path of the file (so vscode.diff can open at correct uri) */
  filePath?: string;
}

/**
 * The HostAdapter the renderer uses. Implementations wrap either
 * `window.gm` (Electron) or `acquireVsCodeApi()` (VSCode Webview).
 */
export interface HostAdapter {
  readonly kind: HostKind;
  invoke<C extends InvokeChannel>(channel: C, payload: InvokePayload<C>): Promise<InvokeResult<C>>;

  /** Subscribe to host-pushed events. Returns an unsubscribe function. */
  on(event: 'repo:changed' | 'graph:changed' | 'status:changed', handler: () => void): () => void;
  on(event: string, handler: (payload: unknown) => void): () => void;

  /** Show a confirmation dialog. */
  confirm(opts: ConfirmOptions): Promise<boolean>;

  /** Show a non-blocking message. */
  showMessage(opts: MessageOptions): void;

  /** Open a diff in the host's preferred viewer. */
  openDiff(opts: OpenDiffOptions): Promise<void>;

  /** Open an external URL in the user's default browser. */
  openExternal(url: string): void;

  /** Resolve a repo id to its display info (cached locally). */
  getRepo(id: string): RepoEntry | undefined;
}
