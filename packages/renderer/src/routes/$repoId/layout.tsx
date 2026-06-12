import { createFileRoute, Outlet, useParams } from '@tanstack/react-router';
import { useGitQuery } from '../../lib/query';
import { RepoTabs } from '../../components/layout/RepoTabs';
import { AlertCircle } from 'lucide-react';
import { useHost } from '../../host/HostProvider';
import type { RepoEntry } from '@workspace/shared';

export const Route = createFileRoute('/$repoId/layout')({
  component: RepoLayout,
});

function RepoLayout() {
  const { repoId } = useParams({ strict: false });
  const { data: repos = [], error, isLoading } = useGitQuery<RepoEntry[]>('repo:list', undefined, {
    refetchInterval: 10000,
  });
  const repo = repos.find((r) => r.id === repoId);
  const host = useHost();

  if (isLoading) {
    return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }

  if (error || !repo) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <AlertCircle className="h-8 w-8 text-rose-500" />
        <div>Repository not found.</div>
        <button
          type="button"
          className="text-xs text-primary hover:underline"
          onClick={() => host.showMessage({ level: 'error', text: (error as Error)?.message ?? 'Repository missing' })}
        >
          Details
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 items-center border-b px-4">
        <h1 className="text-sm font-semibold">{repo.name}</h1>
        <span className="ml-2 truncate text-xs text-muted-foreground">{repo.path}</span>
      </header>
      <RepoTabs repoId={repoId ?? ''} />
      <div className="flex-1 overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
