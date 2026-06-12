import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { FileStatusItem } from './types';
import { requireRepo } from './repo';

export async function status(repoPath: string): Promise<{
  branch: string | null;
  files: FileStatusItem[];
  conflicted: string[];
}> {
  const repo = await requireRepo(repoPath);
  const matrix = await git.statusMatrix({ fs, dir: repo.path });

  const files: FileStatusItem[] = [];
  const conflicted: string[] = [];

  // StatusMatrix row: [filepath, HEAD (0 absent / 1 present), WORKDIR (0/1/2), STAGE (0/1/2/3)]
  for (const [filepath, head, workdir, stage] of matrix) {
    let status: FileStatusItem['status'] = 'modified';
    let staged = false;

    if (head === 0 && workdir === 2) {
      // New in working tree
      status = 'untracked';
    } else if (head === 0 && workdir === 0) {
      // Absent from both, treat as ignored (shouldn't happen in normal use)
      status = 'ignored';
    } else if (workdir === 0 && stage === 0 && head === 1) {
      // Was tracked, now deleted
      status = 'deleted';
    } else if (head === 0 && stage === 1 && workdir !== 0) {
      // Newly added (intent-to-add or staged add)
      status = 'added';
      staged = stage === 1;
    } else if (stage !== head) {
      // Index differs from HEAD = staged change
      status = 'modified';
      staged = true;
    } else if (workdir !== head) {
      // Working tree differs from HEAD
      status = 'modified';
    } else {
      status = 'modified';
    }

    // Conflict: stage === 1 (unmerged) and workdir non-zero
    if (stage === 1 && (workdir === 1 || workdir === 2)) {
      conflicted.push(filepath);
      status = 'conflicted';
    }

    if (status === 'ignored') continue;

    files.push({ path: filepath, status, staged });
  }

  let branch: string | null = null;
  try {
    const ref = await git.currentBranch({ fs, dir: repo.path });
    branch = ref && ref !== 'HEAD' ? ref.replace(/^refs\/heads\//, '') : null;
  } catch {
    branch = null;
  }

  return { branch, files, conflicted };
}

export async function getCurrentBranch(repoPath: string): Promise<string | null> {
  const repo = await requireRepo(repoPath);
  try {
    const ref = await git.currentBranch({ fs, dir: repo.path });
    return ref && ref !== 'HEAD' ? ref.replace(/^refs\/heads\//, '') : null;
  } catch {
    return null;
  }
}

export async function stageFiles(repoPath: string, paths: string[]): Promise<void> {
  const repo = await requireRepo(repoPath);
  if (paths.length === 0) return;
  try {
    for (const p of paths) {
      await git.add({ fs, dir: repo.path, filepath: p });
    }
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to stage: ${(cause as Error).message}`, { cause });
  }
}

export async function unstageFiles(repoPath: string, paths: string[]): Promise<void> {
  const repo = await requireRepo(repoPath);
  if (paths.length === 0) return;
  try {
    for (const p of paths) {
      await git.resetIndex({ fs, dir: repo.path, filepath: p });
    }
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to unstage: ${(cause as Error).message}`, { cause });
  }
}

export async function discardChanges(repoPath: string, paths: string[]): Promise<void> {
  const repo = await requireRepo(repoPath);
  for (const p of paths) {
    try {
      await git.checkout({ fs, dir: repo.path, filepaths: [p], force: true });
    } catch (cause) {
      throw new GmError('IO_ERROR', `Failed to discard ${p}: ${(cause as Error).message}`, { cause });
    }
  }
}

void fs;
