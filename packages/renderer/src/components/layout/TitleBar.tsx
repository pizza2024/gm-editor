import * as React from 'react';
import { cn } from '@workspace/ui/lib/utils';

export function TitleBar({ className }: { className?: string }) {
  const isElectron =
    typeof (window as any).gm !== 'undefined' && (window as any).gm?.kind === 'electron';

  const onMin = () => {
    if (isElectron) (window as any).gm.winInvoke('min');
  };
  const onMax = () => {
    if (isElectron) (window as any).gm.winInvoke('max');
  };
  const onClose = () => {
    if (isElectron) (window as any).gm.winInvoke('close');
  };

  return (
    <div
      className={cn(
        'bg-background flex h-10 items-center justify-between border-b px-3',
        className,
      )}
      style={{ WebkitAppRegion: 'drag' }}
    >
      <div className="flex items-center gap-3">
        <div className="font-medium">gm-editor</div>
      </div>
      <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' }}>
        <button onClick={onMin} aria-label="Minimize" className="hover:bg-muted rounded p-1">
          —
        </button>
        <button onClick={onMax} aria-label="Maximize" className="hover:bg-muted rounded p-1">
          □
        </button>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded p-1 text-red-700 hover:bg-red-600"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
