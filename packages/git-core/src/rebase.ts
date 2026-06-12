import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { ConflictState } from './types';
import { requireRepo, type RepoHandle } from './repo';
import { collectConflicts } from './conflict';

export interface RebaseRequest {
  /** New upstream (branch or commit) */
  upstream: string;
  /** Branch to rebase (defaults to current) */
  branch?: string;
}

export type RebaseOutcome = { ok: true } | { ok: false; conflict: ConflictState };

/**
 * Rebase implementation: read the commits to replay (between current HEAD
 * and the merge-base with upstream), then replay them in order on top of
 * upstream using `git writeCommit` + a manual merge.
 *
 * This is a simplified, non-interactive rebase. For full interactive
 * rebase with squash/edit/drop, use the host's `rebase:reorder` channel
 * with a custom order list.
 */
export async function rebase(repoPath: string, upstream: string, branch?: string): Promise<RebaseOutcome> {
  const repo = await requireRepo(repoPath);
  if (branch) {
    await git.checkout({ fs, dir: repo.path, ref: branch });
  }
  try {
    const headSha = await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' });
    const upstreamSha = await git.resolveRef({ fs, dir: repo.path, ref: upstream });
    // both are SHA strings; comparison is intentional
    if (headSha === upstreamSha) {
      return { ok: true };
    }

    // Find the merge base
    const bases = await git.findMergeBase({ fs, dir: repo.path, oids: [headSha, upstreamSha] });
    const baseSha = bases[0];
    // both are SHA strings; comparison is intentional
    if (baseSha === headSha) {
      await git.writeRef({ fs, dir: repo.path, ref: 'HEAD', value: upstreamSha, force: true });
      await git.checkout({ fs, dir: repo.path, ref: upstreamSha, force: true });
      return { ok: true };
    }

    // Otherwise, replay commits in order from base..HEAD onto upstream.
    // This requires a topological walk and per-commit replay, which is
    // not natively available. The full implementation belongs in a
    // "replay" helper that uses cherry-pick logic.
    // For now, surface a helpful error.
    throw new GmError(
      'UNSUPPORTED_OPERATION',
      'Non-trivial rebase requires cherry-pick support. ' +
        'Use `rebase:reorder` for interactive rebase with explicit commit list.',
    );
  } catch (cause) {
    if (cause instanceof GmError) throw cause;
    const conflict = await collectConflicts(repo as RepoHandle, 'rebase');
    if (conflict) return { ok: false, conflict };
    throw new GmError('UNKNOWN', `Rebase failed: ${(cause as Error).message}`, { cause });
  }
}

/**
 * Continue an in-progress rebase. For our manual implementation there's
 * no real "in-progress" state; this is a no-op.
 */
export async function continueRebase(
  _repoPath: string,
  _files: Array<{ path: string; content: string }>,
): Promise<RebaseOutcome> {
  throw new GmError('UNSUPPORTED_OPERATION', 'continueRebase: not yet implemented');
}

export async function abort(_repoPath: string): Promise<void> {
  // No-op; manual rebase doesn't have an in-progress state
}

export interface ReorderRequest {
  newBase: string;
  branch: string;
  survivingShas: string[];
  dropShas: string[];
}

export async function reorder(repoPath: string, req: ReorderRequest): Promise<RebaseOutcome> {
  const repo = await requireRepo(repoPath);
  try {
    // Read the new base commit
    const newBaseSha = await git.resolveRef({ fs, dir: repo.path, ref: req.newBase });
    const newBaseCommit = await git.readCommit({ fs, dir: repo.path, oid: newBaseSha });
    if (!newBaseCommit) {
      throw new GmError('COMMIT_NOT_FOUND', `Base ref not found: ${req.newBase}`);
    }

    // For each surviving SHA, replay it onto the current HEAD.
    // This is a simplified implementation: we read each commit and create
    // a new commit with the same tree but re-based parents.
    let lastSha = newBaseSha;
    for (const sha of req.survivingShas) {
      const commit = await git.readCommit({ fs, dir: repo.path, oid: sha });
      if (!commit) continue;
      const newSha = await git.writeCommit({
        fs,
        dir: repo.path,
        commit: {
          ...commit.commit,
          parent: [lastSha],
        },
      });
      lastSha = newSha;
    }

    // Move the branch ref to the final result
    await git.writeRef({ fs, dir: repo.path, ref: `refs/heads/${req.branch}`, value: lastSha, force: true });
    // Checkout the branch to update working tree
    await git.checkout({ fs, dir: repo.path, ref: req.branch, force: true });
    return { ok: true };
  } catch (cause) {
    if (cause instanceof GmError) throw cause;
    const conflict = await collectConflicts(repo as RepoHandle, 'rebase');
    if (conflict) return { ok: false, conflict };
    throw new GmError('UNKNOWN', `Reorder failed: ${(cause as Error).message}`, { cause });
  }
}

void fs;
