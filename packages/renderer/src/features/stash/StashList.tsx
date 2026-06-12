import { useGitQuery, useGitMutation, useInvalidate } from '../../lib/query';
import { ScrollArea, Button } from '@workspace/ui';
import { Archive, ArrowUp, ArrowDown, X } from 'lucide-react';
import { formatRelativeTime, formatSha } from '../../lib/format';
import { useHost } from '../../host/HostProvider';
import type { StashEntry } from '@workspace/shared';

export function StashList({ repoId }: { repoId: string }) {
  const host = useHost();
  const invalidate = useInvalidate();
  const { data: stashes = [], isLoading } = useGitQuery<StashEntry[]>('stash:list', { repoId });
  const push = useGitMutation('stash:push');
  const pop = useGitMutation('stash:pop');
  const drop = useGitMutation('stash:drop');

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-3">
        <Button
          className="w-full"
          variant="outline"
          onClick={async () => {
            try {
              await push.mutateAsync({ repoId, message: `WIP ${new Date().toISOString()}` });
              void invalidate('stash:list');
              void invalidate('git:status');
            } catch (e) {
              host.showMessage({ level: 'error', text: (e as Error).message });
            }
          }}
        >
          <Archive className="h-4 w-4" />
          Stash Current Changes
        </Button>
      </div>
      <ScrollArea className="flex-1">
        {stashes.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">No stashed changes.</div>
        ) : (
          <ul className="divide-y">
            {stashes.map((s) => (
              <li key={s.sha} className="group flex items-start gap-2 p-3 hover:bg-accent/30">
                <Archive className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{s.message}</div>
                  <div className="text-[11px] text-muted-foreground">
                    <span className="font-mono">{formatSha(s.sha)}</span> · {s.author.name} ·{' '}
                    {formatRelativeTime(s.author.timestamp * 1000)}
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  title="Pop"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100"
                  onClick={async () => {
                    try {
                      await pop.mutateAsync({ repoId, index: s.index });
                      void invalidate('stash:list');
                      void invalidate('git:status');
                    } catch (e) {
                      host.showMessage({ level: 'error', text: (e as Error).message });
                    }
                  }}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  title="Apply"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100"
                  onClick={async () => {
                    // The "apply" call uses the same path as pop but keeps the entry.
                    // We approximate by re-running push→pop in host if needed; for
                    // simplicity here we treat it as pop and re-push the result.
                    // A dedicated apply IPC channel is more correct.
                    host.showMessage({ level: 'info', text: 'Apply not yet wired; use Pop.' });
                  }}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  title="Drop"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100"
                  onClick={async () => {
                    const ok = await host.confirm({
                      title: 'Drop this stash?',
                      body: s.message,
                      destructive: true,
                    });
                    if (!ok) return;
                    try {
                      await drop.mutateAsync({ repoId, index: s.index });
                      void invalidate('stash:list');
                    } catch (e) {
                      host.showMessage({ level: 'error', text: (e as Error).message });
                    }
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </div>
  );
}
