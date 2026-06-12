import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { BranchSummary } from './types';
import { requireRepo, type RepoHandle } from './repo';

export async function list(repoPath: string): Promise<BranchSummary[]> {
  const repo = await requireRepo(repoPath);
  const result: BranchSummary[] = [];

  let current: string | null = null;
  try {
    const ref = await git.currentBranch({ fs, dir: repo.path });
    current = ref && ref !== 'HEAD' ? ref.replace(/^refs\/heads\//, '') : null;
  } catch {
    current = null;
  }

  try {
    const localBranches = await git.listBranches({ fs, dir: repo.path });
    for (const name of localBranches) {
      const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/heads/${name}` });
      result.push({
        name,
        ref: `refs/heads/${name}`,
        sha,
        isCurrent: name === current,
        isRemote: false,
      });
    }
  } catch {
    // empty repo
  }

  try {
    const remoteBranches = await git.listBranches({ fs, dir: repo.path, remote: 'origin' });
    for (const name of remoteBranches) {
      const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/remotes/origin/${name}` });
      result.push({
        name,
        ref: `refs/remotes/origin/${name}`,
        sha,
        isCurrent: false,
        isRemote: true,
      });
    }
  } catch {
    // no remote
  }

  return result;
}

export async function create(
  repoPath: string,
  name: string,
  sha?: string,
  checkout = false,
): Promise<BranchSummary> {
  const repo = await requireRepo(repoPath);
  if (!isValidBranchName(name)) {
    throw new GmError('UNKNOWN', `Invalid branch name: ${name}`);
  }
  try {
    await git.branch({ fs, dir: repo.path, ref: name, object: sha, checkout });
    const resolvedSha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/heads/${name}` });
    return {
      name,
      ref: `refs/heads/${name}`,
      sha: resolvedSha,
      isCurrent: checkout,
      isRemote: false,
    };
  } catch (cause) {
    if ((cause as Error).message?.includes('already exists')) {
      throw new GmError('UNKNOWN', `Branch ${name} already exists`, { cause });
    }
    throw new GmError('UNKNOWN', `Failed to create branch: ${(cause as Error).message}`, { cause });
  }
}

export async function checkout(repoPath: string, ref: string): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    const sha = await git.resolveRef({ fs, dir: repo.path, ref });
    await git.checkout({ fs, dir: repo.path, ref: sha });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to checkout ${ref}: ${(cause as Error).message}`, { cause });
  }
}

export async function remove(repoPath: string, name: string, _force = false): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    await git.deleteBranch({ fs, dir: repo.path, ref: name });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to delete branch: ${(cause as Error).message}`, { cause });
  }
}

export async function rename(repoPath: string, oldName: string, newName: string): Promise<BranchSummary> {
  const repo = await requireRepo(repoPath);
  if (!isValidBranchName(newName)) {
    throw new GmError('UNKNOWN', `Invalid branch name: ${newName}`);
  }
  try {
    // isomorphic-git 1.27: `ref` = old name, `oldref` = new name (confusing API)
    await git.renameBranch({ fs, dir: repo.path, ref: oldName, oldref: newName });
    const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/heads/${newName}` });
    return {
      name: newName,
      ref: `refs/heads/${newName}`,
      sha,
      isCurrent: false,
      isRemote: false,
    };
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to rename branch: ${(cause as Error).message}`, { cause });
  }
}

export function isValidBranchName(name: string): boolean {
  if (!name) return false;
  if (name.startsWith('-')) return false;
  if (name.startsWith('.')) return false;
  if (name.endsWith('.lock')) return false;
  if (name.includes('@{')) return false;
  if (name.includes('..')) return false;
  if (/[\\\s~^:?*[]/.test(name)) return false;
  return true;
}

export type { RepoHandle };
