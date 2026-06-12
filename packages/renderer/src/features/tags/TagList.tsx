import { useGitQuery, useGitMutation, useInvalidate } from '../../lib/query';
import { ScrollArea, Button, Input } from '@workspace/ui';
import { Tag, Plus, Trash2 } from 'lucide-react';
import { useHost } from '../../host/HostProvider';
import { useState } from 'react';
import type { TagRef } from '@workspace/shared';

export function TagList({ repoId }: { repoId: string }) {
  const host = useHost();
  const invalidate = useInvalidate();
  const { data: tags = [], isLoading } = useGitQuery<TagRef[]>('tag:list', { repoId });
  const create = useGitMutation('tag:create');
  const remove = useGitMutation('tag:delete');
  const [newName, setNewName] = useState('');

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 border-b p-3">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tag name (e.g. v1.0.0)"
        />
        <Button
          onClick={async () => {
            if (!newName) return;
            try {
              await create.mutateAsync({ repoId, name: newName });
              void invalidate('tag:list');
              setNewName('');
            } catch (e) {
              host.showMessage({ level: 'error', text: (e as Error).message });
            }
          }}
          disabled={!newName}
        >
          <Plus className="h-4 w-4" />
          Create
        </Button>
      </div>
      <ScrollArea className="flex-1">
        {tags.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">No tags.</div>
        ) : (
          <ul className="divide-y">
            {tags.map((t) => (
              <li key={t.name} className="group flex items-center gap-2 p-3 hover:bg-accent/30">
                <Tag className="h-4 w-4 shrink-0 text-amber-500" />
                <span className="flex-1 truncate text-sm font-medium">{t.name}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {t.sha.slice(0, 7)}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 opacity-0 group-hover:opacity-100"
                  onClick={async () => {
                    const ok = await host.confirm({
                      title: `Delete tag ${t.name}?`,
                      body: 'This is permanent.',
                      destructive: true,
                    });
                    if (!ok) return;
                    try {
                      await remove.mutateAsync({ repoId, name: t.name });
                      void invalidate('tag:list');
                    } catch (e) {
                      host.showMessage({ level: 'error', text: (e as Error).message });
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </div>
  );
}
