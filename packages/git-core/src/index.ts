// ===== Types =====
export * from './types';

// ===== Repo (no conflicts) =====
export { isRepo, requireRepo, init, head, currentBranch, resolveRef, normalizeSha } from './repo';

// ===== Status (no conflicts with names) =====
export { status, getCurrentBranch, stageFiles, unstageFiles, discardChanges } from './status';

// ===== Commit (no conflicts) =====
export { commit, getCommit, commitLog } from './commit';

// ===== Branch (export with namespacing to avoid conflicts) =====
export {
  list as branchList,
  create as branchCreate,
  checkout as branchCheckout,
  remove as branchRemove,
  rename as branchRename,
  isValidBranchName,
} from './branch';

// ===== Tag =====
export { list as tagList, create as tagCreate, remove as tagRemove } from './tag';

// ===== Stash =====
export {
  list as stashList,
  push as stashPush,
  pop as stashPop,
  apply as stashApply,
  drop as stashDrop,
} from './stash';

// ===== Remote =====
export {
  list as remoteList,
  add as remoteAdd,
  remove as remoteRemove,
  clone as remoteClone,
  fetch as remoteFetch,
  pull as remotePull,
  push as remotePush,
} from './remote';

// ===== Submodule =====
export { list as submoduleList, update as submoduleUpdate } from './submodule';

// ===== Walker =====
export { build as walkerBuild } from './walker';

// ===== Rebase =====
export {
  rebase as rebaseRebase,
  reorder as rebaseReorder,
  abort as rebaseAbort,
  continueRebase,
} from './rebase';

// ===== Merge =====
export { merge as mergeMerge, continueMerge, abortMerge } from './merge';

// ===== Cherry-pick =====
export {
  cherryPick as cherryPickPick,
  continueCherryPick,
  abortCherryPick,
} from './cherry-pick';

// ===== Reset / Revert =====
export { reset as resetReset, revert as revertRevert } from './reset';

// ===== Auth =====
export { fromMap, noAuth } from './auth';
export type { Credentials, AuthCallback } from './auth';

// ===== Conflict =====
export { collectConflicts, writeResolvedFile } from './conflict';

// ===== Diff =====
export { diffFile, diffStrings, readWorkingFile, writeWorkingFile } from './diff';
