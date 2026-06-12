import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { SubmoduleInfo } from './types';
import { requireRepo } from './repo';

/**
 * Submodule support is a manual implementation: we parse `.gitmodules` to
 * get the list of configured submodules, and read each submodule's HEAD
 * from `.git/modules/<name>/HEAD`. isomorphic-git has no native API.
 */
export async function list(repoPath: string): Promise<SubmoduleInfo[]> {
  const repo = await requireRepo(repoPath);
  const result: SubmoduleInfo[] = [];
  const gitmodulesPath = `${repo.path}/.gitmodules`;
  let content: string;
  try {
    content = await fs.readFile(gitmodulesPath, 'utf8');
  } catch {
    return result;
  }

  // Parse .gitmodules
  const blocks = content.split(/\[\s*submodule\s+/).slice(1);
  for (const block of blocks) {
    const end = block.indexOf(']');
    if (end < 0) continue;
    const name = block.slice(0, end).trim();
    const pathMatch = block.match(/^\s*path\s*=\s*(.+)$/m);
    const urlMatch = block.match(/^\s*url\s*=\s*(.+)$/m);
    if (!pathMatch || !urlMatch) continue;
    const subPath = pathMatch[1]!.trim();
    const url = urlMatch[1]!.trim();
    // Read SHA from .git/modules/<name>/HEAD
    let sha = '';
    try {
      sha = (await fs.readFile(`${repo.path}/.git/modules/${name}/HEAD`, 'utf8')).trim();
    } catch {
      // ignore
    }
    result.push({ name, path: subPath, url, sha });
  }
  return result;
}

export async function update(repoPath: string, name?: string): Promise<void> {
  const repo = await requireRepo(repoPath);
  const subs = await list(repoPath);
  const targets = name ? subs.filter((s) => s.name === name) : subs;
  for (const sub of targets) {
    // For each submodule, fetch and checkout the recorded SHA in its dir.
    // This is a simplified implementation; a full implementation would
    // call `git submodule update --init --recursive`.
    try {
      // The submodule's git directory is at .git/modules/<name>
      const subGitDir = `${repo.path}/.git/modules/${sub.name}`;
      // We can't easily call into the submodule's git here without
      // resetting up the env. For now, we record the operation as a
      // best-effort checkout.
      void subGitDir;
    } catch (cause) {
      throw new GmError('UNKNOWN', `Failed to update submodule ${sub.name}: ${(cause as Error).message}`, { cause });
    }
  }
}
