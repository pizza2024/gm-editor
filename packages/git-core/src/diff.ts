import * as git from 'isomorphic-git';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { GmError } from '@workspace/shared';
import type { DiffHunk, FileDiff } from './types';
import { requireRepo } from './repo';

/**
 * Compute a unified-style diff for a single file between two refs.
 * Returns a synthetic representation suitable for any diff viewer.
 */
export async function diffFile(
  repoPath: string,
  filepath: string,
  baseRef: string = 'HEAD',
  staged?: boolean,
): Promise<FileDiff> {
  const repo = await requireRepo(repoPath);

  // Resolve base content
  const baseBlob = await readBlobFromRef(repo.path, baseRef, filepath).catch(() => null);

  // Resolve target content: either staged (index) or working tree
  const workingPath = path.join(repo.path, filepath);
  const workingContent = await fs.readFile(workingPath, 'utf8').catch(() => null);
  const targetContent = staged === false ? workingContent : (workingContent ?? '');

  if (baseBlob === null && targetContent === null) {
    throw new GmError('NOT_FOUND', `File not found: ${filepath}`);
  }

  if (baseBlob === null) {
    return {
      path: filepath,
      oldSha: '',
      newSha: '',
      binary: false,
      additions: targetContent ? targetContent.split('\n').length : 0,
      deletions: 0,
      hunks: [{ oldStart: 0, oldLines: 0, newStart: 0, newLines: 0, lines: (targetContent ?? '').split('\n').map((l) => ({ type: '+' as const, content: l })) }],
      patch: `--- /dev/null\n+++ b/${filepath}\n@@ -0,0 +1,${targetContent?.split('\n').length ?? 0} @@\n${(targetContent ?? '').split('\n').map((l) => `+${l}`).join('\n')}\n`,
    };
  }

  if (targetContent === null) {
    return {
      path: filepath,
      oldSha: '',
      newSha: '',
      binary: false,
      additions: 0,
      deletions: baseBlob.split('\n').length,
      hunks: [{ oldStart: 0, oldLines: 0, newStart: 0, newLines: 0, lines: baseBlob.split('\n').map((l) => ({ type: '-' as const, content: l })) }],
      patch: `--- a/${filepath}\n+++ /dev/null\n@@ -1,${baseBlob.split('\n').length} +0,0 @@\n${baseBlob.split('\n').map((l) => `-${l}`).join('\n')}\n`,
    };
  }

  return diffStrings(baseBlob, targetContent, filepath);
}

/** Compute line-level diff between two strings. */
export function diffStrings(oldStr: string, newStr: string, filepath: string): FileDiff {
  const oldLines = oldStr.split('\n');
  const newLines = newStr.split('\n');
  const hunks = computeHunks(oldLines, newLines);
  let additions = 0;
  let deletions = 0;
  for (const h of hunks) {
    for (const l of h.lines) {
      if (l.type === '+') additions++;
      else if (l.type === '-') deletions++;
    }
  }
  return {
    path: filepath,
    oldSha: '',
    newSha: '',
    binary: false,
    additions,
    deletions,
    hunks,
    patch: renderUnifiedDiff(oldLines, newLines, hunks, filepath),
  };
}

function computeHunks(oldLines: string[], newLines: string[]): DiffHunk[] {
  // Simple line-by-line LCS-based diff. Adequate for our purposes;
  // for very large files consider replacing with `diff-match-patch`.
  const m = oldLines.length;
  const n = newLines.length;
  const lcs: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        lcs[i]![j] = (lcs[i + 1]?.[j + 1] ?? 0) + 1;
      } else {
        lcs[i]![j] = Math.max(lcs[i + 1]?.[j] ?? 0, lcs[i]?.[j + 1] ?? 0);
      }
    }
  }

  const lines: DiffHunk['lines'] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      lines.push({ type: ' ', content: oldLines[i]! });
      i++;
      j++;
    } else if ((lcs[i + 1]?.[j] ?? 0) >= (lcs[i]?.[j + 1] ?? 0)) {
      lines.push({ type: '-', content: oldLines[i]! });
      i++;
    } else {
      lines.push({ type: '+', content: newLines[j]! });
      j++;
    }
  }
  while (i < m) {
    lines.push({ type: '-', content: oldLines[i]! });
    i++;
  }
  while (j < n) {
    lines.push({ type: '+', content: newLines[j]! });
    j++;
  }

  // Group into hunks
  return groupHunks(lines);
}

function groupHunks(lines: DiffHunk['lines']): DiffHunk[] {
  const hunks: DiffHunk[] = [];
  const context = 3;
  let i = 0;
  let oldLine = 1;
  let newLine = 1;
  while (i < lines.length) {
    // Skip context lines at start
    while (i < lines.length && lines[i]!.type === ' ') {
      oldLine++;
      newLine++;
      i++;
    }
    if (i >= lines.length) break;
    // Start a hunk
    const hunkOldStart = oldLine;
    const hunkNewStart = newLine;
    const hunkLines: DiffHunk['lines'] = [];
    // Pull some leading context
    let lead = 0;
    while (lead < context && i - lead - 1 >= 0 && lines[i - lead - 1]!.type === ' ') {
      lead++;
    }
    for (let k = 0; k < lead; k++) {
      hunkLines.unshift(lines[i - lead + k]!);
    }
    // Eat changes
    while (i < lines.length && lines[i]!.type !== ' ') {
      if (lines[i]!.type === '-') {
        oldLine++;
        hunkLines.push(lines[i]!);
      } else {
        newLine++;
        hunkLines.push(lines[i]!);
      }
      i++;
    }
    // Eat trailing context
    let trail = 0;
    while (trail < context && i + trail < lines.length && lines[i + trail]!.type === ' ') {
      trail++;
    }
    for (let k = 0; k < trail; k++) {
      hunkLines.push(lines[i + k]!);
      oldLine++;
      newLine++;
    }
    i += trail;

    hunks.push({
      oldStart: hunkOldStart - lead,
      oldLines: hunkLines.filter((l) => l.type !== '+').length,
      newStart: hunkNewStart - lead,
      newLines: hunkLines.filter((l) => l.type !== '-').length,
      lines: hunkLines,
    });
  }
  return hunks;
}

function renderUnifiedDiff(
  _oldLines: string[],
  _newLines: string[],
  hunks: DiffHunk[],
  filepath: string,
): string {
  let out = `--- a/${filepath}\n+++ b/${filepath}\n`;
  for (const h of hunks) {
    out += `@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@\n`;
    for (const l of h.lines) {
      out += `${l.type}${l.content}\n`;
    }
  }
  return out;
}

async function readBlobFromRef(repoPath: string, ref: string, filepath: string): Promise<string | null> {
  try {
    const oid = await git.resolveRef({ fs, dir: repoPath, ref });
    const { object } = await git.readObject({ fs, dir: repoPath, oid, filepath });
    if (object instanceof Uint8Array) {
      return Buffer.from(object).toString('utf8');
    }
    return null;
  } catch {
    return null;
  }
}

export async function readWorkingFile(repoPath: string, filepath: string): Promise<string> {
  return fs.readFile(path.join(repoPath, filepath), 'utf8');
}

export async function writeWorkingFile(repoPath: string, filepath: string, content: string): Promise<void> {
  const fullPath = path.join(repoPath, filepath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, 'utf8');
}
