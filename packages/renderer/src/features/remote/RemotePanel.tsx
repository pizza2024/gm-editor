import { useState } from 'react';
import { Button, Input, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, ScrollArea } from '@workspace/ui';
import { useGitMutation, useGitQuery, useInvalidate } from '../../lib/query';
import { Cloud, Download, Upload, GitFork, Trash2 } from 'lucide-react';
import { useHost } from '../../host/HostProvider';
import type { RemoteInfo } from '@workspace/shared';

export function RemotePanel({ repoId }: { repoId: string }) {
  const host = useHost();
  const invalidate = useInvalidate();
  const { data: remotes = [], isLoading } = useGitQuery<RemoteInfo[]>('remote:list', { repoId });
  const add = useGitMutation('remote:add');
  const remove = useGitMutation('remote:remove');
  const fetchM = useGitMutation('remote:fetch');
  const pull = useGitMutation('remote:pull');
  const push = useGitMutation('remote:push');
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading…</div>;

  return (
    <ScrollArea className="h-full">
      <div className="p-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Remotes</h2>
          <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
            Add Remote
          </Button>
        </div>
        <ul className="space-y-1">
          {remotes.map((r) => (
            <li
              key={r.name}
              className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm"
            >
              <Cloud className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{r.name}</div>
                <div className="truncate text-xs text-muted-foreground">{r.url}</div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                title="Fetch"
                onClick={async () => {
                  try {
                    await fetchM.mutateAsync({ repoId, remote: r.name });
                    void invalidate('branch:list');
                    void invalidate('graph:build');
                    host.showMessage({ level: 'info', text: `Fetched ${r.name}` });
                  } catch (e) {
                    host.showMessage({ level: 'error', text: (e as Error).message });
                  }
                }}
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="Pull"
                onClick={async () => {
                  try {
                    await pull.mutateAsync({ repoId, remote: r.name });
                    void invalidate('git:status');
                    void invalidate('git:log');
                    host.showMessage({ level: 'info', text: `Pulled from ${r.name}` });
                  } catch (e) {
                    host.showMessage({ level: 'error', text: (e as Error).message });
                  }
                }}
              >
                <GitFork className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="Push"
                onClick={async () => {
                  try {
                    await push.mutateAsync({ repoId, remote: r.name, setUpstream: true });
                    host.showMessage({ level: 'info', text: `Pushed to ${r.name}` });
                  } catch (e) {
                    host.showMessage({ level: 'error', text: (e as Error).message });
                  }
                }}
              >
                <Upload className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="Remove remote"
                onClick={async () => {
                  const ok = await host.confirm({
                    title: `Remove remote ${r.name}?`,
                    body: 'Local branches and tags are not affected.',
                    destructive: true,
                  });
                  if (!ok) return;
                  try {
                    await remove.mutateAsync({ repoId, name: r.name });
                    void invalidate('remote:list');
                  } catch (e) {
                    host.showMessage({ level: 'error', text: (e as Error).message });
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
        {remotes.length === 0 && (
          <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            No remotes configured. Add one to clone/push/pull.
          </div>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Remote</DialogTitle>
            <DialogDescription>Add a fetch/push target for this repository.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <label className="text-xs font-medium" htmlFor="remote-name">Name</label>
              <Input id="remote-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="origin" />
            </div>
            <div className="grid gap-1.5">
              <label className="text-xs font-medium" htmlFor="remote-url">URL</label>
              <Input
                id="remote-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/user/repo.git"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              disabled={!name || !url || add.isPending}
              onClick={async () => {
                try {
                  await add.mutateAsync({ repoId, name, url });
                  void invalidate('remote:list');
                  setAddOpen(false);
                  setName('');
                  setUrl('');
                } catch (e) {
                  host.showMessage({ level: 'error', text: (e as Error).message });
                }
              }}
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ScrollArea>
  );
}
