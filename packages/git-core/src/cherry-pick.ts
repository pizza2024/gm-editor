import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { ConflictState } from './types';
import { requireRepo, type RepoHandle } from './repo';
import { collectConflicts } from './conflict';

export interface CherryPickRequest {
  shas: string[];
  noCommit?: boolean;
}

export type CherryPickOutcome = { ok: true } | { ok: false; conflict: ConflictState };

/**
 * Cherry-pick implementation. isomorphic-git 1.27.1 has no native
 * cherry-pick API, so we emulate it by replaying each commit's tree on
 * top of the current HEAD via `writeCommit`.
 */
export async function cherryPick(repoPath: string, req: CherryPickRequest): Promise<CherryPickOutcome> {
  const repo = await requireRepo(repoPath);
  try {
    for (const sha of req.shas) {
      const source = await git.readCommit({ fs, dir: repo.path, oid: sha });
      if (!source?.commit) {
        throw new GmError('COMMIT_NOT_FOUND', `Commit not found: ${sha}`);
      }
      const headSha = await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' });
      const newSha = await git.writeCommit({
        fs,
        dir: repo.path,
        commit: {
          ...source.commit,
          parent: [headSha],
        },
      });
      // Update HEAD to the new commit
      await git.writeRef({ fs, dir: repo.path, ref: 'HEAD', value: newSha, force: true });
    }
    return { ok: true };
  } catch (cause) {
    if (cause instanceof GmError) throw cause;
    const conflict = await collectConflicts(repo as RepoHandle, 'cherry-pick');
    if (conflict) return { ok: false, conflict };
    throw new GmError('UNKNOWN', `Cherry-pick failed: ${(cause as Error).message}`, { cause });
  }
}

export async function continueCherryPick(
  _repoPath: string,
  _files: Array<{ path: string; content: string }>,
): Promise<CherryPickOutcome> {
  throw new GmError('UNSUPPORTED_OPERATION', 'continueCherryPick: not yet implemented');
}

export async function abortCherryPick(_repoPath: string): Promise<void> {
  // No-op; manual cherry-pick doesn't have an in-progress state
}

void fs;
