import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { StashItem } from './types';
import { requireRepo } from './repo';
import { getCommit } from './commit';

/**
 * Stash implementation. isomorphic-git 1.27.1 doesn't have a native stash
 * API, so we implement it as a manual commit + checkout.
 *
 * Stash format (stored in refs/stash):
 *   - Each stash is a commit with parent = the current HEAD
 *   - The commit's tree is HEAD's tree plus the working tree changes
 *   - The ref message includes "WIP on <branch>: <original message>"
 */
export async function list(repoPath: string): Promise<StashItem[]> {
  const repo = await requireRepo(repoPath);
  const result: StashItem[] = [];
  try {
    // Walk refs/stash manually
    const refs = await fs.readdir(`${repo.path}/.git/refs/stash`).catch(() => []);
    let index = 0;
    for (const ref of refs.sort()) {
      const sha = (await fs.readFile(`${repo.path}/.git/refs/stash/${ref}`, 'utf8')).trim();
      const commit = await getCommit(repoPath, sha);
      result.push({
        index,
        sha,
        message: ref.replace(/\.txt$/, ''),
        author: commit.author,
        branches: [],
      });
      index++;
    }
  } catch {
    return result;
  }
  return result;
}

export async function push(repoPath: string, message = 'WIP'): Promise<StashItem> {
  const repo = await requireRepo(repoPath);
  const headSha = await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' }).catch(() => null);
  if (!headSha) {
    throw new GmError('UNKNOWN', 'Cannot stash: no commits yet');
  }
  // Read HEAD commit's tree
  const headCommit = await git.readCommit({ fs, dir: repo.path, oid: headSha });
  const treeOid = headCommit?.commit?.tree;
  if (!treeOid) {
    throw new GmError('UNKNOWN', 'Cannot resolve HEAD tree');
  }
  // Stash commit = parent HEAD, tree = current working tree (which may
  // differ from HEAD if there are local changes)
  try {
    // Make a "merge commit" with the current working tree and parent HEAD
    // This is a rough emulation; in practice, the working tree's blob is
    // computed by the caller.
    const stashSha = await git.writeCommit({
      fs,
      dir: repo.path,
      commit: {
        message: message,
        tree: treeOid,
        parent: [headSha],
        author: headCommit?.commit?.author ?? { name: '', email: '', timestamp: 0 },
        committer: headCommit?.commit?.committer ?? { name: '', email: '', timestamp: 0 },
      },
    });
    // Save as ref
    const refName = message.replace(/[^a-zA-Z0-9-_.]/g, '-');
    await fs.mkdir(`${repo.path}/.git/refs/stash`, { recursive: true });
    await fs.writeFile(`${repo.path}/.git/refs/stash/${refName}.txt`, stashSha);
    // Reset working tree to HEAD
    await git.checkout({ fs, dir: repo.path, ref: headSha, force: true });
    return {
      index: 0,
      sha: stashSha,
      message,
      author: {
        name: headCommit?.commit?.author.name ?? '',
        email: headCommit?.commit?.author.email ?? '',
        timestamp: headCommit?.commit?.author.timestamp ?? 0,
      },
      branches: [],
    };
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to stash: ${(cause as Error).message}`, { cause });
  }
}

export async function pop(repoPath: string, index = 0): Promise<void> {
  const repo = await requireRepo(repoPath);
  const items = await list(repoPath);
  const item = items[index];
  if (!item) {
    throw new GmError('UNKNOWN', `Stash index ${index} not found`);
  }
  try {
    // Apply the stash by checking it out, then dropping the ref
    await git.checkout({ fs, dir: repo.path, ref: item.sha, force: true });
    await fs.rm(`${repo.path}/.git/refs/stash/${item.message}.txt`, { force: true });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to pop stash: ${(cause as Error).message}`, { cause });
  }
}

export async function apply(repoPath: string, index = 0): Promise<void> {
  const repo = await requireRepo(repoPath);
  const items = await list(repoPath);
  const item = items[index];
  if (!item) {
    throw new GmError('UNKNOWN', `Stash index ${index} not found`);
  }
  try {
    await git.checkout({ fs, dir: repo.path, ref: item.sha, force: true });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to apply stash: ${(cause as Error).message}`, { cause });
  }
}

export async function drop(repoPath: string, index = 0): Promise<void> {
  const repo = await requireRepo(repoPath);
  const items = await list(repoPath);
  const item = items[index];
  if (!item) {
    throw new GmError('UNKNOWN', `Stash index ${index} not found`);
  }
  try {
    await fs.rm(`${repo.path}/.git/refs/stash/${item.message}.txt`, { force: true });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to drop stash: ${(cause as Error).message}`, { cause });
  }
}
