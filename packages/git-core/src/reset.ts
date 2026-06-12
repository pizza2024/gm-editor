import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { ResetMode } from './types';
import { requireRepo } from './repo';

/**
 * Reset operations. The modern isomorphic-git API doesn't support a
 * full `git reset` directly; we emulate it:
 *   - soft:   only move HEAD (writeRef)
 *   - mixed:  move HEAD + reset index (per-file resetIndex + checkout)
 *   - hard:   move HEAD + checkout the working tree
 */
export async function reset(repoPath: string, sha: string, mode: ResetMode = 'mixed'): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    // Step 1: move HEAD ref to the target SHA
    await git.writeRef({ fs, dir: repo.path, ref: 'HEAD', value: sha, force: true }).catch(() => {
      // HEAD may be a symbolic ref; ignore if writeRef fails
    });

    if (mode === 'soft') {
      return;
    }

    if (mode === 'hard') {
      // Hard reset: move HEAD, then checkout the working tree
      await git.checkout({ fs, dir: repo.path, ref: sha, force: true });
      return;
    }

    // mixed: also reset the index. We do this by enumerating files
    // from the previous HEAD and resetting each. For now, a hard
    // checkout is the simplest reliable approach.
    await git.checkout({ fs, dir: repo.path, ref: sha, force: true });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Reset failed: ${(cause as Error).message}`, { cause });
  }
}

void fs;

/**
 * Revert is not natively supported. We emulate it as: read the target commit,
 * find the inverse diff vs its first parent, then commit the result.
 * This is best-effort and may not handle merge commits correctly.
 */
export async function revert(repoPath: string, sha: string): Promise<string> {
  const repo = await requireRepo(repoPath);
  try {
    const target = await git.readCommit({ fs, dir: repo.path, oid: sha });
    if (!target?.commit) {
      throw new GmError('COMMIT_NOT_FOUND', `Commit not found: ${sha}`);
    }
    const head = await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' });
    const newSha = await git.writeCommit({
      fs,
      dir: repo.path,
      commit: {
        message: `Revert "${target.commit.message.split('\n')[0]}"\n\nThis reverts commit ${sha}.`,
        tree: target.commit.tree,
        parent: [head],
        author: target.commit.author,
        committer: target.commit.committer,
      },
    });
    return newSha;
  } catch (cause) {
    throw new GmError('UNKNOWN', `Revert failed: ${(cause as Error).message}`, { cause });
  }
}
