import { useState } from 'react';
import { useGitMutation, useGitQuery, useInvalidate } from '../../lib/query';
import { Button, Input, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@workspace/ui';
import { useHost } from '../../host/HostProvider';
import { Plus, Trash2 } from 'lucide-react';
import type { RepoEntry } from '@workspace/shared';

export function AddRepoButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Add Repository
      </Button>
      <AddRepoDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function AddRepoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [path, setPath] = useState('');
  const [name, setName] = useState('');
  const host = useHost();
  const invalidate = useInvalidate();
  const add = useGitMutation<RepoEntry>('repo:add');

  const submit = async () => {
    try {
      const entry = await add.mutateAsync({ path, name: name || undefined });
      void invalidate('repo:list');
      onOpenChange(false);
      setPath('');
      setName('');
      host.showMessage({ level: 'info', text: `Added ${entry.name}` });
    } catch (e) {
      host.showMessage({ level: 'error', text: (e as Error).message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Repository</DialogTitle>
          <DialogDescription>
            Register a local git repository. The path must be the absolute path to a directory containing a <code>.git</code> folder.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium" htmlFor="repo-path">Path</label>
            <Input
              id="repo-path"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/path/to/repo"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-medium" htmlFor="repo-name">Display name (optional)</label>
            <Input
              id="repo-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Project"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!path || add.isPending}>
            {add.isPending ? 'Adding…' : 'Add'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RemoveRepoButton({ repoId, repoName }: { repoId: string; repoName: string }) {
  const host = useHost();
  const invalidate = useInvalidate();
  const remove = useGitMutation('repo:remove');

  const handleClick = async () => {
    const ok = await host.confirm({
      title: `Remove ${repoName}?`,
      body: 'The repository entry will be removed from gm-editor. The repository on disk is not affected.',
      destructive: true,
      confirmWord: 'remove',
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(repoId);
      void invalidate('repo:list');
      host.showMessage({ level: 'info', text: `Removed ${repoName}` });
    } catch (e) {
      host.showMessage({ level: 'error', text: (e as Error).message });
    }
  };

  return (
    <Button variant="ghost" size="icon" onClick={handleClick} title="Remove from list">
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

// Suppress unused import warning for the query used in callers
export function useRepoList() {
  return useGitQuery<RepoEntry[]>('repo:list', undefined);
}
