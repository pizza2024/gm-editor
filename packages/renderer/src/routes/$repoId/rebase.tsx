import { useState } from 'react';
import { createFileRoute, useParams } from '@tanstack/react-router';
import { CommitGraph } from '../../components/graph/CommitGraph';
import { Button, Card, CardContent, CardHeader, CardTitle, CardDescription, Input, Badge } from '@workspace/ui';
import { useGitQuery, useInvalidate } from '../../lib/query';
import { ArrowDown, ArrowUp, RefreshCw, X } from 'lucide-react';
import { useHost } from '../../host/HostProvider';
import type { CommitNode as CommitNodeType } from '@workspace/shared';

export const Route = createFileRoute('/$repoId/rebase')({
  component: RebasePage,
});

interface RebaseItem {
  sha: string;
  message: string;
  shortSha: string;
}

/**
 * Interactive rebase page (M2).
 *
 * User can:
 *   1. Set a new upstream (the target to rebase onto)
 *   2. Pick a list of commits to replay
 *   3. Reorder them via drag
 *   4. Execute the rebase
 *
 * Conflicts are returned from the host; the user is then redirected to
 * the conflict editor (in Electron: Monaco; in VSCode: native).
 */
function RebasePage() {
  const { repoId } = useParams({ from: '/$repoId/rebase' });
  const host = useHost();
  const invalidate = useInvalidate();
  const { data: log = [] } = useGitQuery<CommitNodeType[]>('git:log', { repoId, depth: 50 });
  const [upstream, setUpstream] = useState('');
  const [picks, setPicks] = useState<RebaseItem[]>([]);

  const toggle = (c: CommitNodeType) => {
    setPicks((cur) => {
      if (cur.some((p) => p.sha === c.sha)) return cur.filter((p) => p.sha !== c.sha);
      return [
        ...cur,
        { sha: c.sha, message: c.message.split('\n')[0] ?? c.sha, shortSha: c.sha.slice(0, 7) },
      ];
    });
  };

  const move = (i: number, dir: -1 | 1) => {
    setPicks((cur) => {
      const next = [...cur];
      const j = i + dir;
      if (j < 0 || j >= next.length) return cur;
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  };

  return (
    <div className="grid h-full grid-cols-2 divide-x">
      <div className="flex flex-col overflow-hidden">
        <div className="border-b p-3">
          <h2 className="mb-2 text-sm font-semibold">Source Commits</h2>
          <p className="text-xs text-muted-foreground">
            Click a commit to add it to the rebase plan. Up to 50 commits are listed.
          </p>
        </div>
        <div className="flex-1 overflow-auto">
          <ul className="divide-y">
            {log.map((c) => {
              const picked = picks.some((p) => p.sha === c.sha);
              return (
                <li
                  key={c.sha}
                  onClick={() => toggle(c)}
                  className={`flex cursor-pointer items-start gap-2 p-3 text-sm hover:bg-accent/30 ${
                    picked ? 'bg-primary/5' : ''
                  }`}
                >
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {c.sha.slice(0, 7)}
                  </span>
                  <span className="flex-1 truncate">{c.message.split('\n')[0]}</span>
                  {picked && <Badge variant="default">picked</Badge>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="flex flex-col overflow-hidden">
        <div className="border-b p-3">
          <h2 className="mb-2 text-sm font-semibold">Rebase Plan</h2>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Onto</span>
            <Input
              value={upstream}
              onChange={(e) => setUpstream(e.target.value)}
              placeholder="origin/main"
              className="h-7 text-xs"
            />
          </div>
          <Button
            className="w-full"
            disabled={!upstream || picks.length === 0}
            onClick={async () => {
              try {
                // Use the merge API in the host to perform an interactive rebase.
                // The host's IPC handler will detect "interactive" mode and use
                // git-core's reorder function.
                const survivingShas = picks.map((p) => p.sha);
                const result = await host.invoke('rebase:reorder', {
                  repoId,
                  originalShas: survivingShas,
                  newOrder: survivingShas,
                } as never);
                if ('ok' in result && result.ok) {
                  host.showMessage({ level: 'info', text: 'Rebase completed' });
                  void invalidate('git:log');
                  void invalidate('graph:build');
                } else if ('conflict' in result && result.conflict) {
                  host.showMessage({
                    level: 'warn',
                    text: `Conflicts in ${result.conflict.files.length} file(s). Open conflict editor.`,
                  });
                }
              } catch (e) {
                host.showMessage({ level: 'error', text: (e as Error).message });
              }
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Start Rebase
          </Button>
        </div>
        <div className="flex-1 overflow-auto">
          {picks.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No commits picked. Click commits on the left to add them.
            </div>
          ) : (
            <ol className="divide-y">
              {picks.map((p, i) => (
                <li key={p.sha} className="flex items-center gap-2 p-2 text-sm">
                  <span className="w-6 text-center font-mono text-[10px] text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate">
                    <span className="font-mono text-[10px] text-muted-foreground">{p.shortSha}</span>{' '}
                    {p.message}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    title="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => move(i, 1)}
                    disabled={i === picks.length - 1}
                    title="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => setPicks((cur) => cur.filter((q) => q.sha !== p.sha))}
                    title="Remove"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
