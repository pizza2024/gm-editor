import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import { GmError } from '@workspace/shared';
import type { AuthorInfo, CommitSummary } from './types';
import { requireRepo } from './repo';

export async function commit(
  repoPath: string,
  message: string,
  author?: AuthorInfo,
): Promise<string> {
  const repo = await requireRepo(repoPath);
  if (!message.trim()) {
    throw new GmError('NOTHING_TO_COMMIT', 'Commit message cannot be empty');
  }

  const name = author?.name ?? (await defaultAuthorName(repo.path));
  const email = author?.email ?? (await defaultAuthorEmail(repo.path));

  try {
    const sha = await git.commit({
      fs,
      dir: repo.path,
      message,
      author: { name, email },
    });
    return sha;
  } catch (cause) {
    const m = (cause as Error).message ?? '';
    if (m.includes('nothing to commit') || m.includes('No staged files')) {
      throw new GmError('NOTHING_TO_COMMIT', 'Nothing to commit, working tree clean', { cause });
    }
    throw new GmError('UNKNOWN', `Commit failed: ${m}`, { cause });
  }
}

export async function getCommit(repoPath: string, sha: string): Promise<CommitSummary> {
  const repo = await requireRepo(repoPath);
  try {
    const result = await git.readCommit({ fs, dir: repo.path, oid: sha });
    if (!result || !result.commit) {
      throw new GmError('COMMIT_NOT_FOUND', `Commit not found: ${sha}`);
    }
    return normalizeCommit(result.commit, result.oid);
  } catch (cause) {
    if (cause instanceof GmError) throw cause;
    throw new GmError('COMMIT_NOT_FOUND', `Commit not found: ${sha}`, { cause });
  }
}

export async function commitLog(
  repoPath: string,
  opts: { depth?: number; ref?: string } = {},
): Promise<CommitSummary[]> {
  const repo = await requireRepo(repoPath);
  const depth = opts.depth ?? 100;
  const ref = opts.ref ?? 'HEAD';
  try {
    const commits = await git.log({ fs, dir: repo.path, depth, ref });
    return commits.map((c) => normalizeCommit(c.commit, c.oid));
  } catch (cause) {
    throw new GmError('UNKNOWN', `Failed to read log: ${(cause as Error).message}`, { cause });
  }
}

function normalizeCommit(commit: git.CommitObject, oid: string): CommitSummary {
  return {
    sha: oid,
    parents: commit.parent,
    author: {
      name: commit.author.name,
      email: commit.author.email,
      timestamp: commit.author.timestamp,
    },
    committer: {
      name: commit.committer.name,
      email: commit.committer.email,
      timestamp: commit.committer.timestamp,
    },
    message: commit.message.trim(),
  };
}

async function defaultAuthorName(repoPath: string): Promise<string> {
  const v = await safeConfig(repoPath, 'user.name');
  if (v) return v;
  throw new GmError('UNKNOWN', 'user.name not configured. Run `git config user.name "..."`');
}

async function defaultAuthorEmail(repoPath: string): Promise<string> {
  const v = await safeConfig(repoPath, 'user.email');
  if (v) return v;
  throw new GmError('UNKNOWN', 'user.email not configured. Run `git config user.email "..."`');
}

async function safeConfig(repoPath: string, key: string): Promise<string | undefined> {
  try {
    return (await git.getConfig({ fs, dir: repoPath, path: key })) ?? undefined;
  } catch {
    return undefined;
  }
}

void fs;
