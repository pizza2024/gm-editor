import { useGitQuery } from '../../lib/query';
import { ScrollArea } from '@workspace/ui';
import { GitCommit } from 'lucide-react';
import { formatRelativeTime, formatSha } from '../../lib/format';
import { useState } from 'react';
import { useHost } from '../../host/HostProvider';
import type { CommitNode as CommitNodeType } from '@workspace/shared';

export function CommitList({ repoId }: { repoId: string }) {
  const host = useHost();
  const { data: commits = [], isLoading } = useGitQuery<CommitNodeType[]>(
    'git:log',
    { repoId, depth: 200 },
  );
  const [selected, setSelected] = useState<string | null>(null);

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading…</div>;

  return (
    <ScrollArea className="h-full">
      <ul className="divide-y">
        {commits.map((c) => (
          <li
            key={c.sha}
            onClick={() => {
              setSelected(c.sha);
              void host.openDiff({
                title: c.message.split('\n')[0] ?? c.sha,
                leftLabel: 'Before',
                rightLabel: 'After',
                leftContent: '',
                rightContent: '',
                filePath: undefined,
              }).catch(() => {});
            }}
            className={`group flex cursor-pointer items-start gap-3 px-4 py-2.5 transition-colors hover:bg-accent/30 ${
              selected === c.sha ? 'bg-accent/50' : ''
            }`}
          >
            <GitCommit className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{c.message.split('\n')[0]}</div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="font-mono">{formatSha(c.sha)}</span>
                <span>·</span>
                <span className="truncate">{c.author.name}</span>
                <span>·</span>
                <span>{formatRelativeTime(c.author.timestamp * 1000)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}
