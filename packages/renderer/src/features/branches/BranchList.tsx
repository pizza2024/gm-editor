import { useGitQuery, useGitMutation, useInvalidate } from '../../lib/query';
import { Button, ScrollArea } from '@workspace/ui';
import { GitBranch, Check, Trash2 } from 'lucide-react';
import { cn } from '@workspace/ui/lib/utils';
import { useHost } from '../../host/HostProvider';
import type { BranchRef } from '@workspace/shared';

export function BranchList({ repoId }: { repoId: string }) {
  const host = useHost();
  const invalidate = useInvalidate();
  const { data: branches = [], isLoading } = useGitQuery<BranchRef[]>('branch:list', { repoId });
  const checkout = useGitMutation('branch:checkout');
  const remove = useGitMutation('branch:delete');

  const local = branches.filter((b) => !b.isRemote);
  const remote = branches.filter((b) => b.isRemote);

  const handleCheckout = async (name: string) => {
    try {
      await checkout.mutateAsync({ repoId, ref: name });
      void invalidate('branch:list');
      void invalidate('git:status');
      void invalidate('git:log');
      void invalidate('graph:build');
    } catch (e) {
      host.showMessage({ level: 'error', text: (e as Error).message });
    }
  };

  const handleDelete = async (name: string) => {
    const ok = await host.confirm({
      title: `Delete branch ${name}?`,
      body: 'This is permanent (for the local branch). Use force to delete unmerged branches.',
      destructive: true,
      confirmWord: 'delete',
    });
    if (!ok) return;
    try {
      await remove.mutateAsync({ repoId, name, force: false });
      void invalidate('branch:list');
    } catch (e) {
      // Try with force after confirm
      const force = await host.confirm({
        title: `${name} is not fully merged. Force delete?`,
        body: 'Use force to delete anyway.',
        destructive: true,
        confirmWord: 'force',
      });
      if (force) {
        try {
          await remove.mutateAsync({ repoId, name, force: true });
          void invalidate('branch:list');
        } catch (e2) {
          host.showMessage({ level: 'error', text: (e2 as Error).message });
        }
      }
    }
  };

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading…</div>;

  return (
    <ScrollArea className="h-full">
      <div className="p-4">
        <h2 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Local</h2>
        <ul className="space-y-0.5">
          {local.map((b) => (
            <BranchRow
              key={b.ref}
              name={b.name}
              sha={b.sha}
              isCurrent={b.isCurrent}
              onCheckout={() => handleCheckout(b.name)}
              onDelete={() => handleDelete(b.name)}
            />
          ))}
        </ul>
        {remote.length > 0 && (
          <>
            <h2 className="mb-2 mt-6 text-xs font-semibold uppercase text-muted-foreground">Remote</h2>
            <ul className="space-y-0.5">
              {remote.map((b) => (
                <BranchRow
                  key={b.ref}
                  name={b.name}
                  sha={b.sha}
                  isCurrent={false}
                  isRemote
                  onCheckout={() => handleCheckout(b.ref)}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </ScrollArea>
  );
}

function BranchRow({
  name,
  sha,
  isCurrent,
  isRemote = false,
  onCheckout,
  onDelete,
}: {
  name: string;
  sha: string;
  isCurrent: boolean;
  isRemote?: boolean;
  onCheckout: () => void;
  onDelete?: () => void;
}) {
  return (
    <li
      className={cn(
        'group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent/50',
        isCurrent && 'bg-accent/60',
      )}
    >
      <GitBranch className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="flex-1 truncate font-medium">{name}</span>
      <span className="font-mono text-[10px] text-muted-foreground">{sha.slice(0, 7)}</span>
      {isCurrent && <Check className="h-3.5 w-3.5 text-primary" />}
      <Button
        size="sm"
        variant="ghost"
        onClick={onCheckout}
        className="h-6 px-2 text-xs opacity-0 group-hover:opacity-100"
      >
        Checkout
      </Button>
      {!isRemote && onDelete && (
        <Button
          size="icon"
          variant="ghost"
          onClick={onDelete}
          className="h-6 w-6 opacity-0 group-hover:opacity-100"
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      )}
    </li>
  );
}
