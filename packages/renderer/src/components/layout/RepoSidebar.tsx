import * as React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { Folder, ChevronRight, Settings, Plus } from 'lucide-react';
import { ScrollArea } from '@workspace/ui';
import { cn } from '@workspace/ui/lib/utils';
import { useGitQuery } from '../../lib/query';
import { useHost } from '../../host/HostProvider';
import type { RepoEntry } from '@workspace/shared';

export function RepoSidebar() {
  const host = useHost();
  const { data: repos = [], isLoading } = useGitQuery<RepoEntry[]>('repo:list', undefined, {
    refetchInterval: 5000,
  });
  const routerState = useRouterState();
  const activeRepoId = (routerState.matches.at(-1)?.params as { repoId?: string } | undefined)?.repoId;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center justify-between border-b px-4">
        <h1 className="text-sm font-semibold">gm-editor</h1>
        <div className="flex gap-1">
          <button
            type="button"
            className="rounded p-1 hover:bg-accent"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="border-b p-2">
        <button
          type="button"
          onClick={() => host.showMessage({ level: 'info', text: 'Add repo: use the Add Repo button on the home page' })}
          className="flex w-full items-center gap-2 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground hover:bg-accent"
        >
          <Plus className="h-3 w-3" />
          Add Repository
        </button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2">
          {isLoading ? (
            <div className="px-2 py-3 text-xs text-muted-foreground">Loading…</div>
          ) : repos.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-muted-foreground">
              No repositories yet.
              <br />
              Add one to get started.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {repos.map((r) => (
                <RepoSidebarItem key={r.id} repo={r} active={r.id === activeRepoId} />
              ))}
            </ul>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function RepoSidebarItem({ repo, active }: { repo: RepoEntry; active: boolean }) {
  return (
    <li>
      <Link
        to="/$repoId"
        params={{ repoId: repo.id }}
        className={cn(
          'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
          active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50',
        )}
      >
        <Folder className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate">{repo.name}</span>
        <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
