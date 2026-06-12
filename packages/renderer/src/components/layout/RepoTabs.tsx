import * as React from 'react';
import { useLocation } from '@tanstack/react-router';
import { GitBranch, GitCommit, Network, Tag, Archive, Cloud } from 'lucide-react';
import { cn } from '@workspace/ui/lib/utils';

export interface RepoTabsProps {
  repoId: string;
}

interface TabDef {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact: boolean;
}

const tabs: TabDef[] = [
  { to: '/$repoId', label: 'Overview', icon: Network, exact: true },
  { to: '/$repoId/commits', label: 'Commits', icon: GitCommit, exact: false },
  { to: '/$repoId/branches', label: 'Branches', icon: GitBranch, exact: false },
  { to: '/$repoId/tags', label: 'Tags', icon: Tag, exact: false },
  { to: '/$repoId/stash', label: 'Stash', icon: Archive, exact: false },
  { to: '/$repoId/remote', label: 'Remote', icon: Cloud, exact: false },
];

export function RepoTabs({ repoId }: RepoTabsProps) {
  const loc = useLocation();
  return (
    <nav className="flex h-10 items-center gap-1 border-b bg-background px-3">
      {tabs.map((t) => {
        const target = t.to.replace('$repoId', repoId);
        const active = t.exact
          ? loc.pathname === target
          : loc.pathname === target || loc.pathname.startsWith(target + '/');
        const Icon = t.icon;
        return (
          <a
            key={t.to}
            href={target}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors',
              active
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {t.label}
          </a>
        );
      })}
    </nav>
  );
}
