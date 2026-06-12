import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ConflictState, ConflictFileContent, RepoHandle } from './types';

export async function collectConflicts(
  repo: RepoHandle,
  operation: ConflictState['operation'],
): Promise<ConflictState | null> {
  const matrix = await git.statusMatrix({ fs, dir: repo.path });
  const conflicted = matrix
    .filter((row) => row[3] === 1)
    .map((row) => row[0]);

  if (conflicted.length === 0) return null;

  const files: ConflictFileContent[] = [];
  for (const filepath of conflicted) {
    const fullPath = path.join(repo.path, filepath);
    const oursRaw = await fs.readFile(fullPath, 'utf8').catch(() => '');
    const { ours, theirs } = splitConflictMarkers(oursRaw);
    const entry: ConflictFileContent = {
      path: filepath,
      base: '',
      ours,
      theirs,
    };
    files.push(entry);
  }

  return { operation, files };
}

function splitConflictMarkers(content: string): { ours: string; theirs: string } {
  const lines = content.split(/\r?\n/);
  const ours: string[] = [];
  const theirs: string[] = [];
  let state: 'ours' | 'theirs' = 'ours';

  for (const line of lines) {
    if (/^<<<<<<< /.test(line)) {
      state = 'ours';
      continue;
    }
    if (/^=======$/.test(line) || /^||||||| /.test(line)) {
      state = 'theirs';
      continue;
    }
    if (/^>>>>>>> /.test(line)) {
      state = 'ours';
      continue;
    }
    if (state === 'ours') ours.push(line);
    else theirs.push(line);
  }
  return { ours: ours.join('\n'), theirs: theirs.join('\n') };
}

export async function writeResolvedFile(
  repo: RepoHandle,
  filepath: string,
  content: string,
): Promise<void> {
  const fullPath = path.join(repo.path, filepath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, 'utf8');
  await git.add({ fs, dir: repo.path, filepath });
}
