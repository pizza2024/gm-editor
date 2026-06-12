import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';

const repoCache = new Map<string, boolean>();

export async function isRepo(cwd: string): Promise<boolean> {
  const cached = repoCache.get(cwd);
  if (cached !== undefined) return cached;
  try {
    const { default: gitFs } = await import('node:fs');
    const stat = await gitFs.promises.stat(`${cwd}/.git`);
    const result = stat.isDirectory() || stat.isFile();
    repoCache.set(cwd, result);
    return result;
  } catch {
    repoCache.set(cwd, false);
    return false;
  }
}

export interface RepoHandle {
  path: string;
}

export async function requireRepo(cwd: string): Promise<RepoHandle> {
  const ok = await isRepo(cwd);
  if (!ok) {
    throw new GmError('NOT_A_REPO', `Not a git repository: ${cwd}`);
  }
  return { path: cwd };
}

export async function init(cwd: string, defaultBranch = 'main'): Promise<RepoHandle> {
  await fs.mkdir(cwd, { recursive: true });
  const exists = await isRepo(cwd);
  if (exists) {
    throw new GmError('UNKNOWN', `Repository already exists at: ${cwd}`);
  }
  await git.init({ fs, dir: cwd, defaultBranch });
  repoCache.set(cwd, true);
  return { path: cwd };
}

export async function head(repo: RepoHandle): Promise<string | null> {
  try {
    return await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' });
  } catch {
    return null;
  }
}

export async function currentBranch(repo: RepoHandle): Promise<string | null> {
  try {
    const result = await git.currentBranch({ fs, dir: repo.path });
    if (!result || result === 'HEAD') return null;
    return result.replace(/^refs\/heads\//, '');
  } catch {
    return null;
  }
}

export async function resolveRef(repo: RepoHandle, ref: string): Promise<string> {
  try {
    return await git.resolveRef({ fs, dir: repo.path, ref });
  } catch (cause) {
    throw new GmError('BRANCH_NOT_FOUND', `Cannot resolve ref: ${ref}`, { cause });
  }
}

export function normalizeSha(sha: string): string {
  return sha.trim().toLowerCase();
}
