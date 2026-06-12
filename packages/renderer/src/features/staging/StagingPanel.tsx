import { useState } from 'react';
import { useGitQuery, useGitMutation, useInvalidate } from '../../lib/query';
import { Button, Textarea, ScrollArea, Input } from '@workspace/ui';
import { Loader2, Plus, Minus, FileEdit, Check } from 'lucide-react';
import { cn } from '@workspace/ui/lib/utils';
import { useHost } from '../../host/HostProvider';
import { formatRelativeTime, formatSha } from '../../lib/format';
import type { StatusResult, FileStatusEntry } from '@workspace/shared';

const STATUS_COLORS: Record<string, string> = {
  added: 'text-emerald-600',
  modified: 'text-amber-600',
  deleted: 'text-rose-600',
  renamed: 'text-blue-600',
  untracked: 'text-zinc-500',
  conflicted: 'text-rose-600 font-semibold',
};

const STATUS_LABEL: Record<string, string> = {
  added: 'A',
  modified: 'M',
  deleted: 'D',
  renamed: 'R',
  untracked: '?',
  conflicted: '!',
  copied: 'C',
  'type-changed': 'T',
};

export function StagingPanel({ repoId }: { repoId: string }) {
  const host = useHost();
  const invalidate = useInvalidate();
  const { data, isLoading } = useGitQuery<StatusResult>('git:status', { repoId }, { refetchInterval: 10000 });
  const stage = useGitMutation<StatusResult>('git:stage');
  const unstage = useGitMutation<StatusResult>('git:unstage');
  const commit = useGitMutation<{ sha: string }>('git:commit');
  const [message, setMessage] = useState('');

  if (isLoading) return <div className="p-4 text-sm text-muted-foreground">Loading…</div>;
  if (!data) return null;

  const staged = data.files.filter((f) => f.staged);
  const unstaged = data.files.filter((f) => !f.staged);

  const handleCommit = async () => {
    if (!message.trim()) return;
    try {
      const { sha } = await commit.mutateAsync({ repoId, message });
      host.showMessage({ level: 'info', text: `Committed ${sha.slice(0, 7)}` });
      setMessage('');
      void invalidate('git:status');
      void invalidate('git:log');
      void invalidate('graph:build');
    } catch (e) {
      host.showMessage({ level: 'error', text: (e as Error).message });
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium">{data.branch ?? 'detached'}</span>
          {data.tracking && (
            <span className="text-muted-foreground">
              ↑{data.tracking.ahead} ↓{data.tracking.behind}
            </span>
          )}
        </div>
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Commit message…"
          className="min-h-[80px] font-mono text-xs"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground">
            {staged.length} staged · {unstaged.length} unstaged
          </span>
          <Button
            size="sm"
            onClick={handleCommit}
            disabled={!message.trim() || staged.length === 0 || commit.isPending}
          >
            {commit.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
            Commit
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <Section title={`Staged (${staged.length})`} open>
          {staged.map((f) => (
            <FileRow
              key={f.path}
              path={f.path}
              status={f.status}
              onUnstage={async () => {
                try {
                  await unstage.mutateAsync({ repoId, paths: [f.path] });
                  void invalidate('git:status');
                } catch (e) {
                  host.showMessage({ level: 'error', text: (e as Error).message });
                }
              }}
            />
          ))}
          {staged.length === 0 && <Empty>No staged changes</Empty>}
        </Section>
        <Section title={`Unstaged (${unstaged.length})`} open>
          {unstaged.map((f) => (
            <FileRow
              key={f.path}
              path={f.path}
              status={f.status}
              onStage={async () => {
                try {
                  await stage.mutateAsync({ repoId, paths: [f.path] });
                  void invalidate('git:status');
                } catch (e) {
                  host.showMessage({ level: 'error', text: (e as Error).message });
                }
              }}
            />
          ))}
          {unstaged.length === 0 && <Empty>Working tree clean</Empty>}
        </Section>
      </ScrollArea>
    </div>
  );
}

function Section({ title, open: _open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <div className="border-b">
      <h3 className="sticky top-0 z-10 bg-background px-3 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
        {title}
      </h3>
      <ul>{children}</ul>
    </div>
  );
}

function FileRow({
  path,
  status,
  onStage,
  onUnstage,
}: {
  path: string;
  status: string;
  onStage?: () => void;
  onUnstage?: () => void;
}) {
  return (
    <li className="group flex items-center gap-2 px-3 py-1 text-xs hover:bg-accent/40">
      <span
        className={cn(
          'inline-flex h-4 w-4 items-center justify-center rounded font-mono text-[10px]',
          STATUS_COLORS[status],
        )}
        title={status}
      >
        {STATUS_LABEL[status] ?? '?'}
      </span>
      <FileEdit className="h-3 w-3 shrink-0 text-muted-foreground" />
      <span className="flex-1 truncate">{path}</span>
      {onStage && (
        <Button
          size="icon"
          variant="ghost"
          onClick={onStage}
          className="h-5 w-5 opacity-0 group-hover:opacity-100"
          title="Stage"
        >
          <Plus className="h-3 w-3" />
        </Button>
      )}
      {onUnstage && (
        <Button
          size="icon"
          variant="ghost"
          onClick={onUnstage}
          className="h-5 w-5 opacity-0 group-hover:opacity-100"
          title="Unstage"
        >
          <Minus className="h-3 w-3" />
        </Button>
      )}
    </li>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <li className="px-3 py-2 text-xs text-muted-foreground">{children}</li>;
}

// Suppress unused format helpers (kept for future commit detail)
void formatRelativeTime;
void formatSha;
void Input;
