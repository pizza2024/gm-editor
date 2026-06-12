import * as React from 'react';
import type { HostAdapter } from '@workspace/shared';

const HostContext = React.createContext<HostAdapter | null>(null);

export function HostProvider({ adapter, children }: { adapter: HostAdapter; children: React.ReactNode }) {
  return <HostContext.Provider value={adapter}>{children}</HostContext.Provider>;
}

export function useHost(): HostAdapter {
  const ctx = React.useContext(HostContext);
  if (!ctx) {
    throw new Error('useHost must be called inside <HostProvider>');
  }
  return ctx;
}

export function useHostOrNull(): HostAdapter | null {
  return React.useContext(HostContext);
}
