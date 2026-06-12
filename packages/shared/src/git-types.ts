// ===== Branches & Refs =====

export interface BranchRef {
  name: string;
  ref: string;
  sha: string;
  isCurrent: boolean;
  isRemote: boolean;
  upstream?: string;
  ahead?: number;
  behind?: number;
}

export interface TagRef {
  name: string;
  sha: string;
  message?: string;
  tagger?: Signature;
}

export interface Signature {
  name: string;
  email: string;
  timestamp: number;
}

// ===== Commits =====

export interface CommitNode {
  sha: string;
  parents: string[];
  author: Signature;
  committer: Signature;
  message: string;
  tree: string;
}

export interface CommitWithRefs extends CommitNode {
  branches: string[];
  tags: string[];
}

// ===== Status / Working Tree =====

export type FileStatus =
  | 'added'
  | 'modified'
  | 'deleted'
  | 'renamed'
  | 'copied'
  | 'untracked'
  | 'ignored'
  | 'conflicted'
  | 'type-changed';

export interface FileStatusEntry {
  path: string;
  status: FileStatus;
  /** When status === 'renamed' | 'copied' */
  oldPath?: string;
  /** Staged vs working tree */
  staged: boolean;
}

export interface StatusResult {
  branch: string | null;
  tracking?: { upstream: string; ahead: number; behind: number };
  files: FileStatusEntry[];
  conflicted: string[];
}

export interface DiffResult {
  /** Path of the file */
  path: string;
  /** Old content hash (or empty for new files) */
  oldSha: string;
  /** New content hash (or empty for deleted files) */
  newSha: string;
  /** Unified diff text */
  patch: string;
  /** Whether this is a binary file */
  binary: boolean;
  /** Stats: lines added/removed */
  additions: number;
  deletions: number;
}

// ===== Remotes =====

export interface RemoteInfo {
  name: string;
  url: string;
  fetchRefspec?: string;
  pushRefspec?: string;
}

export interface CloneRequest {
  url: string;
  targetDir: string;
  /** Optional reference name to checkout after clone */
  ref?: string;
  /** Depth for shallow clone; 0 means full */
  depth?: number;
}

// ===== Merge / Rebase / Conflict =====

export type MergeMode = 'merge' | 'rebase' | 'ff-only' | 'no-ff';

export interface MergeRequest {
  /** Source branch or commit SHA to merge from */
  source: string;
  /** Target branch (defaults to current) */
  target?: string;
  mode: MergeMode;
  message?: string;
}

export interface RebaseRequest {
  /** New upstream */
  upstream: string;
  /** Optional new HEAD; if omitted, current HEAD is moved */
  branch?: string;
  /** If true, start interactive rebase (with reorder/squash) */
  interactive?: boolean;
}

export interface RebaseReorderRequest {
  /** Original commits in current branch, in original order */
  originalShas: string[];
  /** New order of SHAs (subset of original + insertion index) */
  newOrder: string[];
}

export interface CherryPickRequest {
  /** SHAs to cherry-pick, in order */
  shas: string[];
  /** If true, commit even if original commit had a different identity */
  noCommit?: boolean;
}

export interface ResetRequest {
  /** Target commit SHA */
  sha: string;
  mode: 'soft' | 'mixed' | 'hard';
}

export type ResetMode = 'soft' | 'mixed' | 'hard';

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: Array<{ type: ' ' | '+' | '-'; content: string }>;
}

export interface FileDiff {
  path: string;
  oldSha: string;
  newSha: string;
  binary: boolean;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
  patch: string;
}

export interface CommitSummary {
  sha: string;
  parents: string[];
  author: Signature;
  committer: Signature;
  message: string;
}

export type CommitAuthor = Signature;


export interface ConflictFile {
  path: string;
  /** Three-way content for the merge editor */
  base: string;
  ours: string;
  theirs: string;
  /** Result after user resolution; the host writes this back */
  resolved?: string;
  /** True when host's merge editor has been opened */
  isResolved?: boolean;
}

export interface ConflictState {
  /** Operation that produced the conflict: merge | rebase | cherry-pick */
  operation: 'merge' | 'rebase' | 'cherry-pick';
  files: ConflictFile[];
}

// ===== Stash =====

export interface StashEntry {
  index: number;
  sha: string;
  message: string;
  author: Signature;
  branches: string[];
}

// ===== Submodule =====

export interface SubmoduleInfo {
  name: string;
  path: string;
  url: string;
  sha: string;
}

// ===== Graph (for @xyflow) =====

export interface GraphNodeData {
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  authorEmail: string;
  timestamp: number;
  /** Branch names pointing at this commit */
  branches: string[];
  /** Tag names pointing at this commit */
  tags: string[];
  /** Whether this is the current HEAD */
  isHead: boolean;
  /** Parents of this commit */
  parents: string[];
}

export interface GraphEdgeData {
  source: string;
  target: string;
  /** Branch label when source has multiple parents (octopus) */
  label?: string;
}

export interface GraphBuildOptions {
  /** Max number of commits to include */
  maxCommits?: number;
  /** Include remote-only refs */
  includeRemote?: boolean;
  /** Only commits reachable from these refs (defaults to all local branches) */
  refs?: string[];
}

export interface GraphData {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  head: string | null;
}

// ===== Repo registry =====

export interface RepoEntry {
  id: string;
  /** Display name */
  name: string;
  /** Absolute path on disk */
  path: string;
  /** Last opened timestamp */
  lastOpenedAt: number;
  /** Optional color tag for the sidebar */
  color?: string;
  /** Default remote name (e.g. 'origin') */
  defaultRemote?: string;
}

export interface RepoAddRequest {
  path: string;
  name?: string;
}
