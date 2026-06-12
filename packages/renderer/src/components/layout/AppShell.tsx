import * as React from 'react';
import { cn } from '@workspace/ui/lib/utils';

export interface AppShellProps {
  sidebar: React.ReactNode;
  children: React.ReactNode;
  detail?: React.ReactNode;
  className?: string;
}

/**
 * Three-column application shell: sidebar | main | detail (optional).
 * Inspired by GitKraken / VSCode layouts.
 */
export function AppShell({ sidebar, children, detail, className }: AppShellProps) {
  return (
    <div className={cn('flex h-full w-full overflow-hidden bg-background text-foreground', className)}>
      <aside className="flex w-64 shrink-0 flex-col border-r bg-muted/30">
        {sidebar}
      </aside>
      <main className="flex-1 overflow-hidden">{children}</main>
      {detail && (
        <aside className="flex w-96 shrink-0 flex-col border-l bg-muted/20">
          {detail}
        </aside>
      )}
    </div>
  );
}
