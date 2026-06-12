/**
 * Lightweight type re-exports from the public @workspace/shared types.
 * We avoid re-declaring them so changes to shared types propagate.
 */
export type {
  CommitNode,
  FileStatusItem,
  BranchSummary,
  TagSummary,
  StashItem,
  SubmoduleInfo,
  RemoteSummary,
  ConflictFileContent,
  ConflictState,
  FileDiff,
  DiffHunk,
  ResetMode,
  CommitSummary,
  AuthorInfo,
} from '@workspace/shared';

export type RebaseMode = 'soft' | 'mixed' | 'hard' | 'merge' | 'ff-only' | 'no-ff';
export type RepoHandle = { path: string };
