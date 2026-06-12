import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { TagSummary } from './types';
import { requireRepo } from './repo';

export async function list(repoPath: string): Promise<TagSummary[]> {
  const repo = await requireRepo(repoPath);
  const tags: TagSummary[] = [];
  let names: string[] = [];
  try {
    names = await git.listTags({ fs, dir: repo.path });
  } catch {
    return tags;
  }
  for (const name of names) {
    try {
      const oid = await git.resolveRef({ fs, dir: repo.path, ref: `refs/tags/${name}` });
      tags.push({ name, sha: oid });
    } catch {
      // ignore broken tags
    }
  }
  return tags;
}

export async function create(
  repoPath: string,
  name: string,
  sha?: string,
  message?: string,
): Promise<TagSummary> {
  const repo = await requireRepo(repoPath);
  try {
    if (message) {
      await git.annotatedTag({ fs, dir: repo.path, ref: name, message, object: sha });
    } else {
      await git.tag({ fs, dir: repo.path, ref: name, object: sha });
    }
    const oid = await git.resolveRef({ fs, dir: repo.path, ref: `refs/tags/${name}` });
    return { name, sha: oid, message };
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to create tag: ${(cause as Error).message}`, { cause });
  }
}

export async function remove(repoPath: string, name: string): Promise<void> {
  const repo = await requireRepo(repoPath);
  try {
    await git.deleteTag({ fs, dir: repo.path, ref: name });
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to delete tag: ${(cause as Error).message}`, { cause });
  }
}
