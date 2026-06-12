export * from './ipc-contract';
export * from './git-types';
export * from './errors';
export * from './adapter-types';

// Convenience aliases for code that uses shorter names
export type { BranchRef as BranchSummary } from './git-types';
export type { TagRef as TagSummary } from './git-types';
export type { StashEntry as StashItem } from './git-types';
export type { SubmoduleInfo } from './git-types';
export type { RemoteInfo as RemoteSummary } from './git-types';
export type { ConflictFile as ConflictFileContent } from './git-types';
export type { FileStatusEntry as FileStatusItem } from './git-types';
export type { Signature as AuthorInfo } from './git-types';
export type { CommitNode as CommitNodeType } from './git-types';
