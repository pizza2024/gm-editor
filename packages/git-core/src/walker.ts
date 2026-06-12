import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import type { GraphData, GraphNodeData, GraphEdgeData, GraphBuildOptions } from '@workspace/shared';
import { requireRepo } from './repo';
import { getCommit } from './commit';
import type { CommitSummary } from './types';

export interface BuildOptions extends GraphBuildOptions {
  maxCommits?: number;
  includeRemote?: boolean;
  refs?: string[];
}

export async function build(
  repoPath: string,
  opts: BuildOptions = {},
): Promise<GraphData> {
  const repo = await requireRepo(repoPath);
  const max = opts.maxCommits ?? 500;
  const includeRemote = opts.includeRemote ?? true;

  const startRefs: string[] = [];
  let headSha: string | null = null;
  try {
    headSha = await git.resolveRef({ fs, dir: repo.path, ref: 'HEAD' });
    startRefs.push(headSha);
  } catch {
    // empty repo
  }

  try {
    const localBranches = await git.listBranches({ fs, dir: repo.path });
    for (const b of localBranches) {
      const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/heads/${b}` });
      if (!startRefs.includes(sha)) startRefs.push(sha);
    }
  } catch {
    // ignore
  }

  if (includeRemote) {
    try {
      const remotes = await git.listRemotes({ fs, dir: repo.path });
      for (const r of remotes) {
        const branches = await git.listBranches({ fs, dir: repo.path, remote: r.remote });
        for (const b of branches) {
          const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/remotes/${r.remote}/${b}` });
          if (!startRefs.includes(sha)) startRefs.push(sha);
        }
      }
    } catch {
      // ignore
    }
  }

  const finalStartRefs = opts.refs && opts.refs.length > 0
    ? (await Promise.all(
        opts.refs.map((r) =>
          git.resolveRef({ fs, dir: repo.path, ref: r }).catch(() => null),
        ),
      )).filter((s): s is string => !!s)
    : startRefs;

  if (finalStartRefs.length === 0) {
    return { nodes: [], edges: [], head: headSha };
  }

  const visited = new Set<string>();
  const queue: string[] = [...finalStartRefs];
  const allCommits: CommitSummary[] = [];

  while (queue.length > 0 && allCommits.length < max) {
    const sha = queue.shift()!;
    if (visited.has(sha)) continue;
    visited.add(sha);

    let commit: CommitSummary;
    try {
      commit = await getCommit(repoPath, sha);
    } catch {
      continue;
    }
    allCommits.push(commit);

    for (const parent of commit.parents) {
      if (!visited.has(parent)) {
        queue.push(parent);
      }
    }
  }

  const shaToBranches = new Map<string, string[]>();
  const shaToTags = new Map<string, string[]>();

  try {
    const localBranches = await git.listBranches({ fs, dir: repo.path });
    for (const b of localBranches) {
      const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/heads/${b}` });
      if (!shaToBranches.has(sha)) shaToBranches.set(sha, []);
      shaToBranches.get(sha)!.push(b);
    }
  } catch {
    // ignore
  }

  try {
    const tags = await git.listTags({ fs, dir: repo.path });
    for (const t of tags) {
      const sha = await git.resolveRef({ fs, dir: repo.path, ref: `refs/tags/${t}` });
      if (!shaToTags.has(sha)) shaToTags.set(sha, []);
      shaToTags.get(sha)!.push(t);
    }
  } catch {
    // ignore
  }

  const nodes: GraphNodeData[] = allCommits.map((c) => ({
    sha: c.sha,
    shortSha: c.sha.slice(0, 7),
    message: c.message.split('\n')[0] ?? c.message,
    authorName: c.author.name,
    authorEmail: c.author.email,
    timestamp: c.author.timestamp * 1000,
    branches: shaToBranches.get(c.sha) ?? [],
    tags: shaToTags.get(c.sha) ?? [],
    isHead: c.sha === headSha,
    parents: c.parents,
  }));

  const edges: GraphEdgeData[] = [];
  for (const c of allCommits) {
    for (let i = 0; i < c.parents.length; i++) {
      const parent = c.parents[i];
      if (!visited.has(parent)) continue;
      const label = c.parents.length > 1 ? `parent ${i + 1}` : undefined;
      edges.push({ source: c.sha, target: parent, label });
    }
  }

  return { nodes, edges, head: headSha };
}
