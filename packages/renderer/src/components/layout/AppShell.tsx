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
    <div
      className={cn(
        'bg-background text-foreground flex h-full w-full flex-col overflow-hidden',
        className,
      )}
    >
      <header className="shrink-0">
        {/* Title bar injected here for frameless window support */}
      </header>
      <div className="flex flex-1 overflow-hidden">
        <aside className="bg-muted/30 flex w-64 shrink-0 flex-col border-r">{sidebar}</aside>
        <main className="flex-1 overflow-hidden">{children}</main>
        {detail && (
          <aside className="bg-muted/20 flex w-96 shrink-0 flex-col border-l">{detail}</aside>
        )}
      </div>
    </div>
  );
}
