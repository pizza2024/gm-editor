import * as React from 'react';
import { cn } from '@workspace/ui/lib/utils';

export function TitleBar({ className }: { className?: string }) {
  const isElectron = typeof (window as any).gm !== 'undefined' && (window as any).gm?.kind === 'electron';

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
      className={cn('flex items-center justify-between h-10 px-3 bg-background border-b', className)}
      style={{ WebkitAppRegion: 'drag' }}
    >
      <div className="flex items-center gap-3">
        <div className="font-medium">gm-editor</div>
      </div>
      <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' }}>
        <button onClick={onMin} aria-label="Minimize" className="p-1 hover:bg-muted rounded">
          —
        </button>
        <button onClick={onMax} aria-label="Maximize" className="p-1 hover:bg-muted rounded">
          □
        </button>
        <button onClick={onClose} aria-label="Close" className="p-1 hover:bg-red-600 text-red-700 rounded">
          ✕
        </button>
      </div>
    </div>
  );
}
