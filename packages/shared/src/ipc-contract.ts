/**
 * IPC channel constants used by both main process and renderer.
 * Keep this list in sync with handlers registered on the host side.
 */
export const IPC = {
  // Repo registry (multi-repo management)
  REPO_LIST: 'repo:list',
  REPO_ADD: 'repo:add',
  REPO_REMOVE: 'repo:remove',
  REPO_UPDATE: 'repo:update',

  // Basic git operations
  STATUS: 'git:status',
  LOG: 'git:log',
  DIFF: 'git:diff',
  DIFF_FILE: 'git:diff-file',
  SHOW: 'git:show',
  STAGE: 'git:stage',
  UNSTAGE: 'git:unstage',
  COMMIT: 'git:commit',
  DISCARD: 'git:discard',

  // Branches
  BRANCH_LIST: 'branch:list',
  BRANCH_CREATE: 'branch:create',
  BRANCH_DELETE: 'branch:delete',
  BRANCH_CHECKOUT: 'branch:checkout',
  BRANCH_RENAME: 'branch:rename',

  // Tags
  TAG_LIST: 'tag:list',
  TAG_CREATE: 'tag:create',
  TAG_DELETE: 'tag:delete',

  // Stash
  STASH_LIST: 'stash:list',
  STASH_PUSH: 'stash:push',
  STASH_POP: 'stash:pop',
  STASH_APPLY: 'stash:apply',
  STASH_DROP: 'stash:drop',

  // Remotes
  REMOTE_LIST: 'remote:list',
  REMOTE_ADD: 'remote:add',
  REMOTE_REMOVE: 'remote:remove',
  CLONE: 'remote:clone',
  FETCH: 'remote:fetch',
  PULL: 'remote:pull',
  PUSH: 'remote:push',

  // Merge / Rebase
  MERGE: 'merge:merge',
  REBASE: 'rebase:rebase',
  REBASE_REORDER: 'rebase:reorder',
  REBASE_CONTINUE: 'rebase:continue',
  REBASE_ABORT: 'rebase:abort',
  REBASE_SKIP: 'rebase:skip',
  CHERRY_PICK: 'cherry-pick:cherry-pick',
  CHERRY_PICK_CONTINUE: 'cherry-pick:continue',
  CHERRY_PICK_ABORT: 'cherry-pick:abort',

  // Reset / Revert
  RESET: 'reset:reset',
  REVERT: 'revert:revert',

  // Graph data for @xyflow
  GRAPH_BUILD: 'graph:build',

  // Submodule
  SUBMODULE_LIST: 'submodule:list',
  SUBMODULE_UPDATE: 'submodule:update',

  // Conflict file IO (used by host's merge editor roundtrip)
  READ_FILE: 'fs:read-file',
  WRITE_FILE: 'fs:write-file',

  // Credentials
  SECRET_GET: 'secret:get',
  SECRET_SET: 'secret:set',
  SECRET_DELETE: 'secret:delete',

  // Host UI
  CONFIRM: 'host:confirm',
  MESSAGE: 'host:message',
  OPEN_DIFF: 'host:open-diff',
  OPEN_EXTERNAL: 'host:open-external',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];
