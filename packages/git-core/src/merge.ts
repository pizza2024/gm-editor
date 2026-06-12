import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { ConflictState } from './types';
import { requireRepo, type RepoHandle } from './repo';
import { collectConflicts } from './conflict';

export type MergeMode = 'merge' | 'ff-only' | 'no-ff';

export interface MergeRequest {
  source: string;
  target?: string;
  mode?: MergeMode;
  message?: string;
}

export type MergeOutcome = { ok: true } | { ok: false; conflict: ConflictState };

export async function merge(repoPath: string, req: MergeRequest): Promise<MergeOutcome> {
  const repo = await requireRepo(repoPath);

  if (req.target) {
    try {
      await git.checkout({ fs, dir: repo.path, ref: req.target });
    } catch (cause) {
      throw new GmError('UNKNOWN', `Failed to checkout target ${req.target}`, { cause });
    }
  }

  const ourSha = await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' });
  const theirSha = await git.resolveRef({ fs, dir: repo.path, ref: req.source });

  // `ours` is always a single SHA (string); `theirs` is the resolved SHA
  if (ourSha === theirSha) {
    return { ok: true };
  }

  try {
    if (req.mode === 'ff-only') {
      const ancestors = await git.findMergeBase({ fs, dir: repo.path, oids: [ourSha, theirSha] });
      const ancestor = ancestors[0];
      if (ancestor !== ourSha) {
        throw new GmError('UNKNOWN', 'Fast-forward only requested but not possible');
      }
      await git.writeRef({ fs, dir: repo.path, ref: 'HEAD', value: theirSha, force: true });
      await git.checkout({ fs, dir: repo.path, ref: theirSha, force: true });
      return { ok: true };
    }

    const mode: MergeMode = req.mode ?? 'merge';
    // After the ff-only early return, mode is 'merge' | 'no-ff'.
    const fastForward = mode !== 'no-ff';
    await git.merge({
      fs,
      dir: repo.path,
      ours: ourSha,
      theirs: theirSha,
      fastForward,
      message: req.message,
    });
    return { ok: true };
  } catch (cause) {
    const c = cause as { code?: string };
    if (c.code === 'MergeNotSupportedError' || (cause as Error).message?.includes('conflict')) {
      const conflict = await collectConflicts(repo as RepoHandle, 'merge');
      if (conflict) return { ok: false, conflict };
    }
    throw new GmError('UNKNOWN', `Merge failed: ${(cause as Error).message}`, { cause });
  }
}

export async function continueMerge(
  _repoPath: string,
  _files: Array<{ path: string; content: string }>,
): Promise<MergeOutcome> {
  throw new GmError('UNSUPPORTED_OPERATION', 'continueMerge: not yet implemented');
}

export async function abortMerge(repoPath: string): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    await git.abortMerge({ fs, dir: repo.path });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Merge abort failed: ${(cause as Error).message}`, { cause });
  }
}

void fs;
