import * as git from 'isomorphic-git';
import http from 'isomorphic-git/http/node';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { RemoteSummary, RepoHandle } from './types';
import { requireRepo } from './repo';

export async function list(repoPath: string): Promise<RemoteSummary[]> {
  const repo = await requireRepo(repoPath);
  try {
    const remotes = await git.listRemotes({ fs, dir: repo.path });
    return remotes.map((r) => ({ name: r.remote, url: r.url }));
  } catch {
    return [];
  }
}

export async function add(repoPath: string, name: string, url: string): Promise<RemoteSummary> {
  const repo = await requireRepo(repoPath);
  try {
    await git.addRemote({ fs, dir: repo.path, remote: name, url, force: true });
    return { name, url };
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to add remote: ${(cause as Error).message}`, { cause });
  }
}

export async function remove(repoPath: string, name: string): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    await git.deleteRemote({ fs, dir: repo.path, remote: name });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to remove remote: ${(cause as Error).message}`, { cause });
  }
}

export async function clone(
  url: string,
  targetDir: string,
  opts: { ref?: string; depth?: number; onAuth?: (url: string) => Promise<{ username: string; password: string } | undefined>; onProgress?: (e: { phase: string; loaded: number; total: number }) => void } = {},
): Promise<RepoHandle> {
  try {
    await git.clone({
      fs,
      http,
      dir: targetDir,
      url,
      ref: opts.ref,
      depth: opts.depth,
      singleBranch: false,
      onAuth: opts.onAuth,
      onProgress: opts.onProgress,
    });
    return { path: targetDir };
  } catch (cause) {
    if ((cause as Error).message?.includes('401') || (cause as Error).message?.includes('403')) {
      throw new GmError('AUTH_FAILED', `Authentication failed for ${url}`, { cause });
    }
    throw new GmError('NETWORK_ERROR', `Clone failed: ${(cause as Error).message}`, { cause });
  }
}

export async function fetch(
  repoPath: string,
  remote = 'origin',
  onAuth?: (url: string) => Promise<{ username: string; password: string } | undefined>,
  onProgress?: (e: { phase: string; loaded: number; total: number }) => void,
): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    await git.fetch({
      fs,
      http,
      dir: repo.path,
      remote,
      onAuth,
      onProgress,
      prune: true,
      pruneTags: true,
    });
  } catch (cause) {
    if ((cause as Error).message?.includes('401') || (cause as Error).message?.includes('403')) {
      throw new GmError('AUTH_FAILED', `Authentication failed for ${remote}`, { cause });
    }
    throw new GmError('NETWORK_ERROR', `Fetch failed: ${(cause as Error).message}`, { cause });
  }
}

export async function pull(
  repoPath: string,
  remote = 'origin',
  branch?: string,
  onAuth?: (url: string) => Promise<{ username: string; password: string } | undefined>,
): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    const current = branch ?? (await git.currentBranch({ fs, dir: repo.path }).then((b) => b?.replace(/^refs\/heads\//, '')));
    if (!current) {
      throw new GmError('UNKNOWN', 'Not on a branch; cannot pull');
    }
    await git.pull({
      fs,
      http,
      dir: repo.path,
      ref: current,
      remote,
      onAuth,
      author: undefined,
    });
  } catch (cause) {
    throw new GmError('NETWORK_ERROR', `Pull failed: ${(cause as Error).message}`, { cause });
  }
}

export async function push(
  repoPath: string,
  remote = 'origin',
  branch?: string,
  setUpstream = false,
  onAuth?: (url: string) => Promise<{ username: string; password: string } | undefined>,
): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    const current = branch ?? (await git.currentBranch({ fs, dir: repo.path }).then((b) => b?.replace(/^refs\/heads\//, '')));
    if (!current) {
      throw new GmError('UNKNOWN', 'Not on a branch; cannot push');
    }
    await git.push({
      fs,
      http,
      dir: repo.path,
      ref: current,
      remote,
      onAuth,
    });
    if (setUpstream) {
      // git push -u sets upstream. isomorphic-git's push doesn't expose a flag,
      // but the push call usually writes it. If not, we set it manually:
      try {
        await git.setConfig({ fs, dir: repo.path, path: `branch.${current}.remote`, value: remote });
        await git.setConfig({ fs, dir: repo.path, path: `branch.${current}.merge`, value: `refs/heads/${current}` });
      } catch {
        // best-effort
      }
    }
  } catch (cause) {
    if ((cause as Error).message?.includes('401') || (cause as Error).message?.includes('403')) {
      throw new GmError('AUTH_FAILED', `Authentication failed for ${remote}`, { cause });
    }
    throw new GmError('NETWORK_ERROR', `Push failed: ${(cause as Error).message}`, { cause });
  }
}
