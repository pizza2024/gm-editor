import { createFileRoute, Link } from '@tanstack/react-router';
import { useGitQuery } from '../lib/query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@workspace/ui';
import { AddRepoButton, RemoveRepoButton } from '../features/repos/RepoActions';
import { FolderGit2 } from 'lucide-react';
import { formatRelativeTime } from '../lib/format';
import type { RepoEntry } from '@workspace/shared';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  const { data: repos = [], isLoading } = useGitQuery<RepoEntry[]>('repo:list', undefined);

  return (
    <div className="h-full overflow-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Repositories</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Select a repository to view its graph, or add a new one.
          </p>
        </div>
        <AddRepoButton />
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading…</div>
      ) : repos.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No repositories yet</CardTitle>
            <CardDescription>
              Add a local git repository to get started.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AddRepoButton />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {repos.map((r) => (
            <Card key={r.id} className="transition-colors hover:bg-accent/30">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <CardTitle className="flex items-center gap-2 truncate">
                      <FolderGit2 className="h-4 w-4 shrink-0" />
                      <Link
                        to="/$repoId"
                        params={{ repoId: r.id }}
                        className="hover:underline"
                      >
                        {r.name}
                      </Link>
                    </CardTitle>
                    <CardDescription className="mt-1 truncate">{r.path}</CardDescription>
                  </div>
                  <RemoveRepoButton repoId={r.id} repoName={r.name} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-muted-foreground">
                  Last opened {formatRelativeTime(r.lastOpenedAt)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
